import { SAMPLE_POLICY, PolicyValidationError, compileEnabledChromiumPolicy, parsePolicyJson, serializePolicy, validatePolicy, verifyEvidenceChain } from "./runtime/index.js";

const $ = (selector) => document.querySelector(selector);
let currentPolicy = null;
let latestCompilation = null;
let currentEvents = [];
let currentState = null;

function notify(message, isError = false) {
  const alert = $("#alert");
  alert.textContent = message;
  alert.classList.toggle("error", isError);
  alert.hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { alert.hidden = true; }, 6000);
}
function setValidation(messages, good = false) {
  const box = $("#validation");
  box.className = `validation ${good ? "good" : "bad"}`;
  box.innerHTML = messages.map((message) => `<div>${escapeHtml(message)}</div>`).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
async function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload });
}

function validateAndCompile() {
  try {
    currentPolicy = parsePolicyJson($("#policy-source").value);
    latestCompilation = compileEnabledChromiumPolicy(currentPolicy);
    const unsupported = latestCompilation.unsupportedRuleIds.length;
    const instructionCount = latestCompilation.instructions.length;
    const exactCount = latestCompilation.instructions.filter((rule) => rule.condition.regexFilter).length;
    setValidation([
      `SPL 1.0 validation passed: ${currentPolicy.policy.rules.length} rule(s).`,
      `${instructionCount} Chromium dynamic rule(s) will be emitted; ${unsupported} report-only rule(s) remain unsupported.`,
      `${exactCount} exact-host regex filter(s) require browser preflight.`,
      ...latestCompilation.limitations,
    ], true);
    $("#apply").disabled = false;
    return true;
  } catch (error) {
    currentPolicy = null;
    latestCompilation = null;
    $("#apply").disabled = true;
    const messages = error instanceof PolicyValidationError ? error.issues.map((issue) => `${issue.code}: ${issue.message}`) : [error instanceof Error ? error.message : "Policy compilation failed."];
    setValidation(messages, false);
    return false;
  }
}

function renderState(result) {
  currentState = result;
  $("#deploy-state").textContent = result.status?.toUpperCase() ?? "DISABLED";
  $("#deploy-detail").textContent = result.pending ? "Deployment recovery check pending" : result.deployedAt ? `Last change ${new Date(result.deployedAt).toLocaleString()}` : "No Sentinel policy deployed";
  $("#installed-count").textContent = String(result.managedRuleCount ?? 0);
  $("#browser-version").textContent = result.browserVersion || "Not detected";
  const verifyLabel = result.status === "installed" ? "Installed rules present" : result.status === "disabled" ? "No Sentinel rules enabled" : "No verified deployment state";
  $("#evidence-status").textContent = `${verifyLabel}. Runtime request matching is not observed in this release.`;
  renderEvents();
}

async function refreshState() {
  try {
    const result = await send("GET_STATE");
    if (!result?.ok) throw new Error(result?.error || "Could not read extension state.");
    currentEvents = result.events ?? [];
    renderState(result);
    if (result.recoveryWarning) notify(result.recoveryWarning, true);
  } catch (error) {
    notify(error instanceof Error ? error.message : "Extension state unavailable.", true);
  }
}

function renderEvents() {
  const container = $("#events");
  if (!currentEvents.length) {
    container.className = "events-empty";
    container.textContent = "Deployment and failure events are recorded locally in extension storage.";
    return;
  }
  container.className = "event-list";
  container.innerHTML = [...currentEvents].slice(-8).reverse().map((event) => `<div class="event-row"><span>#${event.sequence}</span><div><strong>${escapeHtml(event.eventType.replaceAll("_", " "))}</strong><small>${escapeHtml(new Date(event.timestamp).toLocaleString())} · ${escapeHtml(event.verification.level)}</small></div><span class="${event.result === "success" ? "event-success" : "event-failure"}">${escapeHtml(event.result.toUpperCase())}</span><span class="event-hash">${escapeHtml(event.eventHash.slice(0, 20))}…</span></div>`).join("");
}

async function applyPolicy() {
  if (!validateAndCompile()) return;
  const instructionCount = latestCompilation.instructions.length;
  const unsupported = latestCompilation.unsupportedRuleIds;
  if (!currentPolicy.policy.enabled) {
    notify("This policy is disabled. No rules will be installed.", true);
    return;
  }
  const preview = `Policy: ${currentPolicy.policy.name}\n\nBrowser rules to add: ${instructionCount}\nReport-only / unsupported rules: ${unsupported.length}\n\nProtected block rules override ordinary allow rules. The browser will atomically replace Sentinel-managed dynamic rules.\n\nProceed with deployment?`;
  if (!window.confirm(preview)) return;
  const applyButton = $("#apply");
  applyButton.disabled = true;
  applyButton.textContent = "Applying…";
  try {
    const response = await send("APPLY_POLICY", { policy: currentPolicy });
    if (!response?.ok) throw new Error(response?.error || "Browser rejected the policy update.");
    if (response.evidenceRecorded) {
      notify(`Deployment committed. ${response.managedRuleCount} rule(s) are installed. Status: installed, not per-request verified.`);
    } else {
      notify(`Rules are installed, but the local evidence ledger could not be updated. Runtime request outcomes are not verified.`, true);
    }
    await refreshState();
  } catch (error) {
    notify(error instanceof Error ? error.message : "Policy deployment failed.", true);
    await refreshState();
  } finally {
    applyButton.textContent = "Approve & deploy policy →";
    applyButton.disabled = !currentPolicy;
  }
}

async function disableRules() {
  if (!window.confirm("Remove all Sentinel-managed dynamic network rules? Rules from other browser extensions are not affected.")) return;
  try {
    const result = await send("DISABLE_POLICY");
    if (!result?.ok) throw new Error(result?.error || "Disable operation failed.");
    notify("Sentinel-managed rules removed from Chromium.");
    await refreshState();
  } catch (error) { notify(error instanceof Error ? error.message : "Disable operation failed.", true); }
}

async function rollbackRules() {
  if (!window.confirm("Restore the last known-good Sentinel rule snapshot?")) return;
  try {
    const result = await send("ROLLBACK_POLICY");
    if (!result?.ok) throw new Error(result?.error || "Rollback failed.");
    notify(`Previous rule snapshot restored. ${result.managedRuleCount} managed rule(s) now present.`);
    await refreshState();
  } catch (error) { notify(error instanceof Error ? error.message : "Rollback failed.", true); }
}

function exportEvidence() {
  const blob = new Blob([JSON.stringify({ format: "sentinel-extension-evidence", version: "1.0", exportedAt: new Date().toISOString(), events: currentEvents }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "sentinel-extension-evidence.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

$("#sample").addEventListener("click", () => {
  $("#policy-source").value = serializePolicy(SAMPLE_POLICY);
  validateAndCompile();
});
$("#validate").addEventListener("click", () => {
  if (validateAndCompile()) notify("Policy and compiler validation passed. Browser preflight runs during deployment.");
});
$("#apply").addEventListener("click", applyPolicy);
$("#disable").addEventListener("click", disableRules);
$("#rollback").addEventListener("click", rollbackRules);
$("#refresh").addEventListener("click", refreshState);
$("#export-ledger").addEventListener("click", exportEvidence);
$("#verify-ledger").addEventListener("click", async () => {
  const result = await verifyEvidenceChain(currentEvents);
  notify(result.message, !result.valid);
});
$("#policy-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 512 * 1024) return notify("Policy file exceeds 512 KiB.", true);
  try {
    $("#policy-source").value = await file.text();
    if (validateAndCompile()) notify("Policy imported and validated. Deployment still requires approval.");
  } catch (error) { notify(error instanceof Error ? error.message : "Could not read the selected policy.", true); }
});
$("#policy-source").addEventListener("input", () => { currentPolicy = null; latestCompilation = null; $("#apply").disabled = true; });

refreshState();

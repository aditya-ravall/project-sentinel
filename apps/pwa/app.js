import {
  SAMPLE_POLICY,
  PolicyValidationError,
  LocalVault,
  appendEvidenceEvent,
  decryptBackup,
  encryptBackup,
  evaluateRequest,
  exportEvidenceBundle,
  parsePolicyJson,
  serializePolicy,
  validatePolicy,
  verifyEvidenceChain,
} from "./runtime/index.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let pendingInstallPrompt = null;
const state = {
  vault: null,
  policies: [],
  events: [],
  activePolicyId: null,
  draftDirty: false,
  integrity: null,
  noticeTimer: null,
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function showAlert(message, kind = "success") {
  const alert = $("#global-alert");
  alert.textContent = message;
  alert.classList.toggle("error", kind === "error");
  alert.hidden = false;
  clearTimeout(state.noticeTimer);
  state.noticeTimer = setTimeout(() => { alert.hidden = true; }, 5000);
}

function askConfirmation(message, actionLabel = "Continue") {
  return new Promise((resolve) => {
    const dialog = $("#confirm-dialog");
    $("#confirm-message").textContent = message;
    $("#confirm-accept").textContent = actionLabel;
    dialog.hidden = false;
    const finish = (result) => {
      dialog.hidden = true;
      $("#confirm-cancel").removeEventListener("click", cancel);
      $("#confirm-accept").removeEventListener("click", accept);
      dialog.removeEventListener("click", backdrop);
      document.removeEventListener("keydown", escape);
      resolve(result);
    };
    const cancel = () => finish(false);
    const accept = () => finish(true);
    const backdrop = (event) => { if (event.target === dialog) finish(false); };
    const escape = (event) => { if (event.key === "Escape") finish(false); };
    $("#confirm-cancel").addEventListener("click", cancel);
    $("#confirm-accept").addEventListener("click", accept);
    dialog.addEventListener("click", backdrop);
    document.addEventListener("keydown", escape);
  });
}

function downloadText(filename, content, type = "application/json") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getDraft() {
  return parsePolicyJson($("#policy-editor").value);
}

function setDraft(policy, status = "Unsaved draft") {
  $("#policy-editor").value = serializePolicy(policy);
  $("#editor-size").textContent = `${new Blob([$("#policy-editor").value]).size.toLocaleString()} bytes`;
  $("#editor-status").textContent = status;
  state.draftDirty = status !== "Saved locally";
}

function currentSavedPolicy() {
  return state.policies.find((item) => item.policy.id === state.activePolicyId) ?? state.policies[0] ?? null;
}

async function appendEvent(eventType, policyId, details = {}) {
  if (!state.vault) return;
  const check = await verifyEvidenceChain(state.events);
  if (!check.valid) throw new Error(`Evidence chain integrity failure: ${check.message} New events were not appended.`);
  state.events = await appendEvidenceEvent(state.events, {
    policyId,
    eventType,
    result: details.result ?? "success",
    verification: {
      level: details.level ?? "verified",
      method: details.method ?? "Sentinel local runtime operation",
      confidence: details.confidence ?? "high",
      limitations: details.limitations ?? ["This record describes a local Sentinel operation, not remote server behavior or per-request browser enforcement."],
    },
    ...(details.ruleId ? { ruleId: details.ruleId } : {}),
    ...(details.adapterId ? { adapterId: details.adapterId } : {}),
  });
  await state.vault.saveEvidence(state.events);
  state.integrity = await verifyEvidenceChain(state.events);
  renderOverview();
  renderLedger();
}

function renderOverview() {
  const ruleCount = state.policies.reduce((sum, policy) => sum + policy.policy.rules.length, 0);
  $("#metric-policies").textContent = String(state.policies.length);
  $("#metric-rules").textContent = String(ruleCount);
  $("#metric-events").textContent = String(state.events.length);
  $("#metric-enforcement").textContent = "Not connected";
  const vaultState = state.vault ? { mark: "good", title: "Local vault", desc: "IndexedDB is available in this browser profile.", state: "READY" } : { mark: "bad", title: "Local vault", desc: "IndexedDB could not be opened.", state: "UNAVAILABLE" };
  const integrityState = state.integrity?.valid ? { mark: "good", title: "Evidence integrity", desc: state.integrity.message, state: "VALID" } : state.integrity ? { mark: "bad", title: "Evidence integrity", desc: state.integrity.message, state: "WARNING" } : { mark: "pending", title: "Evidence integrity", desc: "No chain verification has been run.", state: "NOT CHECKED" };
  const items = [vaultState, integrityState, { mark: "pending", title: "Browser enforcement", desc: "Standalone PWA has no extension authority.", state: "NOT CONNECTED" }];
  $("#health-list").innerHTML = items.map((item) => `<div class="health-row"><span class="health-mark ${item.mark}">${item.mark === "good" ? "✓" : item.mark === "bad" ? "!" : "◷"}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.desc)}</small></div><span class="health-state">${escapeHtml(item.state)}</span></div>`).join("");
  const recent = [...state.events].slice(-5).reverse();
  $("#recent-events").innerHTML = recent.length ? `<div class="recent-event-list">${recent.map((event) => `<div class="health-row"><span class="health-mark good">✓</span><div><strong>${escapeHtml(event.eventType.replaceAll("_", " "))}</strong><small>${escapeHtml(new Date(event.timestamp).toLocaleString())}</small></div><span class="health-state">${escapeHtml(event.result.toUpperCase())}</span></div>`).join("")}</div>` : `<div class="empty-state compact-empty"><span class="empty-mark">▤</span><strong>No activity recorded</strong><p>Policy validation, edits and exports will appear here.</p></div>`;
}

function renderPolicySelect() {
  const select = $("#sim-policy");
  const oldValue = select.value;
  const options = state.policies.map((policy) => `<option value="${escapeHtml(policy.policy.id)}">${escapeHtml(policy.policy.name)}</option>`).join("");
  select.innerHTML = options || `<option value="">No saved policy</option>`;
  if (state.policies.some((policy) => policy.policy.id === oldValue)) select.value = oldValue;
  else if (state.activePolicyId && state.policies.some((policy) => policy.policy.id === state.activePolicyId)) select.value = state.activePolicyId;
}

function renderLedger() {
  $("#ledger-count").textContent = String(state.events.length);
  $("#ledger-integrity").textContent = state.integrity ? (state.integrity.valid ? "VALID" : "TAMPER WARNING") : "NOT CHECKED";
  $("#ledger-integrity-note").textContent = state.integrity ? state.integrity.message : "Verification not yet run";
  const container = $("#ledger-events");
  const events = [...state.events].reverse();
  if (!events.length) {
    container.className = "empty-state";
    container.innerHTML = `<span class="empty-mark">▤</span><strong>No evidence events</strong><p>Save or validate a policy to create the first local record.</p>`;
    return;
  }
  container.className = "table-scroll";
  container.innerHTML = `<table class="event-table"><thead><tr><th>SEQUENCE</th><th>EVENT</th><th>POLICY</th><th>RESULT</th><th>VERIFICATION</th><th>HASH</th></tr></thead><tbody>${events.map((event) => `<tr><td>${event.sequence}</td><td><span class="event-type">${escapeHtml(event.eventType.replaceAll("_", " "))}</span><small>${escapeHtml(new Date(event.timestamp).toLocaleString())}</small></td><td>${escapeHtml(event.policyId)}</td><td><span class="event-result ${event.result}">${escapeHtml(event.result.toUpperCase())}</span></td><td>${escapeHtml(event.verification.level.toUpperCase())}<small>${escapeHtml(event.verification.method)}</small></td><td><span class="event-hash">${escapeHtml(event.eventHash.slice(0, 16))}…</span></td></tr>`).join("")}</tbody></table>`;
}

function renderAll() {
  renderOverview();
  renderPolicySelect();
  renderLedger();
}

function route() {
  const routeName = location.hash.replace(/^#/, "") || "overview";
  const view = $(`[data-view="${CSS.escape(routeName)}"]`);
  if (!view) return;
  $$(".view").forEach((item) => item.classList.toggle("active", item === view));
  $$(".nav-link").forEach((item) => item.classList.toggle("active", item.dataset.route === routeName));
  $("#breadcrumb-current").textContent = routeName.replaceAll("-", " ").toUpperCase();
  $("#sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function displayValidation(policy) {
  $("#validation-badge").className = "status-pill neutral";
  $("#validation-badge").textContent = "VALID";
  $("#validation-output").innerHTML = `<div class="validation-result good"><span class="v-icon">✓</span><span>Strict SPL 1.0 schema validation passed.</span></div><div class="validation-result good"><span class="v-icon">✓</span><span>${policy.policy.rules.length} rule(s) · ${new Set(policy.policy.rules.flatMap((rule) => rule.when.request_domains)).size} distinct hostname(s).</span></div><div class="validation-result good"><span class="v-icon">✓</span><span>Identifiers, domains and rule precedence are valid.</span></div><div class="validation-result ${policy.policy.rules.some((rule) => rule.action === "report") ? "bad" : "good"}"><span class="v-icon">${policy.policy.rules.some((rule) => rule.action === "report") ? "!" : "✓"}</span><span>${policy.policy.rules.filter((rule) => rule.action === "report").length} report-only rule(s) will not be enforced by Chromium.</span></div>`;
}

function displayValidationError(error) {
  const issues = error instanceof PolicyValidationError ? error.issues : [{ code: "ERROR", message: error instanceof Error ? error.message : "Unknown validation error." }];
  $("#validation-badge").className = "status-pill warning";
  $("#validation-badge").textContent = `${issues.length} ISSUE(S)`;
  $("#validation-output").innerHTML = issues.map((issue) => `<div class="validation-result bad"><span class="v-icon">!</span><span><strong>${escapeHtml(issue.code)}</strong><br>${escapeHtml(issue.message)}</span></div>`).join("");
}

async function validateDraft() {
  try {
    const policy = getDraft();
    displayValidation(policy);
    await appendEvent("policy_validated", policy.policy.id, { method: "Sentinel strict SPL 1.0 validator", limitations: ["Schema validation does not compile or deploy browser rules."] });
    showAlert("Policy validation passed.");
    return policy;
  } catch (error) {
    displayValidationError(error);
    showAlert(error instanceof Error ? error.message : "Policy validation failed.", "error");
    return null;
  }
}

async function savePolicy() {
  try {
    const policy = getDraft();
    const exists = state.policies.some((item) => item.policy.id === policy.policy.id);
    await state.vault.savePolicy(policy);
    state.policies = await state.vault.getPolicies();
    state.activePolicyId = policy.policy.id;
    setDraft(policy, "Saved locally");
    displayValidation(policy);
    await appendEvent(exists ? "policy_modified" : "policy_created", policy.policy.id, { method: "SPL validator + IndexedDB transaction", limitations: ["Saved locally only; no browser enforcement was initiated."] });
    renderAll();
    showAlert(exists ? "Policy version saved locally." : "Policy created and saved locally.");
  } catch (error) {
    displayValidationError(error);
    showAlert(error instanceof Error ? error.message : "Policy could not be saved.", "error");
  }
}

async function exportPolicy() {
  try {
    const policy = getDraft();
    const filename = `${policy.policy.id}.spl.json`;
    downloadText(filename, serializePolicy(policy));
    await appendEvent("policy_exported", policy.policy.id, { method: "Local JSON serialization and browser download", limitations: ["Export does not prove that the policy has been deployed."] });
    showAlert(`Exported ${filename}.`);
  } catch (error) {
    showAlert(error instanceof Error ? error.message : "Policy export failed.", "error");
  }
}

async function importPolicyFile(file) {
  if (!file) return;
  if (file.size > 512 * 1024) return showAlert("Policy file exceeds the 512 KiB input limit.", "error");
  try {
    const policy = parsePolicyJson(await file.text());
    setDraft(policy, "Imported · not saved");
    displayValidation(policy);
    showAlert("Policy imported into the editor. Save it to persist locally.");
  } catch (error) {
    displayValidationError(error);
    showAlert(error instanceof Error ? error.message : "Policy import failed.", "error");
  }
}

function simulate() {
  try {
    const host = $("#sim-domain").value;
    let policy;
    const selected = $("#sim-policy").value;
    policy = selected ? state.policies.find((item) => item.policy.id === selected) : null;
    if (!policy) policy = getDraft();
    const decision = evaluateRequest(policy, host);
    const kind = decision.status === "would_block" ? "block" : decision.status === "would_allow" ? "allow" : decision.status === "report_only" ? "report" : decision.status === "conflict" ? "conflict" : "none";
    const title = { block: "WOULD BLOCK", allow: "WOULD ALLOW", report: "REPORT ONLY", conflict: "CONFLICT", none: "NO MATCH" }[kind];
    $("#simulation-output").innerHTML = `<div class="decision-card"><div class="decision-status ${kind}">${title}</div><div class="decision-domain">${escapeHtml(decision.requestDomain)}</div><div class="decision-explanation">${escapeHtml(decision.explanation)}</div>${decision.matchedRuleIds.map((id) => `<span class="match-chip">${escapeHtml(id)}</span>`).join("")}</div>`;
  } catch (error) {
    $("#simulation-output").innerHTML = `<div class="validation-result bad"><span class="v-icon">!</span><span>${escapeHtml(error instanceof Error ? error.message : "Simulation failed.")}</span></div>`;
  }
}

async function createEncryptedBackup() {
  const passphrase = $("#backup-passphrase").value;
  try {
    if (passphrase.length < 12) throw new Error("Passphrase must contain at least 12 characters.");
    const payload = { format: "sentinel-vault-backup", version: 1, exportedAt: new Date().toISOString(), policies: state.policies, events: state.events };
    const encrypted = await encryptBackup(JSON.stringify(payload), passphrase);
    downloadText(`sentinel-backup-${new Date().toISOString().slice(0, 10)}.sentinel.json`, encrypted);
    $("#backup-passphrase").value = "";
    await appendEvent("encrypted_backup_created", "sentinel-vault", { method: "AES-256-GCM encrypted backup; PBKDF2-SHA256 key derivation", limitations: ["The live IndexedDB database is not encrypted by this operation."] });
    showAlert("Encrypted backup created. Store the passphrase separately.");
  } catch (error) {
    showAlert(error instanceof Error ? error.message : "Backup creation failed.", "error");
  }
}

async function restoreEncryptedBackup() {
  const file = $("#backup-file").files?.[0];
  const passphrase = $("#restore-passphrase").value;
  if (!file) return showAlert("Choose an encrypted Sentinel backup file first.", "error");
  if (file.size > 20 * 1024 * 1024) return showAlert("Backup exceeds the 20 MiB restore limit.", "error");
  try {
    const plaintext = await decryptBackup(await file.text(), passphrase);
    const payload = JSON.parse(plaintext);
    if (payload.format !== "sentinel-vault-backup" || payload.version !== 1 || !Array.isArray(payload.policies) || !Array.isArray(payload.events)) throw new Error("This backup does not contain a supported Sentinel vault payload.");
    const policies = payload.policies.map((item) => validatePolicy(item));
    const events = payload.events;
    const evidenceResult = await verifyEvidenceChain(events);
    if (!evidenceResult.valid) throw new Error(`Backup evidence verification failed: ${evidenceResult.message}`);
    const confirmed = await askConfirmation(`Restore ${policies.length} policy document(s) and ${events.length} evidence event(s)? Existing local Sentinel data will be replaced.`, "Replace local data");
    if (!confirmed) return;
    await state.vault.clearAll();
    for (const policy of policies) await state.vault.savePolicy(policy);
    await state.vault.saveEvidence(events);
    state.policies = policies;
    state.events = events;
    state.activePolicyId = policies[0]?.policy.id ?? null;
    state.integrity = evidenceResult;
    if (policies[0]) setDraft(policies[0], "Saved locally");
    renderAll();
    $("#restore-passphrase").value = "";
    showAlert("Backup restored and policy documents validated.");
  } catch (error) {
    showAlert(error instanceof Error ? error.message : "Backup restore failed.", "error");
  }
}

async function clearVault() {
  const confirmed = await askConfirmation("Delete all locally saved policies, policy versions, evidence and settings from this browser profile? This does not remove extension rules.", "Delete local data");
  if (!confirmed) return;
  try {
    await state.vault.clearAll();
    state.policies = [];
    state.events = [];
    state.activePolicyId = null;
    state.integrity = null;
    setDraft(SAMPLE_POLICY, "Starter template · not saved");
    renderAll();
    showAlert("Local Sentinel data deleted. Deployed extension rules were not changed.");
  } catch (error) {
    showAlert(error instanceof Error ? error.message : "Could not clear local data.", "error");
  }
}

function addRuleFromForm(event) {
  event.preventDefault();
  try {
    const draft = getDraft();
    const domain = $("#rule-domain").value.trim();
    const action = $("#rule-action").value;
    const rule = {
      id: `rule-${crypto.randomUUID().slice(0, 8)}`,
      subject: "network_request",
      action,
      priority: Number($("#rule-priority").value),
      when: { request_domains: [domain] },
      scope: { match: $("#rule-match").value },
      protected: action === "block" && $("#rule-protected").checked,
      require_confirmation: false,
    };
    draft.policy.rules.push(rule);
    const normalized = validatePolicy(draft);
    setDraft(normalized, "Modified · not saved");
    $("#rule-domain").value = "";
    displayValidation(normalized);
    showAlert(`Added rule ${rule.id} to the editor. Save the policy to persist it.`);
  } catch (error) {
    displayValidationError(error);
    showAlert(error instanceof Error ? error.message : "Could not add rule.", "error");
  }
}

async function start() {
  try {
    state.vault = await LocalVault.open();
    state.policies = await state.vault.getPolicies();
    state.events = await state.vault.getEvidence();
    state.activePolicyId = state.policies[0]?.policy.id ?? null;
    state.integrity = state.events.length ? await verifyEvidenceChain(state.events) : null;
    if (state.policies[0]) setDraft(state.policies[0], "Saved locally");
    else setDraft(SAMPLE_POLICY, "Starter template · not saved");
    if (state.integrity && !state.integrity.valid) showAlert(`Evidence integrity warning: ${state.integrity.message}`, "error");
    renderAll();
  } catch (error) {
    showAlert(error instanceof Error ? `Local vault unavailable: ${error.message}` : "Local vault unavailable.", "error");
    $("#health-list").innerHTML = `<div class="health-row"><span class="health-mark bad">!</span><div><strong>Local vault</strong><small>${escapeHtml(error instanceof Error ? error.message : "IndexedDB unavailable")}</small></div><span class="health-state">ERROR</span></div>`;
  }

  window.addEventListener("hashchange", route);
  route();
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    pendingInstallPrompt = event;
    $("#install-pwa").hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    pendingInstallPrompt = null;
    $("#install-pwa").hidden = true;
    showAlert("Project Sentinel was installed on this device.");
  });
  $("#install-pwa").addEventListener("click", async () => {
    if (!pendingInstallPrompt) return;
    await pendingInstallPrompt.prompt();
    const outcome = await pendingInstallPrompt.userChoice;
    pendingInstallPrompt = null;
    $("#install-pwa").hidden = true;
    if (outcome.outcome === "accepted") showAlert("Installation accepted.");
  });
  $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#policy-editor").addEventListener("input", () => {
    state.draftDirty = true;
    $("#editor-status").textContent = "Unsaved changes";
    $("#editor-size").textContent = `${new Blob([$("#policy-editor").value]).size.toLocaleString()} bytes`;
  });
  $("#format-json").addEventListener("click", () => {
    try { setDraft(validatePolicy(JSON.parse($("#policy-editor").value)), "Formatted · not saved"); showAlert("JSON formatted."); }
    catch (error) { showAlert(error instanceof Error ? error.message : "JSON cannot be formatted.", "error"); }
  });
  $("#load-sample").addEventListener("click", () => { setDraft(SAMPLE_POLICY, "Starter template · not saved"); $("#validation-output").innerHTML = `<div class="mini-empty">Starter policy loaded. Validate it before saving.</div>`; $("#validation-badge").textContent = "NOT RUN"; });
  $("#save-policy").addEventListener("click", savePolicy);
  $("#validate-policy").addEventListener("click", validateDraft);
  $("#quick-export").addEventListener("click", exportPolicy);
  $("#export-policy").addEventListener("click", exportPolicy);
  $("#import-policy-file").addEventListener("change", (event) => importPolicyFile(event.target.files?.[0]));
  $("#rule-form").addEventListener("submit", addRuleFromForm);
  $("#run-simulation").addEventListener("click", simulate);
  $("#sim-domain").addEventListener("keydown", (event) => { if (event.key === "Enter") simulate(); });
  $$("[data-example]").forEach((button) => button.addEventListener("click", () => { $("#sim-domain").value = button.dataset.example; simulate(); }));
  $("#sim-policy").addEventListener("change", simulate);
  $("#verify-ledger").addEventListener("click", async () => {
    state.integrity = await verifyEvidenceChain(state.events);
    renderLedger();
    renderOverview();
    showAlert(state.integrity.message, state.integrity.valid ? "success" : "error");
  });
  $("#export-ledger").addEventListener("click", async () => {
    downloadText("sentinel-evidence-bundle.json", exportEvidenceBundle(state.events));
    if (state.events.length) await appendEvent("evidence_exported", "sentinel-evidence", { method: "Local JSON evidence bundle export", limitations: ["The exported hash chain is tamper-evident but not independently signed."] });
    showAlert("Evidence bundle exported.");
  });
  $("#create-backup").addEventListener("click", createEncryptedBackup);
  $("#restore-backup").addEventListener("click", restoreEncryptedBackup);
  $("#clear-vault").addEventListener("click", clearVault);
  $("#backup-file").addEventListener("change", () => { if ($( "#backup-file").files?.[0]) showAlert("Backup selected. Enter its passphrase to continue."); });
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => showAlert("Offline service worker could not be registered in this hosting context.", "error"));
  }
}

start();

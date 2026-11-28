import {
  appendEvidenceEvent,
  compileEnabledChromiumPolicy,
  SENTINEL_DNR_ID_BASE,
  SENTINEL_DNR_ID_END,
  validatePolicy,
  verifyEvidenceChain,
} from "./runtime/index.js";

const STORAGE = {
  activePolicy: "sentinel.activePolicy",
  activeStatus: "sentinel.activeStatus",
  deployedAt: "sentinel.deployedAt",
  pending: "sentinel.pendingOperation",
  lastGood: "sentinel.lastKnownGood",
  events: "sentinel.evidenceEvents",
  recoveryWarning: "sentinel.recoveryWarning",
};

function isSentinelRule(rule) {
  return Number.isInteger(rule.id) && rule.id >= SENTINEL_DNR_ID_BASE && rule.id < SENTINEL_DNR_ID_END;
}
function stable(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
}
function rulesEqual(a, b) {
  return stable([...a].sort((x, y) => x.id - y.id)) === stable([...b].sort((x, y) => x.id - y.id));
}
async function getManagedRules() {
  return (await chrome.declarativeNetRequest.getDynamicRules()).filter(isSentinelRule);
}
async function getStored() {
  return chrome.storage.local.get(Object.values(STORAGE));
}
async function saveEvidence(input) {
  try {
    const stored = await chrome.storage.local.get(STORAGE.events);
    const existing = Array.isArray(stored[STORAGE.events]) ? stored[STORAGE.events] : [];
    const integrity = await verifyEvidenceChain(existing);
    if (!integrity.valid) throw new Error(`Existing evidence chain invalid: ${integrity.message}`);
    const updated = await appendEvidenceEvent(existing, input);
    await chrome.storage.local.set({ [STORAGE.events]: updated });
    return { ok: true, count: updated.length };
  } catch (error) {
    await chrome.storage.local.set({ [STORAGE.recoveryWarning]: `Evidence ledger could not be updated: ${error instanceof Error ? error.message : "unknown error"}` });
    return { ok: false, error: error instanceof Error ? error.message : "Evidence ledger update failed." };
  }
}
async function checkRegexSupport(instructions) {
  for (const rule of instructions) {
    const regex = rule.condition.regexFilter;
    if (!regex) continue;
    const result = await chrome.declarativeNetRequest.isRegexSupported({ regex, isCaseSensitive: false });
    if (!result.isSupported) throw new Error(`Chromium does not support the exact-domain matcher for rule ID ${rule.id}${result.reason ? ` (${result.reason})` : ""}. No rules were changed.`);
  }
}
async function replaceManagedRules(nextRules) {
  const before = await getManagedRules();
  const removeRuleIds = before.map((rule) => rule.id);
  // updateDynamicRules is atomic: the browser either applies the full replacement or leaves the old rule set untouched.
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: nextRules });
  let after = [];
  let verificationError = null;
  try {
    after = await getManagedRules();
    if (rulesEqual(after, nextRules)) return { before, after };
    verificationError = new Error("Post-apply inspection did not match the compiled rule set.");
  } catch (error) {
    verificationError = error instanceof Error ? error : new Error("Post-apply inspection failed.");
  }

  // The update itself may have succeeded even when read-back verification fails. Restore the exact
  // pre-operation snapshot using the union of known old/new managed IDs, then verify restoration.
  const allKnownIds = [...new Set([...before, ...nextRules].map((rule) => rule.id))];
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: allKnownIds, addRules: before });
    const restored = await getManagedRules();
    if (!rulesEqual(restored, before)) throw new Error("Restored rule snapshot does not match the pre-operation state.");
  } catch (rollbackError) {
    throw new Error(`Post-apply verification failed (${verificationError.message}) and automatic restoration failed (${rollbackError instanceof Error ? rollbackError.message : "unknown error"}). Inspect active browser rules before relying on them.`);
  }
  throw new Error(`Post-apply verification failed; the previous Sentinel rule set was restored. ${verificationError.message}`);
}
async function rollbackToSnapshot(snapshot) {
  const current = await getManagedRules();
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: current.map((rule) => rule.id), addRules: snapshot ?? [] });
  const after = await getManagedRules();
  if (!rulesEqual(after, snapshot ?? [])) throw new Error("Rollback verification failed: installed rules differ from the previous snapshot.");
  return after;
}
async function preflight(policy) {
  const normalized = validatePolicy(policy);
  const compilation = compileEnabledChromiumPolicy(normalized);
  if (!normalized.policy.enabled && compilation.instructions.length !== 0) throw new Error("Disabled policy unexpectedly produced enforcement instructions.");
  if (compilation.instructions.length > 1000) throw new Error("This release caps deployment at 1,000 dynamic rules to stay below Chromium's regex and policy constraints.");
  await checkRegexSupport(compilation.instructions);
  return { normalized, compilation };
}

async function applyPolicy(untrustedPolicy) {
  const { normalized, compilation } = await preflight(untrustedPolicy);
  const before = await getManagedRules();
  const stored = await getStored();
  const previousPolicy = stored[STORAGE.activePolicy] ?? null;
  const previousStatus = stored[STORAGE.activeStatus] ?? "disabled";
  const pending = {
    policy: normalized,
    beforeRules: before,
    nextRules: compilation.instructions,
    previousPolicy,
    previousStatus,
    startedAt: new Date().toISOString(),
  };
  await chrome.storage.local.set({ [STORAGE.pending]: pending, [STORAGE.recoveryWarning]: null });
  let applied = false;
  try {
    const { after } = await replaceManagedRules(compilation.instructions);
    applied = true;
    const committedAt = new Date().toISOString();
    await chrome.storage.local.set({
      [STORAGE.activePolicy]: normalized,
      [STORAGE.activeStatus]: normalized.policy.enabled ? "installed" : "disabled",
      [STORAGE.deployedAt]: committedAt,
      [STORAGE.lastGood]: { rules: before, policy: previousPolicy, status: previousStatus },
      [STORAGE.pending]: null,
      [STORAGE.recoveryWarning]: null,
    });
    const unsupportedCount = compilation.unsupportedRuleIds.length;
    const evidence = await saveEvidence({
      policyId: normalized.policy.id,
      adapterId: "chromium-dnr",
      eventType: normalized.policy.enabled ? "rules_deployed" : "policy_disabled",
      result: "success",
      verification: {
        level: normalized.policy.enabled && after.length ? "installed" : "verified",
        method: "chrome.declarativeNetRequest.updateDynamicRules + getDynamicRules post-apply inspection",
        confidence: "high",
        limitations: [
          "The receipt confirms the managed dynamic rules are installed in the browser rule store.",
          "It does not prove that a specific production request was matched or blocked.",
          "Report-only rules are not installed as network actions.",
          ...(unsupportedCount ? [`${unsupportedCount} report-only rule(s) remain unsupported by this adapter.`] : []),
        ],
      },
    });
    return { ok: true, status: normalized.policy.enabled ? "installed" : "disabled", managedRuleCount: after.length, unsupportedRuleIds: compilation.unsupportedRuleIds, evidenceRecorded: evidence.ok };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deployment failed.";
    let recoveryMessage = "";
    try {
      if (applied) await rollbackToSnapshot(before);
      await chrome.storage.local.set({
        [STORAGE.activePolicy]: previousPolicy,
        [STORAGE.activeStatus]: previousStatus,
        [STORAGE.pending]: null,
      });
    } catch (rollbackError) {
      recoveryMessage = ` Automatic recovery also failed: ${rollbackError instanceof Error ? rollbackError.message : "unknown rollback error"}. Inspect the active browser rules before relying on them.`;
      await chrome.storage.local.set({ [STORAGE.recoveryWarning]: recoveryMessage });
    }
    await saveEvidence({
      policyId: normalized.policy.id,
      adapterId: "chromium-dnr",
      eventType: "rule_deployment_failed",
      result: "failure",
      verification: { level: "failed", method: "DNR update / post-apply inspection / recovery", confidence: "high", limitations: [message, recoveryMessage || "The previous managed rules were preserved or restored where possible."] },
    });
    throw new Error(`${message}${recoveryMessage}`);
  }
}

async function disablePolicy() {
  const before = await getManagedRules();
  const stored = await getStored();
  await chrome.storage.local.set({
    [STORAGE.lastGood]: { rules: before, policy: stored[STORAGE.activePolicy] ?? null, status: stored[STORAGE.activeStatus] ?? "installed" },
  });
  const after = await replaceManagedRules([]).then((result) => result.after);
  await chrome.storage.local.set({ [STORAGE.activeStatus]: "disabled", [STORAGE.deployedAt]: new Date().toISOString(), [STORAGE.pending]: null });
  const evidence = await saveEvidence({ policyId: stored[STORAGE.activePolicy]?.policy?.id ?? "sentinel-extension", adapterId: "chromium-dnr", eventType: "policy_disabled", result: "success", verification: { level: "verified", method: "getDynamicRules post-disable inspection", confidence: "high", limitations: ["Only Sentinel-managed rules were removed; other extensions and browser controls are not affected."] } });
  return { ok: true, managedRuleCount: after.length, evidenceRecorded: evidence.ok };
}

async function rollbackPolicy() {
  const stored = await getStored();
  const snapshot = stored[STORAGE.lastGood];
  if (!snapshot || !Array.isArray(snapshot.rules)) throw new Error("No last known-good Sentinel snapshot is available.");
  const current = await getManagedRules();
  const restored = await rollbackToSnapshot(snapshot.rules);
  await chrome.storage.local.set({
    [STORAGE.lastGood]: { rules: current, policy: stored[STORAGE.activePolicy] ?? null, status: stored[STORAGE.activeStatus] ?? "installed" },
    [STORAGE.activePolicy]: snapshot.policy ?? null,
    [STORAGE.activeStatus]: snapshot.status ?? (restored.length ? "installed" : "disabled"),
    [STORAGE.deployedAt]: new Date().toISOString(),
  });
  const evidence = await saveEvidence({
    policyId: snapshot.policy?.policy?.id ?? "sentinel-extension",
    adapterId: "chromium-dnr",
    eventType: "policy_rollback_completed",
    result: "success",
    verification: { level: restored.length ? "installed" : "verified", method: "Atomic dynamic-rule replacement + getDynamicRules inspection", confidence: "high", limitations: ["The receipt verifies the restored browser rule set, not subsequent request outcomes."] },
  });
  return { ok: true, managedRuleCount: restored.length, evidenceRecorded: evidence.ok };
}

async function recoverPendingOperation() {
  const stored = await getStored();
  const pending = stored[STORAGE.pending];
  if (!pending) return;
  try {
    const current = await getManagedRules();
    if (rulesEqual(current, pending.nextRules)) {
      await chrome.storage.local.set({
        [STORAGE.activePolicy]: pending.policy,
        [STORAGE.activeStatus]: pending.policy.policy.enabled ? "installed" : "disabled",
        [STORAGE.deployedAt]: new Date().toISOString(),
        [STORAGE.lastGood]: { rules: pending.beforeRules, policy: pending.previousPolicy, status: pending.previousStatus },
        [STORAGE.pending]: null,
        [STORAGE.recoveryWarning]: null,
      });
      await saveEvidence({ policyId: pending.policy.policy.id, adapterId: "chromium-dnr", eventType: "deployment_recovered_after_worker_restart", result: "success", verification: { level: "installed", method: "Pending operation reconciliation with getDynamicRules", confidence: "high", limitations: ["The browser rule set was reconciled after worker restart; per-request outcomes are not observed."] } });
    } else if (rulesEqual(current, pending.beforeRules)) {
      await chrome.storage.local.set({ [STORAGE.pending]: null, [STORAGE.recoveryWarning]: "An interrupted policy update was not committed. The prior Sentinel rule set is still installed." });
    } else {
      await chrome.storage.local.set({ [STORAGE.recoveryWarning]: "Pending deployment state does not match the installed Sentinel rules. Automatic recovery was not attempted; inspect the active rules manually." });
    }
  } catch (error) {
    await chrome.storage.local.set({ [STORAGE.recoveryWarning]: `Deployment recovery check failed: ${error instanceof Error ? error.message : "unknown error"}` });
  }
}

async function getState() {
  await recoverPendingOperation();
  const stored = await getStored();
  const rules = await getManagedRules();
  const events = Array.isArray(stored[STORAGE.events]) ? stored[STORAGE.events] : [];
  const integrity = await verifyEvidenceChain(events);
  return {
    ok: true,
    status: stored[STORAGE.activeStatus] ?? (rules.length ? "installed" : "disabled"),
    managedRuleCount: rules.length,
    activePolicy: stored[STORAGE.activePolicy] ?? null,
    deployedAt: stored[STORAGE.deployedAt] ?? null,
    pending: Boolean(stored[STORAGE.pending]),
    recoveryWarning: stored[STORAGE.recoveryWarning] ?? null,
    browserVersion: navigator.userAgent.match(/(?:Chrome|Chromium)\/(\d+(?:\.\d+)?)/)?.[1] ?? "Chromium-compatible",
    events,
    evidenceIntegrity: integrity,
    rules,
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) return false;
  let operation;
  if (message?.type === "GET_STATE") operation = getState();
  else if (message?.type === "APPLY_POLICY") operation = applyPolicy(message.policy);
  else if (message?.type === "DISABLE_POLICY") operation = disablePolicy();
  else if (message?.type === "ROLLBACK_POLICY") operation = rollbackPolicy();
  else return false;
  operation.then((result) => sendResponse(result)).catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : "Sentinel operation failed." }));
  return true;
});

chrome.runtime.onInstalled.addListener(() => { recoverPendingOperation().catch(() => undefined); });
chrome.runtime.onStartup.addListener(() => { recoverPendingOperation().catch(() => undefined); });

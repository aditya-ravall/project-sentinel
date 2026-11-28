import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { verifyEvidenceChain } from "../../packages/runtime/dist/index.js";

function createChromeMock() {
  const local = {};
  const rules = [];
  let failNextUpdate = false;
  let regexSupported = true;
  const listeners = {};
  const clone = (value) => structuredClone(value);

  const chrome = {
    runtime: {
      id: "sentinel-test-extension",
      onMessage: { addListener(listener) { listeners.message = listener; } },
      onInstalled: { addListener(listener) { listeners.installed = listener; } },
      onStartup: { addListener(listener) { listeners.startup = listener; } },
    },
    storage: {
      local: {
        async get(keys) {
          if (typeof keys === "string") return { [keys]: clone(local[keys]) };
          if (Array.isArray(keys)) return Object.fromEntries(keys.map((key) => [key, clone(local[key])]));
          return clone(local);
        },
        async set(values) { Object.assign(local, clone(values)); },
      },
    },
    declarativeNetRequest: {
      async isRegexSupported() { return { isSupported: regexSupported, reason: regexSupported ? undefined : "mock unsupported regex" }; },
      async getDynamicRules() { return clone(rules); },
      async updateDynamicRules({ removeRuleIds = [], addRules = [] }) {
        if (failNextUpdate) {
          failNextUpdate = false;
          throw new Error("mock atomic update failure");
        }
        for (let index = rules.length - 1; index >= 0; index -= 1) {
          if (removeRuleIds.includes(rules[index].id)) rules.splice(index, 1);
        }
        rules.push(...clone(addRules));
      },
    },
    __state: {
      local,
      rules,
      listeners,
      failUpdate() { failNextUpdate = true; },
      setRegexSupport(value) { regexSupported = value; },
    },
  };
  return chrome;
}

function policy(id, domain, match = "domain_and_subdomains") {
  return {
    version: "1.0",
    policy: {
      id,
      name: `Test ${id}`,
      enabled: true,
      rules: [{
        id: `rule-${id}`,
        subject: "network_request",
        action: "block",
        priority: 100,
        when: { request_domains: [domain] },
        scope: { match },
        protected: true,
        require_confirmation: false,
      }],
    },
    defaults: { unsupported_capability: "report", enforcement_failure: "notify" },
  };
}

const mock = createChromeMock();
globalThis.chrome = mock;
const workerUrl = pathToFileURL(resolve("dist/chromium-extension/service-worker.js")).href;
await import(`${workerUrl}?test=extension-service-worker`);

async function message(type, payload = {}) {
  const sender = { id: mock.runtime.id, url: `chrome-extension://${mock.runtime.id}/options.html` };
  return new Promise((resolveResponse) => {
    const keepsChannelOpen = mock.__state.listeners.message({ type, ...payload }, sender, resolveResponse);
    if (keepsChannelOpen !== true) resolveResponse({ ok: false, error: "Message rejected or no asynchronous response." });
  });
}

test("extension service worker applies, replaces, rolls back and disables only managed rules", async () => {
  const first = await message("APPLY_POLICY", { policy: policy("first", "first.example") });
  assert.equal(first.ok, true);
  assert.equal(first.status, "installed");
  assert.equal(mock.__state.rules.length, 1);
  const firstRuleId = mock.__state.rules[0].id;

  const second = await message("APPLY_POLICY", { policy: policy("second", "second.example", "exact") });
  assert.equal(second.ok, true);
  assert.equal(mock.__state.rules.length, 1);
  assert.notEqual(mock.__state.rules[0].id, firstRuleId);

  const rolledBack = await message("ROLLBACK_POLICY");
  assert.equal(rolledBack.ok, true);
  assert.equal(mock.__state.rules.length, 1);
  assert.equal(mock.__state.rules[0].id, firstRuleId);

  const state = await message("GET_STATE");
  assert.equal(state.status, "installed");
  assert.equal(state.activePolicy.policy.id, "first");
  assert.equal(state.evidenceIntegrity.valid, true);
  assert.ok(state.events.some((event) => event.eventType === "policy_rollback_completed"));

  const disabled = await message("DISABLE_POLICY");
  assert.equal(disabled.ok, true);
  assert.equal(disabled.managedRuleCount, 0);
  assert.equal(mock.__state.rules.length, 0);
  const disabledState = await message("GET_STATE");
  assert.equal(disabledState.status, "disabled");
  assert.equal((await verifyEvidenceChain(disabledState.events)).valid, true);
});

test("preflight failure leaves the current dynamic rules unchanged", async () => {
  await message("APPLY_POLICY", { policy: policy("stable", "stable.example") });
  const before = structuredClone(mock.__state.rules);
  mock.__state.setRegexSupport(false);
  const rejected = await message("APPLY_POLICY", { policy: policy("unsupported-regex", "not-supported.example", "exact") });
  mock.__state.setRegexSupport(true);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /does not support the exact-domain matcher/);
  assert.deepEqual(mock.__state.rules, before);
});

test("atomic DNR update failure preserves the prior rules and records failure", async () => {
  await message("APPLY_POLICY", { policy: policy("before-failure", "before.example") });
  const before = structuredClone(mock.__state.rules);
  mock.__state.failUpdate();
  const failed = await message("APPLY_POLICY", { policy: policy("update-failure", "after.example") });
  assert.equal(failed.ok, false);
  assert.match(failed.error, /mock atomic update failure/);
  assert.deepEqual(mock.__state.rules, before);
  const state = await message("GET_STATE");
  assert.equal(state.activePolicy.policy.id, "before-failure");
  assert.ok(state.events.some((event) => event.eventType === "rule_deployment_failed"));
  assert.equal(state.evidenceIntegrity.valid, true);
});

test("untrusted website messages are rejected at the extension boundary", async () => {
  const before = structuredClone(mock.__state.rules);
  const response = await new Promise((resolveResponse) => {
    const keepOpen = mock.__state.listeners.message({ type: "DISABLE_POLICY" }, { id: "web-page", url: "https://attacker.example/" }, resolveResponse);
    assert.equal(keepOpen, false);
    resolveResponse(null);
  });
  assert.equal(response, null);
  assert.deepEqual(mock.__state.rules, before);
});

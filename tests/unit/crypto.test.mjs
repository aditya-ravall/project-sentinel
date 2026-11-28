import test from "node:test";
import assert from "node:assert/strict";
import { decryptBackup, encryptBackup } from "../../packages/runtime/dist/index.js";

test("encrypted backup round-trips with a passphrase", async () => {
  const plaintext = JSON.stringify({ format: "sentinel-vault", version: 1, records: [{ id: "policy-1" }] });
  const encrypted = await encryptBackup(plaintext, "a sufficiently long test passphrase");
  assert.match(encrypted, /AES-256-GCM/);
  assert.equal(await decryptBackup(encrypted, "a sufficiently long test passphrase"), plaintext);
});

test("encrypted backup rejects a wrong passphrase and altered ciphertext", async () => {
  const encrypted = await encryptBackup("sensitive test payload", "a sufficiently long test passphrase");
  await assert.rejects(() => decryptBackup(encrypted, "a different long passphrase"), /decryption failed/i);
  const damaged = JSON.parse(encrypted);
  damaged.ciphertext = `${damaged.ciphertext.slice(0, -4)}AAAA`;
  await assert.rejects(() => decryptBackup(JSON.stringify(damaged), "a sufficiently long test passphrase"), /decryption failed/i);
});

test("encrypted backup rejects short passphrases and unsupported envelopes", async () => {
  await assert.rejects(() => encryptBackup("payload", "short"), /at least 12 characters/);
  await assert.rejects(() => decryptBackup(JSON.stringify({ format: "other" }), "a sufficiently long test passphrase"), /malformed/);
});

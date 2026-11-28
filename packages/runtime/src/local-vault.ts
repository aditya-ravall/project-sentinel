import type { EvidenceEvent, SentinelPolicy } from "./types.js";

const DB_NAME = "project-sentinel-vault";
const DB_VERSION = 2;

type StoreName = "policies" | "policy_versions" | "compiled_rules" | "capabilities" | "enforcement_events" | "evidence_events" | "checkpoints" | "settings";
type AuxiliaryStore = "compiled_rules" | "capabilities" | "enforcement_events" | "checkpoints";
export interface VaultRecord { id: string; [key: string]: unknown }

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

export class LocalVault {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(): Promise<LocalVault> {
    if (!("indexedDB" in globalThis)) throw new Error("IndexedDB is unavailable in this browser context.");
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = (event as IDBVersionChangeEvent).oldVersion;
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains("policies")) db.createObjectStore("policies", { keyPath: "policy.id" });
        if (!db.objectStoreNames.contains("policy_versions")) db.createObjectStore("policy_versions", { keyPath: "id", autoIncrement: true });
        if (!db.objectStoreNames.contains("evidence_events")) db.createObjectStore("evidence_events", { keyPath: "sequence" });
        if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
      }
      if (oldVersion < 2) {
        for (const name of ["compiled_rules", "capabilities", "enforcement_events", "checkpoints"] as AuxiliaryStore[]) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
        }
      }
    };
    const db = await requestResult(request);
    db.onversionchange = () => db.close();
    return new LocalVault(db);
  }

  async savePolicy(policy: SentinelPolicy): Promise<void> {
    const tx = this.db.transaction(["policies", "policy_versions"], "readwrite");
    tx.objectStore("policies").put(policy);
    tx.objectStore("policy_versions").add({ policyId: policy.policy.id, savedAt: new Date().toISOString(), policy });
    await transactionDone(tx);
  }

  async getPolicies(): Promise<SentinelPolicy[]> {
    const tx = this.db.transaction("policies", "readonly");
    const rows = await requestResult(tx.objectStore("policies").getAll()) as SentinelPolicy[];
    await transactionDone(tx);
    return rows;
  }

  async saveEvidence(events: EvidenceEvent[]): Promise<void> {
    const tx = this.db.transaction("evidence_events", "readwrite");
    const store = tx.objectStore("evidence_events");
    store.clear();
    for (const event of events) store.put(event);
    await transactionDone(tx);
  }

  async getEvidence(): Promise<EvidenceEvent[]> {
    const tx = this.db.transaction("evidence_events", "readonly");
    const rows = await requestResult(tx.objectStore("evidence_events").getAll()) as EvidenceEvent[];
    await transactionDone(tx);
    return rows.sort((a, b) => a.sequence - b.sequence);
  }

  async saveRecords(storeName: AuxiliaryStore, records: VaultRecord[]): Promise<void> {
    const tx = this.db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.clear();
    for (const record of records) store.put(record);
    await transactionDone(tx);
  }

  async getRecords<T extends VaultRecord>(storeName: AuxiliaryStore): Promise<T[]> {
    const tx = this.db.transaction(storeName, "readonly");
    const rows = await requestResult(tx.objectStore(storeName).getAll()) as T[];
    await transactionDone(tx);
    return rows;
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    const tx = this.db.transaction("settings", "readwrite");
    tx.objectStore("settings").put({ key, value });
    await transactionDone(tx);
  }

  async getSetting<T>(key: string): Promise<T | undefined> {
    const tx = this.db.transaction("settings", "readonly");
    const row = await requestResult(tx.objectStore("settings").get(key)) as { key: string; value: T } | undefined;
    await transactionDone(tx);
    return row?.value;
  }

  async clearAll(): Promise<void> {
    const tx = this.db.transaction(["policies", "policy_versions", "compiled_rules", "capabilities", "enforcement_events", "evidence_events", "checkpoints", "settings"], "readwrite");
    for (const name of ["policies", "policy_versions", "compiled_rules", "capabilities", "enforcement_events", "evidence_events", "checkpoints", "settings"] as StoreName[]) tx.objectStore(name).clear();
    await transactionDone(tx);
  }

  close(): void { this.db.close(); }
}

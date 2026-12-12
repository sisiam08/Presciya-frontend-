import test from "node:test";
import assert from "node:assert/strict";
import {
  PRESCRIPTION_CREATE_RECOVERY_MS,
  PrescriptionCreateKey,
  clearAllPrescriptionCreateRecovery,
  prescriptionCreateConfig,
} from "../src/lib/prescription-idempotency.ts";

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }
  get length() {
    return this.values.size;
  }
  key(index) {
    return [...this.values.keys()][index] ?? null;
  }
  getItem(key) {
    return this.values.get(key) ?? null;
  }
  setItem(key, value) {
    this.values.set(key, String(value));
  }
  removeItem(key) {
    this.values.delete(key);
  }
}

const scope = { userId: "user-1", workspaceId: "workspace-1" };

test("same logical create reuses one idempotency key across retries", () => {
  const key = new PrescriptionCreateKey();
  const first = key.get();
  const retry = key.get();
  assert.equal(first, retry);
  assert.ok(first.length > 10);
});

test("a genuinely new create operation receives a new key", () => {
  assert.notEqual(
    new PrescriptionCreateKey().get(),
    new PrescriptionCreateKey().get(),
  );
});

test("clearing after success gives a later new create a fresh key", () => {
  const key = new PrescriptionCreateKey();
  const first = key.get(scope);
  key.clear(scope);
  const next = key.get(scope);
  assert.notEqual(first, next);
});

test("create request config carries the idempotency header", () => {
  const value = new PrescriptionCreateKey().get();
  assert.equal(prescriptionCreateConfig(value).headers["Idempotency-Key"], value);
});

test("pending create key is recovered after refresh within the window", () => {
  const storage = new MemoryStorage();
  const now = 1_800_000_000_000;
  const first = new PrescriptionCreateKey(storage, () => now).get(scope);
  const recovered = new PrescriptionCreateKey(storage, () => now + 86_400_000).get(
    scope,
  );
  assert.equal(recovered, first);
});

test("expired recovery metadata is discarded and replaced", () => {
  const storage = new MemoryStorage();
  const now = 1_800_000_000_000;
  const first = new PrescriptionCreateKey(storage, () => now).get(scope);
  const afterExpiry = new PrescriptionCreateKey(
    storage,
    () => now + PRESCRIPTION_CREATE_RECOVERY_MS + 1,
  ).get(scope);
  assert.notEqual(afterExpiry, first);
});

test("recovery keys are isolated by user and workspace", () => {
  const storage = new MemoryStorage();
  const first = new PrescriptionCreateKey(storage).get(scope);
  const otherUser = new PrescriptionCreateKey(storage).get({
    userId: "user-2",
    workspaceId: scope.workspaceId,
  });
  const otherWorkspace = new PrescriptionCreateKey(storage).get({
    userId: scope.userId,
    workspaceId: "workspace-2",
  });
  assert.notEqual(first, otherUser);
  assert.notEqual(first, otherWorkspace);
  assert.notEqual(otherUser, otherWorkspace);
});

test("logout/workspace invalidation removes all pending create metadata", () => {
  const storage = new MemoryStorage();
  new PrescriptionCreateKey(storage).get(scope);
  new PrescriptionCreateKey(storage).get({
    userId: "user-2",
    workspaceId: "workspace-2",
  });
  assert.ok(storage.length >= 2);
  clearAllPrescriptionCreateRecovery(storage);
  assert.equal(storage.length, 0);
});

test("invalid recovery metadata is ignored safely", () => {
  const storage = new MemoryStorage();
  storage.setItem(
    "presciya.pendingPrescriptionCreate:user-1:workspace-1",
    "{not-json",
  );
  const key = new PrescriptionCreateKey(storage).get(scope);
  assert.ok(key.length > 10);
  assert.equal(storage.length, 1);
});

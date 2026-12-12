const RECOVERY_PREFIX = "presciya.pendingPrescriptionCreate:";
export const PRESCRIPTION_CREATE_RECOVERY_MS = 6 * 24 * 60 * 60 * 1000;

const fallbackKey = () =>
  `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const newPrescriptionIdempotencyKey = (): string =>
  typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : fallbackKey();

export type PrescriptionCreateScope = {
  userId: string;
  workspaceId: string;
};

type PendingCreate = {
  key: string;
  operationId: string;
  createdAt: number;
  userId: string;
  workspaceId: string;
};

const scopeKey = (scope: PrescriptionCreateScope) =>
  `${RECOVERY_PREFIX}${encodeURIComponent(scope.userId)}:${encodeURIComponent(
    scope.workspaceId,
  )}`;

const storageOrNull = (provided?: Storage | null): Storage | null => {
  if (provided) return provided;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const remove = (storage: Storage | null, key: string) => {
  try {
    storage?.removeItem(key);
  } catch {
    // Ignore storage failures; create still works in memory.
  }
};

const readPending = (
  scope: PrescriptionCreateScope,
  storage: Storage | null,
  now: number,
): PendingCreate | null => {
  if (!storage) return null;
  const key = scopeKey(scope);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingCreate;
    const valid =
      typeof parsed?.key === "string" &&
      parsed.key.length > 0 &&
      typeof parsed?.operationId === "string" &&
      typeof parsed?.createdAt === "number" &&
      parsed.userId === scope.userId &&
      parsed.workspaceId === scope.workspaceId &&
      now >= parsed.createdAt &&
      now - parsed.createdAt < PRESCRIPTION_CREATE_RECOVERY_MS;
    if (!valid) {
      remove(storage, key);
      return null;
    }
    return parsed;
  } catch {
    remove(storage, key);
    return null;
  }
};

const writePending = (
  scope: PrescriptionCreateScope,
  storage: Storage | null,
  pending: PendingCreate,
) => {
  if (!storage) return;
  try {
    storage.setItem(scopeKey(scope), JSON.stringify(pending));
  } catch {
    // Ignore quota/privacy-mode failures.
  }
};

export const clearPrescriptionCreateRecovery = (
  scope: PrescriptionCreateScope,
  providedStorage?: Storage | null,
) => {
  remove(storageOrNull(providedStorage), scopeKey(scope));
};

export const clearAllPrescriptionCreateRecovery = (
  providedStorage?: Storage | null,
) => {
  const storage = storageOrNull(providedStorage);
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(RECOVERY_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => remove(storage, key));
  } catch {
    // Ignore storage failures.
  }
};

export class PrescriptionCreateKey {
  private key: string | null = null;
  private currentScopeKey: string | null = null;

  private readonly storage?: Storage | null;
  private readonly now: () => number;

  constructor(
    storage?: Storage | null,
    now: () => number = () => Date.now(),
  ) {
    this.storage = storage;
    this.now = now;
  }

  get(scope?: PrescriptionCreateScope): string {
    if (!scope) {
      if (!this.key) this.key = newPrescriptionIdempotencyKey();
      return this.key;
    }

    const nextScopeKey = scopeKey(scope);
    if (this.currentScopeKey !== nextScopeKey) {
      this.key = null;
      this.currentScopeKey = nextScopeKey;
    }
    if (this.key) return this.key;

    const storage = storageOrNull(this.storage);
    const pending = readPending(scope, storage, this.now());
    if (pending) {
      this.key = pending.key;
      return this.key;
    }

    const createdAt = this.now();
    this.key = newPrescriptionIdempotencyKey();
    writePending(scope, storage, {
      key: this.key,
      operationId: newPrescriptionIdempotencyKey(),
      createdAt,
      userId: scope.userId,
      workspaceId: scope.workspaceId,
    });
    return this.key;
  }

  clear(scope?: PrescriptionCreateScope): void {
    const storage = storageOrNull(this.storage);
    if (scope) {
      clearPrescriptionCreateRecovery(scope, storage);
      if (this.currentScopeKey === scopeKey(scope)) {
        this.key = null;
        this.currentScopeKey = null;
      }
      return;
    }
    if (this.currentScopeKey && storage) remove(storage, this.currentScopeKey);
    this.key = null;
    this.currentScopeKey = null;
  }
}

export const prescriptionCreateConfig = (key: string) => ({
  headers: { "Idempotency-Key": key },
});

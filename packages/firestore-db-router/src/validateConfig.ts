import path from "node:path";
import type {
  FirestoreRouterConfig,
  NormalizedFirestoreRouterConfig,
  NormalizedFirestoreRouterDatabaseConfig,
} from "./types.js";
import { ConfigValidationError } from "./errors.js";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeEmulatorHost(host: unknown): string {
  if (typeof host !== "string" || !host.trim()) {
    throw new ConfigValidationError("Emulator host must be a non-empty string");
  }

  return host.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function normalizeOptionalString(value: unknown, fieldName: string, databaseKey: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new ConfigValidationError(`Database "${databaseKey}" ${fieldName} must be a non-empty string`);
  }

  return value.trim();
}

function normalizeDatabaseTarget(
  key: string,
  target: unknown,
): NormalizedFirestoreRouterDatabaseConfig {
  if (!isPlainObject(target)) {
    throw new ConfigValidationError(`Database "${key}" must be an object`);
  }

  const projectId = normalizeOptionalString(target.projectId, "projectId", key);

  if (!projectId) {
    throw new ConfigValidationError(`Database "${key}" must define a non-empty "projectId"`);
  }

  const databaseId = normalizeOptionalString(target.databaseId, "databaseId", key);

  if (target.useEmulator !== undefined && typeof target.useEmulator !== "boolean") {
    throw new ConfigValidationError(`Database "${key}" useEmulator must be a boolean`);
  }

  if (target.emulator !== undefined && !isPlainObject(target.emulator)) {
    throw new ConfigValidationError(`Database "${key}" emulator must be an object`);
  }

  if (target.serviceAccount && target.serviceAccountPath) {
    throw new ConfigValidationError(
      `Database "${key}" cannot use both "serviceAccount" and "serviceAccountPath"`,
    );
  }

  if (target.serviceAccount !== undefined && target.serviceAccount !== null && !isPlainObject(target.serviceAccount)) {
    throw new ConfigValidationError(`Database "${key}" serviceAccount must be an object`);
  }

  const serviceAccountPath = normalizeOptionalString(target.serviceAccountPath, "serviceAccountPath", key);
  const emulatorConfig = isPlainObject(target.emulator) ? target.emulator : {};
  const useEmulator = Boolean(target.useEmulator || emulatorConfig.host);
  const emulator = useEmulator
    ? {
        host: sanitizeEmulatorHost(
          emulatorConfig.host || process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080",
        ),
      }
    : null;

  return {
    projectId,
    databaseId,
    serviceAccount: target.serviceAccount ?? null,
    serviceAccountPath: serviceAccountPath ? path.resolve(serviceAccountPath) : null,
    useEmulator,
    emulator,
  };
}

function normalizeDatabases(databasesInput: unknown): Record<string, NormalizedFirestoreRouterDatabaseConfig> {
  if (!isPlainObject(databasesInput) || Object.keys(databasesInput).length === 0) {
    throw new ConfigValidationError('"databases" must be a non-empty object');
  }

  const databases: Record<string, NormalizedFirestoreRouterDatabaseConfig> = {};

  for (const [rawKey, target] of Object.entries(databasesInput)) {
    const key = rawKey.trim();

    if (!key) {
      throw new ConfigValidationError("Database keys must be non-empty strings");
    }

    if (databases[key]) {
      throw new ConfigValidationError(`Duplicate database key after trimming: "${key}"`);
    }

    databases[key] = normalizeDatabaseTarget(key, target);
  }

  return databases;
}

function normalizeCollectionMap(
  collectionMapInput: unknown,
  databases: Record<string, NormalizedFirestoreRouterDatabaseConfig>,
): Record<string, string> {
  if (collectionMapInput === undefined || collectionMapInput === null) {
    return {};
  }

  if (!isPlainObject(collectionMapInput)) {
    throw new ConfigValidationError('"collectionMap" must be an object when provided');
  }

  const collectionMap: Record<string, string> = {};

  for (const [rawCollectionName, rawDatabaseKey] of Object.entries(collectionMapInput)) {
    const collectionName = rawCollectionName.trim();

    if (!collectionName) {
      throw new ConfigValidationError("Collection map keys must be non-empty strings");
    }

    if (collectionName.includes("/")) {
      throw new ConfigValidationError(
        `Collection map key "${collectionName}" must be a top-level collection name`,
      );
    }

    if (typeof rawDatabaseKey !== "string" || !rawDatabaseKey.trim()) {
      throw new ConfigValidationError(`Collection "${collectionName}" must map to a database key`);
    }

    const databaseKey = rawDatabaseKey.trim();

    if (!databases[databaseKey]) {
      throw new ConfigValidationError(
        `Collection "${collectionName}" points to unknown database "${databaseKey}"`,
      );
    }

    collectionMap[collectionName] = databaseKey;
  }

  return collectionMap;
}

function normalizeFallback(config: Record<string, unknown>): { docReads: boolean } {
  const fallback = config.fallback;

  if (fallback === undefined || fallback === null) {
    return { docReads: true };
  }

  if (!isPlainObject(fallback)) {
    throw new ConfigValidationError('"fallback" must be an object when provided');
  }

  if (fallback.docReads !== undefined && typeof fallback.docReads !== "boolean") {
    throw new ConfigValidationError('"fallback.docReads" must be a boolean');
  }

  return {
    docReads: fallback.docReads !== false,
  };
}

export function validateConfig(config: FirestoreRouterConfig): NormalizedFirestoreRouterConfig {
  if (!isPlainObject(config)) {
    throw new ConfigValidationError("Router config must be an object");
  }

  if (typeof config.defaultDatabase !== "string" || !config.defaultDatabase.trim()) {
    throw new ConfigValidationError('"defaultDatabase" is required');
  }

  const defaultDatabase = config.defaultDatabase.trim();
  const databases = normalizeDatabases(config.databases);

  if (!databases[defaultDatabase]) {
    throw new ConfigValidationError(
      `Default database "${defaultDatabase}" is not present in "databases"`,
    );
  }

  return {
    defaultDatabase,
    databases,
    collectionMap: normalizeCollectionMap(config.collectionMap, databases),
    fallback: normalizeFallback(config),
  };
}

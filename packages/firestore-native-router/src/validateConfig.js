import path from "node:path";
import { ConfigValidationError } from "./errors.js";

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeEmulatorHost(host) {
  if (typeof host !== "string" || !host.trim()) {
    throw new ConfigValidationError("Emulator host must be a non-empty string");
  }

  return host.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function normalizeDatabaseTarget(key, target) {
  if (!isPlainObject(target)) {
    throw new ConfigValidationError(`Database "${key}" must be an object`);
  }

  if (typeof target.projectId !== "string" || !target.projectId.trim()) {
    throw new ConfigValidationError(`Database "${key}" must define a non-empty "projectId"`);
  }

  if (target.serviceAccount && target.serviceAccountPath) {
    throw new ConfigValidationError(
      `Database "${key}" cannot use both "serviceAccount" and "serviceAccountPath"`,
    );
  }

  if (target.serviceAccount && !isPlainObject(target.serviceAccount)) {
    throw new ConfigValidationError(`Database "${key}" serviceAccount must be an object`);
  }

  if (
    target.serviceAccountPath !== undefined &&
    (typeof target.serviceAccountPath !== "string" || !target.serviceAccountPath.trim())
  ) {
    throw new ConfigValidationError(`Database "${key}" serviceAccountPath must be a non-empty string`);
  }

  const useEmulator = Boolean(target.useEmulator || target.emulator?.host);
  const emulator = useEmulator
    ? {
        host: sanitizeEmulatorHost(
          target.emulator?.host || process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080",
        ),
      }
    : null;

  return {
    projectId: target.projectId.trim(),
    serviceAccount: target.serviceAccount ?? null,
    serviceAccountPath: target.serviceAccountPath
      ? path.resolve(target.serviceAccountPath)
      : null,
    useEmulator,
    emulator,
  };
}

export function validateConfig(config) {
  if (!isPlainObject(config)) {
    throw new ConfigValidationError("Router config must be an object");
  }

  if (typeof config.defaultDatabase !== "string" || !config.defaultDatabase.trim()) {
    throw new ConfigValidationError('"defaultDatabase" is required');
  }

  if (!isPlainObject(config.databases) || Object.keys(config.databases).length === 0) {
    throw new ConfigValidationError('"databases" must be a non-empty object');
  }

  const databases = Object.fromEntries(
    Object.entries(config.databases).map(([key, target]) => [key, normalizeDatabaseTarget(key, target)]),
  );

  if (!databases[config.defaultDatabase]) {
    throw new ConfigValidationError(
      `Default database "${config.defaultDatabase}" is not present in "databases"`,
    );
  }

  const collectionMap = {};

  for (const [collectionName, databaseKey] of Object.entries(config.collectionMap ?? {})) {
    if (typeof collectionName !== "string" || !collectionName.trim()) {
      throw new ConfigValidationError("Collection map keys must be non-empty strings");
    }

    if (typeof databaseKey !== "string" || !databaseKey.trim()) {
      throw new ConfigValidationError(`Collection "${collectionName}" must map to a database key`);
    }

    if (!databases[databaseKey]) {
      throw new ConfigValidationError(
        `Collection "${collectionName}" points to unknown database "${databaseKey}"`,
      );
    }

    collectionMap[collectionName.trim()] = databaseKey.trim();
  }

  const fallback = {
    docReads: config.fallback?.docReads !== false,
  };

  return {
    defaultDatabase: config.defaultDatabase.trim(),
    databases,
    collectionMap,
    fallback,
  };
}


import { PathValidationError } from "./errors.js";

export function splitPath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) {
    throw new PathValidationError("Firestore path must be a non-empty string");
  }

  const normalizedPath = rawPath.trim().replace(/^\/+|\/+$/g, "");
  const segments = normalizedPath.split("/").filter(Boolean);

  if (segments.length === 0) {
    throw new PathValidationError("Firestore path must contain at least one segment");
  }

  return segments;
}

export function resolveDatabaseKey(config, topLevelCollection) {
  if (config.collectionMap[topLevelCollection]) {
    return {
      databaseKey: config.collectionMap[topLevelCollection],
      resolutionStrategy: "collectionMap",
    };
  }

  if (config.databases[topLevelCollection]) {
    return {
      databaseKey: topLevelCollection,
      resolutionStrategy: "sameNameDatabase",
    };
  }

  return {
    databaseKey: config.defaultDatabase,
    resolutionStrategy: "defaultDatabase",
  };
}

export function resolvePath(config, rawPath, expectedKind = null) {
  const segments = splitPath(rawPath);
  const kind = segments.length % 2 === 0 ? "document" : "collection";

  if (expectedKind && kind !== expectedKind) {
    throw new PathValidationError(
      `Expected a ${expectedKind} path but received "${segments.join("/")}" (${kind})`,
    );
  }

  const topLevelCollection = segments[0];
  const resolution = resolveDatabaseKey(config, topLevelCollection);

  return {
    path: segments.join("/"),
    kind,
    topLevelCollection,
    databaseKey: resolution.databaseKey,
    defaultDatabaseKey: config.defaultDatabase,
    resolutionStrategy: resolution.resolutionStrategy,
    docFallbackEnabled:
      Boolean(config.fallback.docReads) && resolution.databaseKey !== config.defaultDatabase,
  };
}


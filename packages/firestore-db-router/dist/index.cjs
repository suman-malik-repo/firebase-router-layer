"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  ConfigValidationError: () => ConfigValidationError,
  DatabaseNotFoundError: () => DatabaseNotFoundError,
  FirestoreRouter: () => FirestoreRouter,
  FirestoreRouterError: () => FirestoreRouterError,
  PathValidationError: () => PathValidationError,
  createFirestoreRouter: () => createFirestoreRouter
});
module.exports = __toCommonJS(index_exports);

// src/appRegistry.ts
var import_node_fs = require("fs");
var import_app = require("firebase-admin/app");
var import_firestore = require("firebase-admin/firestore");

// src/errors.ts
var FirestoreRouterError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "FirestoreRouterError";
  }
};
var ConfigValidationError = class extends FirestoreRouterError {
  constructor(message) {
    super(message);
    this.name = "ConfigValidationError";
  }
};
var PathValidationError = class extends FirestoreRouterError {
  constructor(message) {
    super(message);
    this.name = "PathValidationError";
  }
};
var DatabaseNotFoundError = class extends FirestoreRouterError {
  constructor(message) {
    super(message);
    this.name = "DatabaseNotFoundError";
  }
};

// src/appRegistry.ts
var registrySequence = 0;
function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function loadCredential(databaseKey, target) {
  if (target.serviceAccount) {
    return (0, import_app.cert)(target.serviceAccount);
  }
  if (target.serviceAccountPath) {
    try {
      const raw = JSON.parse((0, import_node_fs.readFileSync)(target.serviceAccountPath, "utf8"));
      return (0, import_app.cert)(raw);
    } catch (error) {
      throw new FirestoreRouterError(
        `Failed to read service account for database "${databaseKey}": ${getErrorMessage(error)}`
      );
    }
  }
  return null;
}
var FirestoreAppRegistry = class {
  apps = /* @__PURE__ */ new Map();
  firestore = /* @__PURE__ */ new Map();
  constructor(databases) {
    for (const [databaseKey, target] of Object.entries(databases)) {
      this.register(databaseKey, target);
    }
  }
  register(databaseKey, target) {
    const options = { projectId: target.projectId };
    const credential = loadCredential(databaseKey, target);
    if (credential) {
      options.credential = credential;
    }
    const databaseLabel = target.databaseId ?? "(default)";
    const appName = `firestore-db-router:${databaseKey}:${target.projectId}:${databaseLabel}:${registrySequence++}`;
    const app = (0, import_app.initializeApp)(options, appName);
    const firestore = target.databaseId ? (0, import_firestore.getFirestore)(app, target.databaseId) : (0, import_firestore.getFirestore)(app);
    if (target.emulator?.host) {
      firestore.settings({ host: target.emulator.host, ssl: false });
    }
    this.apps.set(databaseKey, app);
    this.firestore.set(databaseKey, firestore);
  }
  get(databaseKey) {
    const firestore = this.firestore.get(databaseKey);
    if (!firestore) {
      throw new DatabaseNotFoundError(`Database "${databaseKey}" is not registered`);
    }
    return firestore;
  }
  async close() {
    await Promise.all([...this.apps.values()].map((app) => (0, import_app.deleteApp)(app)));
    this.apps.clear();
    this.firestore.clear();
  }
};

// src/pathResolver.ts
function splitPath(rawPath) {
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
function resolveDatabaseKey(config, topLevelCollection) {
  if (config.collectionMap[topLevelCollection]) {
    return {
      databaseKey: config.collectionMap[topLevelCollection],
      resolutionStrategy: "collectionMap"
    };
  }
  if (config.databases[topLevelCollection]) {
    return {
      databaseKey: topLevelCollection,
      resolutionStrategy: "sameNameDatabase"
    };
  }
  return {
    databaseKey: config.defaultDatabase,
    resolutionStrategy: "defaultDatabase"
  };
}
function resolvePath(config, rawPath, expectedKind = null) {
  const segments = splitPath(rawPath);
  const kind = segments.length % 2 === 0 ? "document" : "collection";
  if (expectedKind && kind !== expectedKind) {
    throw new PathValidationError(
      `Expected a ${expectedKind} path but received "${segments.join("/")}" (${kind})`
    );
  }
  const topLevelCollection = segments[0];
  if (!topLevelCollection) {
    throw new PathValidationError("Firestore path must contain a top-level collection");
  }
  const resolution = resolveDatabaseKey(config, topLevelCollection);
  return {
    path: segments.join("/"),
    kind,
    topLevelCollection,
    databaseKey: resolution.databaseKey,
    defaultDatabaseKey: config.defaultDatabase,
    resolutionStrategy: resolution.resolutionStrategy,
    docFallbackEnabled: config.fallback.docReads && resolution.databaseKey !== config.defaultDatabase
  };
}

// src/proxyBuilders.ts
var RAW_REF = /* @__PURE__ */ Symbol.for("firestore-db-router.raw");
var ROUTER_META = /* @__PURE__ */ Symbol.for("firestore-db-router.meta");
function isPromiseLike(value) {
  return Boolean(value) && typeof value.then === "function";
}
function isObject(value) {
  return Boolean(value) && typeof value === "object";
}
function isDocumentReference(value) {
  return isObject(value) && typeof value.get === "function" && typeof value.set === "function" && typeof value.collection === "function";
}
function isCollectionReference(value) {
  return isObject(value) && typeof value.doc === "function" && typeof value.add === "function" && typeof value.path === "string";
}
function isQuery(value) {
  return isObject(value) && typeof value.get === "function" && typeof value.where === "function" && !isDocumentReference(value) && !isCollectionReference(value);
}
function hasRawRef(value) {
  return isObject(value) && RAW_REF in value;
}
function unwrapFirestoreValue(value) {
  if (Array.isArray(value)) {
    return value.map(unwrapFirestoreValue);
  }
  if (hasRawRef(value)) {
    return value[RAW_REF];
  }
  return value;
}
function createContext(kind, path2, databaseKey, allowDocFallback) {
  return {
    kind,
    path: path2,
    databaseKey,
    allowDocFallback
  };
}
function wrapRef(router, value, context) {
  if (isDocumentReference(value)) {
    return createDocumentProxy(
      router,
      value,
      createContext("document", value.path, context.databaseKey, context.allowDocFallback)
    );
  }
  if (isCollectionReference(value)) {
    return createCollectionProxy(
      router,
      value,
      createContext("collection", value.path, context.databaseKey, context.allowDocFallback)
    );
  }
  if (isQuery(value)) {
    return createQueryProxy(
      router,
      value,
      createContext("query", context.path, context.databaseKey, context.allowDocFallback)
    );
  }
  return value;
}
function wrapList(router, refs, context) {
  return refs.map((ref) => wrapRef(router, ref, context));
}
async function getDocumentWithFallback(router, documentRef, context) {
  const primarySnapshot = await documentRef.get();
  if (primarySnapshot.exists || !context.allowDocFallback) {
    return primarySnapshot;
  }
  const fallbackSnapshot = await router.db(router.config.defaultDatabase).doc(context.path).get();
  return fallbackSnapshot.exists ? fallbackSnapshot : primarySnapshot;
}
function createBaseProxy(router, target, context, specialHandlers = {}) {
  return new Proxy(target, {
    get(currentTarget, property, receiver) {
      if (property === RAW_REF) {
        return currentTarget;
      }
      if (property === ROUTER_META) {
        return context;
      }
      if (Object.prototype.hasOwnProperty.call(specialHandlers, property)) {
        return specialHandlers[property];
      }
      const value = Reflect.get(currentTarget, property, receiver);
      if (typeof value !== "function") {
        return wrapRef(router, value, context);
      }
      return (...args) => {
        const method = value;
        if (property === "isEqual") {
          return method.call(currentTarget, unwrapFirestoreValue(args[0]));
        }
        const result = method.apply(currentTarget, args.map(unwrapFirestoreValue));
        if (property === "listCollections" && isPromiseLike(result)) {
          return result.then((refs) => wrapList(router, refs, context));
        }
        if (isPromiseLike(result)) {
          return result;
        }
        return wrapRef(router, result, context);
      };
    }
  });
}
function createCollectionProxy(router, collectionRef, context) {
  return createBaseProxy(router, collectionRef, context, {
    add: async (data) => {
      const createdRef = await collectionRef.add(data);
      return createDocumentProxy(
        router,
        createdRef,
        createContext("document", createdRef.path, context.databaseKey, context.allowDocFallback)
      );
    },
    doc: (...args) => {
      const nextRef = collectionRef.doc(...args);
      return createDocumentProxy(
        router,
        nextRef,
        createContext("document", nextRef.path, context.databaseKey, context.allowDocFallback)
      );
    }
  });
}
function createQueryProxy(router, queryRef, context) {
  return createBaseProxy(router, queryRef, context);
}
function createDocumentProxy(router, documentRef, context) {
  return createBaseProxy(router, documentRef, context, {
    get: () => getDocumentWithFallback(router, documentRef, context),
    collection: (...args) => {
      const nextRef = documentRef.collection(...args);
      return createCollectionProxy(
        router,
        nextRef,
        createContext("collection", nextRef.path, context.databaseKey, context.allowDocFallback)
      );
    },
    listCollections: async () => {
      const refs = await documentRef.listCollections();
      return wrapList(router, refs, context);
    }
  });
}
function createBatchProxy(writeBatch) {
  const batch = {
    create(documentRef, data) {
      writeBatch.create(unwrapFirestoreValue(documentRef), data);
      return batch;
    },
    set(documentRef, data, options) {
      if (options !== void 0) {
        writeBatch.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        writeBatch.set(unwrapFirestoreValue(documentRef), data);
      }
      return batch;
    },
    update(documentRef, dataOrField, ...rest) {
      writeBatch.update(unwrapFirestoreValue(documentRef), dataOrField, ...rest);
      return batch;
    },
    delete(documentRef, precondition) {
      if (precondition !== void 0) {
        writeBatch.delete(unwrapFirestoreValue(documentRef), precondition);
      } else {
        writeBatch.delete(unwrapFirestoreValue(documentRef));
      }
      return batch;
    },
    commit() {
      return writeBatch.commit();
    },
    raw() {
      return writeBatch;
    }
  };
  return batch;
}
function createTransactionProxy(transaction) {
  const routedTransaction = {
    get(documentRefOrQuery) {
      return transaction.get(unwrapFirestoreValue(documentRefOrQuery));
    },
    create(documentRef, data) {
      transaction.create(unwrapFirestoreValue(documentRef), data);
      return routedTransaction;
    },
    set(documentRef, data, options) {
      if (options !== void 0) {
        transaction.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        transaction.set(unwrapFirestoreValue(documentRef), data);
      }
      return routedTransaction;
    },
    update(documentRef, dataOrField, ...rest) {
      transaction.update(unwrapFirestoreValue(documentRef), dataOrField, ...rest);
      return routedTransaction;
    },
    delete(documentRef, precondition) {
      if (precondition !== void 0) {
        transaction.delete(unwrapFirestoreValue(documentRef), precondition);
      } else {
        transaction.delete(unwrapFirestoreValue(documentRef));
      }
      return routedTransaction;
    }
  };
  return routedTransaction;
}

// src/validateConfig.ts
var import_node_path = __toESM(require("path"), 1);
function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function sanitizeEmulatorHost(host) {
  if (typeof host !== "string" || !host.trim()) {
    throw new ConfigValidationError("Emulator host must be a non-empty string");
  }
  return host.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}
function normalizeOptionalString(value, fieldName, databaseKey) {
  if (value === void 0 || value === null) {
    return null;
  }
  if (typeof value !== "string" || !value.trim()) {
    throw new ConfigValidationError(`Database "${databaseKey}" ${fieldName} must be a non-empty string`);
  }
  return value.trim();
}
function normalizeDatabaseTarget(key, target) {
  if (!isPlainObject(target)) {
    throw new ConfigValidationError(`Database "${key}" must be an object`);
  }
  const projectId = normalizeOptionalString(target.projectId, "projectId", key);
  if (!projectId) {
    throw new ConfigValidationError(`Database "${key}" must define a non-empty "projectId"`);
  }
  const databaseId = normalizeOptionalString(target.databaseId, "databaseId", key);
  if (target.useEmulator !== void 0 && typeof target.useEmulator !== "boolean") {
    throw new ConfigValidationError(`Database "${key}" useEmulator must be a boolean`);
  }
  if (target.emulator !== void 0 && !isPlainObject(target.emulator)) {
    throw new ConfigValidationError(`Database "${key}" emulator must be an object`);
  }
  if (target.serviceAccount && target.serviceAccountPath) {
    throw new ConfigValidationError(
      `Database "${key}" cannot use both "serviceAccount" and "serviceAccountPath"`
    );
  }
  if (target.serviceAccount !== void 0 && target.serviceAccount !== null && !isPlainObject(target.serviceAccount)) {
    throw new ConfigValidationError(`Database "${key}" serviceAccount must be an object`);
  }
  const serviceAccountPath = normalizeOptionalString(target.serviceAccountPath, "serviceAccountPath", key);
  const emulatorConfig = isPlainObject(target.emulator) ? target.emulator : {};
  const useEmulator = Boolean(target.useEmulator || emulatorConfig.host);
  const emulator = useEmulator ? {
    host: sanitizeEmulatorHost(
      emulatorConfig.host || process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
    )
  } : null;
  return {
    projectId,
    databaseId,
    serviceAccount: target.serviceAccount ?? null,
    serviceAccountPath: serviceAccountPath ? import_node_path.default.resolve(serviceAccountPath) : null,
    useEmulator,
    emulator
  };
}
function normalizeDatabases(databasesInput) {
  if (!isPlainObject(databasesInput) || Object.keys(databasesInput).length === 0) {
    throw new ConfigValidationError('"databases" must be a non-empty object');
  }
  const databases = {};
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
function normalizeCollectionMap(collectionMapInput, databases) {
  if (collectionMapInput === void 0 || collectionMapInput === null) {
    return {};
  }
  if (!isPlainObject(collectionMapInput)) {
    throw new ConfigValidationError('"collectionMap" must be an object when provided');
  }
  const collectionMap = {};
  for (const [rawCollectionName, rawDatabaseKey] of Object.entries(collectionMapInput)) {
    const collectionName = rawCollectionName.trim();
    if (!collectionName) {
      throw new ConfigValidationError("Collection map keys must be non-empty strings");
    }
    if (collectionName.includes("/")) {
      throw new ConfigValidationError(
        `Collection map key "${collectionName}" must be a top-level collection name`
      );
    }
    if (typeof rawDatabaseKey !== "string" || !rawDatabaseKey.trim()) {
      throw new ConfigValidationError(`Collection "${collectionName}" must map to a database key`);
    }
    const databaseKey = rawDatabaseKey.trim();
    if (!databases[databaseKey]) {
      throw new ConfigValidationError(
        `Collection "${collectionName}" points to unknown database "${databaseKey}"`
      );
    }
    collectionMap[collectionName] = databaseKey;
  }
  return collectionMap;
}
function normalizeFallback(config) {
  const fallback = config.fallback;
  if (fallback === void 0 || fallback === null) {
    return { docReads: true };
  }
  if (!isPlainObject(fallback)) {
    throw new ConfigValidationError('"fallback" must be an object when provided');
  }
  if (fallback.docReads !== void 0 && typeof fallback.docReads !== "boolean") {
    throw new ConfigValidationError('"fallback.docReads" must be a boolean');
  }
  return {
    docReads: fallback.docReads !== false
  };
}
function validateConfig(config) {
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
      `Default database "${defaultDatabase}" is not present in "databases"`
    );
  }
  return {
    defaultDatabase,
    databases,
    collectionMap: normalizeCollectionMap(config.collectionMap, databases),
    fallback: normalizeFallback(config)
  };
}

// src/index.ts
function createRouteContext(resolution) {
  return {
    kind: resolution.kind,
    path: resolution.path,
    databaseKey: resolution.databaseKey,
    allowDocFallback: resolution.docFallbackEnabled
  };
}
var FirestoreRouter = class {
  config;
  registry;
  constructor(config) {
    this.config = validateConfig(config);
    this.registry = new FirestoreAppRegistry(this.config.databases);
  }
  collection(path2) {
    const resolution = resolvePath(this.config, path2, "collection");
    const collectionRef = this.db(resolution.databaseKey).collection(resolution.path);
    return createCollectionProxy(this, collectionRef, createRouteContext(resolution));
  }
  doc(path2) {
    const resolution = resolvePath(this.config, path2, "document");
    const documentRef = this.db(resolution.databaseKey).doc(resolution.path);
    return createDocumentProxy(this, documentRef, createRouteContext(resolution));
  }
  db(name) {
    if (!this.config.databases[name]) {
      throw new DatabaseNotFoundError(`Unknown database "${name}"`);
    }
    return this.registry.get(name);
  }
  resolve(path2) {
    return resolvePath(this.config, path2);
  }
  batchFor(path2) {
    const resolution = resolvePath(this.config, path2);
    return createBatchProxy(this.db(resolution.databaseKey).batch());
  }
  runTransactionFor(path2, updateFn, transactionOptions) {
    const resolution = resolvePath(this.config, path2);
    return this.db(resolution.databaseKey).runTransaction(
      (transaction) => Promise.resolve(updateFn(createTransactionProxy(transaction))),
      transactionOptions
    );
  }
  close() {
    return this.registry.close();
  }
};
function createFirestoreRouter(config) {
  return new FirestoreRouter(config);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ConfigValidationError,
  DatabaseNotFoundError,
  FirestoreRouter,
  FirestoreRouterError,
  PathValidationError,
  createFirestoreRouter
});
//# sourceMappingURL=index.cjs.map
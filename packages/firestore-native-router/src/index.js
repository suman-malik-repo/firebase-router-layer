import { FirestoreAppRegistry } from "./appRegistry.js";
import { DatabaseNotFoundError } from "./errors.js";
import { resolvePath } from "./pathResolver.js";
import {
  createBatchProxy,
  createCollectionProxy,
  createDocumentProxy,
  createTransactionProxy,
} from "./proxyBuilders.js";
import { validateConfig } from "./validateConfig.js";

export * from "./errors.js";

export class FirestoreRouter {
  constructor(config) {
    this.config = validateConfig(config);
    this.registry = new FirestoreAppRegistry(this.config.databases);
  }

  collection(path) {
    const resolution = resolvePath(this.config, path, "collection");
    const collectionRef = this.db(resolution.databaseKey).collection(resolution.path);

    return createCollectionProxy(this, collectionRef, {
      kind: "collection",
      path: resolution.path,
      databaseKey: resolution.databaseKey,
      allowDocFallback: resolution.docFallbackEnabled,
    });
  }

  doc(path) {
    const resolution = resolvePath(this.config, path, "document");
    const documentRef = this.db(resolution.databaseKey).doc(resolution.path);

    return createDocumentProxy(this, documentRef, {
      kind: "document",
      path: resolution.path,
      databaseKey: resolution.databaseKey,
      allowDocFallback: resolution.docFallbackEnabled,
    });
  }

  db(name) {
    if (!this.config.databases[name]) {
      throw new DatabaseNotFoundError(`Unknown database "${name}"`);
    }

    return this.registry.get(name);
  }

  resolve(path) {
    return resolvePath(this.config, path);
  }

  batchFor(path) {
    const resolution = resolvePath(this.config, path);
    return createBatchProxy(this.db(resolution.databaseKey).batch());
  }

  runTransactionFor(path, updateFn, transactionOptions) {
    const resolution = resolvePath(this.config, path);
    return this.db(resolution.databaseKey).runTransaction(
      (transaction) => updateFn(createTransactionProxy(transaction)),
      transactionOptions,
    );
  }

  close() {
    return this.registry.close();
  }
}

export function createFirestoreRouter(config) {
  return new FirestoreRouter(config);
}

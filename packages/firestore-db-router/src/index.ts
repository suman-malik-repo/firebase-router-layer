import type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  Firestore,
} from "firebase-admin/firestore";
import { FirestoreAppRegistry } from "./appRegistry.js";
import { DatabaseNotFoundError } from "./errors.js";
import { resolvePath } from "./pathResolver.js";
import {
  createBatchProxy,
  createCollectionProxy,
  createDocumentProxy,
  createTransactionProxy,
} from "./proxyBuilders.js";
import type {
  FirestoreRouterConfig,
  FirestoreRouterTransactionOptions,
  NormalizedFirestoreRouterConfig,
  PathResolution,
  RouteContext,
  RoutedTransaction,
  RoutedWriteBatch,
} from "./types.js";
import { validateConfig } from "./validateConfig.js";

export * from "./errors.js";
export type {
  FirestoreRouterConfig,
  FirestoreRouterDatabaseConfig,
  FirestoreRouterEmulatorConfig,
  FirestoreRouterTransactionOptions,
  NormalizedFirestoreRouterConfig,
  NormalizedFirestoreRouterDatabaseConfig,
  PathResolution,
  RoutedCollectionReference,
  RoutedDocumentReference,
  RoutedTransaction,
  RoutedWriteBatch,
} from "./types.js";

function createRouteContext(resolution: PathResolution): RouteContext {
  return {
    kind: resolution.kind,
    path: resolution.path,
    databaseKey: resolution.databaseKey,
    allowDocFallback: resolution.docFallbackEnabled,
  };
}

export class FirestoreRouter {
  readonly config: NormalizedFirestoreRouterConfig;
  private readonly registry: FirestoreAppRegistry;

  constructor(config: FirestoreRouterConfig) {
    this.config = validateConfig(config);
    this.registry = new FirestoreAppRegistry(this.config.databases);
  }

  collection(path: string): CollectionReference<DocumentData> {
    const resolution = resolvePath(this.config, path, "collection");
    const collectionRef = this.db(resolution.databaseKey).collection(resolution.path);

    return createCollectionProxy(this, collectionRef, createRouteContext(resolution));
  }

  doc(path: string): DocumentReference<DocumentData> {
    const resolution = resolvePath(this.config, path, "document");
    const documentRef = this.db(resolution.databaseKey).doc(resolution.path);

    return createDocumentProxy(this, documentRef, createRouteContext(resolution));
  }

  db(name: string): Firestore {
    if (!this.config.databases[name]) {
      throw new DatabaseNotFoundError(`Unknown database "${name}"`);
    }

    return this.registry.get(name);
  }

  resolve(path: string): PathResolution {
    return resolvePath(this.config, path);
  }

  batchFor(path: string): RoutedWriteBatch {
    const resolution = resolvePath(this.config, path);
    return createBatchProxy(this.db(resolution.databaseKey).batch());
  }

  runTransactionFor<T>(
    path: string,
    updateFn: (transaction: RoutedTransaction) => Promise<T> | T,
    transactionOptions?: FirestoreRouterTransactionOptions,
  ): Promise<T> {
    const resolution = resolvePath(this.config, path);
    return this.db(resolution.databaseKey).runTransaction(
      (transaction) => Promise.resolve(updateFn(createTransactionProxy(transaction))),
      transactionOptions,
    );
  }

  close(): Promise<void> {
    return this.registry.close();
  }
}

export function createFirestoreRouter(config: FirestoreRouterConfig): FirestoreRouter {
  return new FirestoreRouter(config);
}

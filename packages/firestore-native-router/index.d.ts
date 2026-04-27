import type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  Firestore,
  Query,
  TransactionOptions,
  WriteBatch,
  WriteResult,
} from "firebase-admin/firestore";

export interface FirestoreRouterDatabaseConfig {
  projectId: string;
  serviceAccount?: Record<string, unknown>;
  serviceAccountPath?: string;
  useEmulator?: boolean;
  emulator?: {
    host?: string;
  };
}

export interface FirestoreRouterConfig {
  defaultDatabase: string;
  collectionMap?: Record<string, string>;
  fallback?: {
    docReads?: boolean;
  };
  databases: Record<string, FirestoreRouterDatabaseConfig>;
}

export interface PathResolution {
  path: string;
  kind: "collection" | "document";
  topLevelCollection: string;
  databaseKey: string;
  defaultDatabaseKey: string;
  resolutionStrategy: "collectionMap" | "sameNameDatabase" | "defaultDatabase";
  docFallbackEnabled: boolean;
}

export interface RoutedWriteBatch {
  create(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
  ): RoutedWriteBatch;
  set(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
    options?: Record<string, unknown>,
  ): RoutedWriteBatch;
  update(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
  ): RoutedWriteBatch;
  delete(documentRef: DocumentReference<DocumentData>): RoutedWriteBatch;
  commit(): Promise<WriteResult[]>;
  raw(): WriteBatch;
}

export interface RoutedTransaction {
  get(
    documentRefOrQuery: DocumentReference<DocumentData> | Query<DocumentData>,
  ): Promise<unknown>;
  create(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
  ): RoutedTransaction;
  set(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
    options?: Record<string, unknown>,
  ): RoutedTransaction;
  update(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
  ): RoutedTransaction;
  delete(documentRef: DocumentReference<DocumentData>): RoutedTransaction;
}

export declare class FirestoreRouter {
  readonly config: FirestoreRouterConfig;

  constructor(config: FirestoreRouterConfig);
  collection(path: string): CollectionReference<DocumentData> | Query<DocumentData>;
  doc(path: string): DocumentReference<DocumentData>;
  db(name: string): Firestore;
  resolve(path: string): PathResolution;
  batchFor(path: string): RoutedWriteBatch;
  runTransactionFor<T>(
    path: string,
    updateFn: (transaction: RoutedTransaction) => Promise<T> | T,
    transactionOptions?: TransactionOptions,
  ): Promise<T>;
  close(): Promise<void>;
}

export declare class FirestoreRouterError extends Error {}
export declare class ConfigValidationError extends FirestoreRouterError {}
export declare class PathValidationError extends FirestoreRouterError {}
export declare class DatabaseNotFoundError extends FirestoreRouterError {}

export declare function createFirestoreRouter(config: FirestoreRouterConfig): FirestoreRouter;


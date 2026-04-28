import type { ServiceAccount } from "firebase-admin/app";
import type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  FieldPath,
  Firestore,
  Precondition,
  Query,
  QuerySnapshot,
  ReadOnlyTransactionOptions,
  ReadWriteTransactionOptions,
  SetOptions,
  UpdateData,
  WriteBatch,
  WriteResult,
} from "firebase-admin/firestore";

export interface FirestoreRouterEmulatorConfig {
  host?: string;
}

export interface FirestoreRouterDatabaseConfig {
  projectId: string;
  databaseId?: string;
  serviceAccount?: ServiceAccount;
  serviceAccountPath?: string;
  useEmulator?: boolean;
  emulator?: FirestoreRouterEmulatorConfig;
}

export interface FirestoreRouterConfig {
  defaultDatabase: string;
  collectionMap?: Record<string, string>;
  fallback?: {
    docReads?: boolean;
  };
  databases: Record<string, FirestoreRouterDatabaseConfig>;
}

export interface NormalizedFirestoreRouterDatabaseConfig {
  projectId: string;
  databaseId: string | null;
  serviceAccount: ServiceAccount | null;
  serviceAccountPath: string | null;
  useEmulator: boolean;
  emulator: {
    host: string;
  } | null;
}

export interface NormalizedFirestoreRouterConfig {
  defaultDatabase: string;
  collectionMap: Record<string, string>;
  fallback: {
    docReads: boolean;
  };
  databases: Record<string, NormalizedFirestoreRouterDatabaseConfig>;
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

export interface RouteContext {
  kind: "collection" | "document" | "query";
  path: string;
  databaseKey: string;
  allowDocFallback: boolean;
}

export interface RoutedWriteBatch {
  create(documentRef: DocumentReference<DocumentData>, data: DocumentData): RoutedWriteBatch;
  set(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
    options?: SetOptions,
  ): RoutedWriteBatch;
  update(
    documentRef: DocumentReference<DocumentData>,
    data: UpdateData<DocumentData>,
    precondition?: Precondition,
  ): RoutedWriteBatch;
  update(
    documentRef: DocumentReference<DocumentData>,
    field: string | FieldPath,
    value: unknown,
    ...moreFieldsOrPrecondition: unknown[]
  ): RoutedWriteBatch;
  delete(documentRef: DocumentReference<DocumentData>, precondition?: Precondition): RoutedWriteBatch;
  commit(): Promise<WriteResult[]>;
  raw(): WriteBatch;
}

export interface RoutedTransaction {
  get<T = DocumentData>(documentRef: DocumentReference<T>): Promise<DocumentSnapshot<T>>;
  get<T = DocumentData>(query: Query<T>): Promise<QuerySnapshot<T>>;
  create(documentRef: DocumentReference<DocumentData>, data: DocumentData): RoutedTransaction;
  set(
    documentRef: DocumentReference<DocumentData>,
    data: DocumentData,
    options?: SetOptions,
  ): RoutedTransaction;
  update(
    documentRef: DocumentReference<DocumentData>,
    data: UpdateData<DocumentData>,
    precondition?: Precondition,
  ): RoutedTransaction;
  update(
    documentRef: DocumentReference<DocumentData>,
    field: string | FieldPath,
    value: unknown,
    ...moreFieldsOrPrecondition: unknown[]
  ): RoutedTransaction;
  delete(documentRef: DocumentReference<DocumentData>, precondition?: Precondition): RoutedTransaction;
}

export interface FirestoreRouterLike {
  readonly config: NormalizedFirestoreRouterConfig;
  db(name: string): Firestore;
}

export type FirestoreRouterTransactionOptions = ReadWriteTransactionOptions | ReadOnlyTransactionOptions;
export type RoutedCollectionReference = CollectionReference<DocumentData>;
export type RoutedDocumentReference = DocumentReference<DocumentData>;

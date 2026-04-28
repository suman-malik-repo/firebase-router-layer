import { DocumentReference, DocumentData, SetOptions, UpdateData, Precondition, FieldPath, WriteResult, WriteBatch, DocumentSnapshot, Query, QuerySnapshot, ReadWriteTransactionOptions, ReadOnlyTransactionOptions, CollectionReference, Firestore } from 'firebase-admin/firestore';
import { ServiceAccount } from 'firebase-admin/app';

interface FirestoreRouterEmulatorConfig {
    host?: string;
}
interface FirestoreRouterDatabaseConfig {
    projectId: string;
    databaseId?: string;
    serviceAccount?: ServiceAccount;
    serviceAccountPath?: string;
    useEmulator?: boolean;
    emulator?: FirestoreRouterEmulatorConfig;
}
interface FirestoreRouterConfig {
    defaultDatabase: string;
    collectionMap?: Record<string, string>;
    fallback?: {
        docReads?: boolean;
    };
    databases: Record<string, FirestoreRouterDatabaseConfig>;
}
interface NormalizedFirestoreRouterDatabaseConfig {
    projectId: string;
    databaseId: string | null;
    serviceAccount: ServiceAccount | null;
    serviceAccountPath: string | null;
    useEmulator: boolean;
    emulator: {
        host: string;
    } | null;
}
interface NormalizedFirestoreRouterConfig {
    defaultDatabase: string;
    collectionMap: Record<string, string>;
    fallback: {
        docReads: boolean;
    };
    databases: Record<string, NormalizedFirestoreRouterDatabaseConfig>;
}
interface PathResolution {
    path: string;
    kind: "collection" | "document";
    topLevelCollection: string;
    databaseKey: string;
    defaultDatabaseKey: string;
    resolutionStrategy: "collectionMap" | "sameNameDatabase" | "defaultDatabase";
    docFallbackEnabled: boolean;
}
interface RoutedWriteBatch {
    create(documentRef: DocumentReference<DocumentData>, data: DocumentData): RoutedWriteBatch;
    set(documentRef: DocumentReference<DocumentData>, data: DocumentData, options?: SetOptions): RoutedWriteBatch;
    update(documentRef: DocumentReference<DocumentData>, data: UpdateData<DocumentData>, precondition?: Precondition): RoutedWriteBatch;
    update(documentRef: DocumentReference<DocumentData>, field: string | FieldPath, value: unknown, ...moreFieldsOrPrecondition: unknown[]): RoutedWriteBatch;
    delete(documentRef: DocumentReference<DocumentData>, precondition?: Precondition): RoutedWriteBatch;
    commit(): Promise<WriteResult[]>;
    raw(): WriteBatch;
}
interface RoutedTransaction {
    get<T = DocumentData>(documentRef: DocumentReference<T>): Promise<DocumentSnapshot<T>>;
    get<T = DocumentData>(query: Query<T>): Promise<QuerySnapshot<T>>;
    create(documentRef: DocumentReference<DocumentData>, data: DocumentData): RoutedTransaction;
    set(documentRef: DocumentReference<DocumentData>, data: DocumentData, options?: SetOptions): RoutedTransaction;
    update(documentRef: DocumentReference<DocumentData>, data: UpdateData<DocumentData>, precondition?: Precondition): RoutedTransaction;
    update(documentRef: DocumentReference<DocumentData>, field: string | FieldPath, value: unknown, ...moreFieldsOrPrecondition: unknown[]): RoutedTransaction;
    delete(documentRef: DocumentReference<DocumentData>, precondition?: Precondition): RoutedTransaction;
}
type FirestoreRouterTransactionOptions = ReadWriteTransactionOptions | ReadOnlyTransactionOptions;
type RoutedCollectionReference = CollectionReference<DocumentData>;
type RoutedDocumentReference = DocumentReference<DocumentData>;

declare class FirestoreRouterError extends Error {
    constructor(message: string);
}
declare class ConfigValidationError extends FirestoreRouterError {
    constructor(message: string);
}
declare class PathValidationError extends FirestoreRouterError {
    constructor(message: string);
}
declare class DatabaseNotFoundError extends FirestoreRouterError {
    constructor(message: string);
}

declare class FirestoreRouter {
    readonly config: NormalizedFirestoreRouterConfig;
    private readonly registry;
    constructor(config: FirestoreRouterConfig);
    collection(path: string): CollectionReference<DocumentData>;
    doc(path: string): DocumentReference<DocumentData>;
    db(name: string): Firestore;
    resolve(path: string): PathResolution;
    batchFor(path: string): RoutedWriteBatch;
    runTransactionFor<T>(path: string, updateFn: (transaction: RoutedTransaction) => Promise<T> | T, transactionOptions?: FirestoreRouterTransactionOptions): Promise<T>;
    close(): Promise<void>;
}
declare function createFirestoreRouter(config: FirestoreRouterConfig): FirestoreRouter;

export { ConfigValidationError, DatabaseNotFoundError, FirestoreRouter, type FirestoreRouterConfig, type FirestoreRouterDatabaseConfig, type FirestoreRouterEmulatorConfig, FirestoreRouterError, type FirestoreRouterTransactionOptions, type NormalizedFirestoreRouterConfig, type NormalizedFirestoreRouterDatabaseConfig, type PathResolution, PathValidationError, type RoutedCollectionReference, type RoutedDocumentReference, type RoutedTransaction, type RoutedWriteBatch, createFirestoreRouter };

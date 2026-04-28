import type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  Query,
  WriteBatch,
  Transaction,
} from "firebase-admin/firestore";
import type {
  FirestoreRouterLike,
  RouteContext,
  RoutedTransaction,
  RoutedWriteBatch,
} from "./types.js";

export const RAW_REF = Symbol.for("firestore-db-router.raw");
export const ROUTER_META = Symbol.for("firestore-db-router.meta");

type AnyFirestoreObject = Record<PropertyKey, any>;
type AnyFunction = (...args: any[]) => any;

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return Boolean(value) && typeof (value as PromiseLike<unknown>).then === "function";
}

function isObject(value: unknown): value is AnyFirestoreObject {
  return Boolean(value) && typeof value === "object";
}

function isDocumentReference(value: unknown): value is DocumentReference<DocumentData> {
  return (
    isObject(value) &&
    typeof value.get === "function" &&
    typeof value.set === "function" &&
    typeof value.collection === "function"
  );
}

function isCollectionReference(value: unknown): value is CollectionReference<DocumentData> {
  return (
    isObject(value) &&
    typeof value.doc === "function" &&
    typeof value.add === "function" &&
    typeof value.path === "string"
  );
}

function isQuery(value: unknown): value is Query<DocumentData> {
  return (
    isObject(value) &&
    typeof value.get === "function" &&
    typeof value.where === "function" &&
    !isDocumentReference(value) &&
    !isCollectionReference(value)
  );
}

function hasRawRef(value: unknown): value is { [RAW_REF]: unknown } {
  return isObject(value) && RAW_REF in value;
}

function unwrapFirestoreValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(unwrapFirestoreValue) as T;
  }

  if (hasRawRef(value)) {
    return value[RAW_REF] as T;
  }

  return value;
}

function createContext(
  kind: RouteContext["kind"],
  path: string,
  databaseKey: string,
  allowDocFallback: boolean,
): RouteContext {
  return {
    kind,
    path,
    databaseKey,
    allowDocFallback,
  };
}

function wrapRef(router: FirestoreRouterLike, value: unknown, context: RouteContext): unknown {
  if (isDocumentReference(value)) {
    return createDocumentProxy(
      router,
      value,
      createContext("document", value.path, context.databaseKey, context.allowDocFallback),
    );
  }

  if (isCollectionReference(value)) {
    return createCollectionProxy(
      router,
      value,
      createContext("collection", value.path, context.databaseKey, context.allowDocFallback),
    );
  }

  if (isQuery(value)) {
    return createQueryProxy(
      router,
      value,
      createContext("query", context.path, context.databaseKey, context.allowDocFallback),
    );
  }

  return value;
}

function wrapList(router: FirestoreRouterLike, refs: unknown[], context: RouteContext): unknown[] {
  return refs.map((ref) => wrapRef(router, ref, context));
}

async function getDocumentWithFallback(
  router: FirestoreRouterLike,
  documentRef: DocumentReference<DocumentData>,
  context: RouteContext,
) {
  const primarySnapshot = await documentRef.get();

  if (primarySnapshot.exists || !context.allowDocFallback) {
    return primarySnapshot;
  }

  const fallbackSnapshot = await router.db(router.config.defaultDatabase).doc(context.path).get();
  return fallbackSnapshot.exists ? fallbackSnapshot : primarySnapshot;
}

function createBaseProxy<T extends object>(
  router: FirestoreRouterLike,
  target: T,
  context: RouteContext,
  specialHandlers: Record<PropertyKey, unknown> = {},
): T {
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

      return (...args: unknown[]) => {
        const method = value as AnyFunction;

        if (property === "isEqual") {
          return method.call(currentTarget, unwrapFirestoreValue(args[0]));
        }

        const result = method.apply(currentTarget, args.map(unwrapFirestoreValue));

        if (property === "listCollections" && isPromiseLike(result)) {
          return result.then((refs) => wrapList(router, refs as unknown[], context));
        }

        if (isPromiseLike(result)) {
          return result;
        }

        return wrapRef(router, result, context);
      };
    },
  });
}

export function createCollectionProxy(
  router: FirestoreRouterLike,
  collectionRef: CollectionReference<DocumentData>,
  context: RouteContext,
): CollectionReference<DocumentData> {
  return createBaseProxy(router, collectionRef, context, {
    add: async (data: DocumentData) => {
      const createdRef = await collectionRef.add(data);
      return createDocumentProxy(
        router,
        createdRef,
        createContext("document", createdRef.path, context.databaseKey, context.allowDocFallback),
      );
    },
    doc: (...args: unknown[]) => {
      const nextRef = (collectionRef.doc as AnyFunction)(...args) as DocumentReference<DocumentData>;
      return createDocumentProxy(
        router,
        nextRef,
        createContext("document", nextRef.path, context.databaseKey, context.allowDocFallback),
      );
    },
  });
}

export function createQueryProxy(
  router: FirestoreRouterLike,
  queryRef: Query<DocumentData>,
  context: RouteContext,
): Query<DocumentData> {
  return createBaseProxy(router, queryRef, context);
}

export function createDocumentProxy(
  router: FirestoreRouterLike,
  documentRef: DocumentReference<DocumentData>,
  context: RouteContext,
): DocumentReference<DocumentData> {
  return createBaseProxy(router, documentRef, context, {
    get: () => getDocumentWithFallback(router, documentRef, context),
    collection: (...args: unknown[]) => {
      const nextRef = (documentRef.collection as AnyFunction)(...args) as CollectionReference<DocumentData>;
      return createCollectionProxy(
        router,
        nextRef,
        createContext("collection", nextRef.path, context.databaseKey, context.allowDocFallback),
      );
    },
    listCollections: async () => {
      const refs = await documentRef.listCollections();
      return wrapList(router, refs, context);
    },
  });
}

export function createBatchProxy(writeBatch: WriteBatch): RoutedWriteBatch {
  const batch: RoutedWriteBatch = {
    create(documentRef, data) {
      writeBatch.create(unwrapFirestoreValue(documentRef), data);
      return batch;
    },
    set(documentRef, data, options) {
      if (options !== undefined) {
        writeBatch.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        writeBatch.set(unwrapFirestoreValue(documentRef), data);
      }

      return batch;
    },
    update(documentRef, dataOrField, ...rest) {
      (writeBatch.update as AnyFunction)(unwrapFirestoreValue(documentRef), dataOrField, ...rest);
      return batch;
    },
    delete(documentRef, precondition) {
      if (precondition !== undefined) {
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
    },
  };

  return batch;
}

export function createTransactionProxy(transaction: Transaction): RoutedTransaction {
  const routedTransaction = {
    get(documentRefOrQuery: DocumentReference<DocumentData> | Query<DocumentData>) {
      return (transaction.get as AnyFunction)(unwrapFirestoreValue(documentRefOrQuery));
    },
    create(documentRef, data) {
      transaction.create(unwrapFirestoreValue(documentRef), data);
      return routedTransaction;
    },
    set(documentRef, data, options) {
      if (options !== undefined) {
        transaction.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        transaction.set(unwrapFirestoreValue(documentRef), data);
      }

      return routedTransaction;
    },
    update(documentRef, dataOrField, ...rest) {
      (transaction.update as AnyFunction)(unwrapFirestoreValue(documentRef), dataOrField, ...rest);
      return routedTransaction;
    },
    delete(documentRef, precondition) {
      if (precondition !== undefined) {
        transaction.delete(unwrapFirestoreValue(documentRef), precondition);
      } else {
        transaction.delete(unwrapFirestoreValue(documentRef));
      }

      return routedTransaction;
    },
  } as RoutedTransaction;

  return routedTransaction;
}

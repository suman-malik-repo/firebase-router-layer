export const RAW_REF = Symbol.for("firestore-native-router.raw");
export const ROUTER_META = Symbol.for("firestore-native-router.meta");

function isPromiseLike(value) {
  return Boolean(value) && typeof value.then === "function";
}

function isDocumentReference(value) {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof value.get === "function" &&
    typeof value.set === "function" &&
    typeof value.collection === "function"
  );
}

function isCollectionReference(value) {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof value.doc === "function" &&
    typeof value.add === "function" &&
    typeof value.path === "string"
  );
}

function isQuery(value) {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof value.get === "function" &&
    typeof value.where === "function" &&
    !isDocumentReference(value) &&
    !isCollectionReference(value)
  );
}

function unwrapFirestoreValue(value) {
  if (Array.isArray(value)) {
    return value.map(unwrapFirestoreValue);
  }

  if (value && typeof value === "object" && value[RAW_REF]) {
    return value[RAW_REF];
  }

  return value;
}

function createContext(kind, path, databaseKey, allowDocFallback) {
  return {
    kind,
    path,
    databaseKey,
    allowDocFallback,
  };
}

function wrapRef(router, value, context) {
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
    get(currentTarget, property) {
      if (property === RAW_REF) {
        return currentTarget;
      }

      if (property === ROUTER_META) {
        return context;
      }

      if (property in specialHandlers) {
        return specialHandlers[property];
      }

      const value = currentTarget[property];

      if (typeof value !== "function") {
        return wrapRef(router, value, context);
      }

      return (...args) => {
        if (property === "isEqual") {
          return value.call(currentTarget, unwrapFirestoreValue(args[0]));
        }

        const result = value.apply(currentTarget, args.map(unwrapFirestoreValue));

        if (property === "listCollections" && isPromiseLike(result)) {
          return result.then((refs) => wrapList(router, refs, context));
        }

        if (isPromiseLike(result)) {
          return result;
        }

        return wrapRef(router, result, context);
      };
    },
  });
}

export function createCollectionProxy(router, collectionRef, context) {
  return createBaseProxy(router, collectionRef, context, {
    add: async (data) => {
      const createdRef = await collectionRef.add(data);
      return createDocumentProxy(
        router,
        createdRef,
        createContext("document", createdRef.path, context.databaseKey, context.allowDocFallback),
      );
    },
    doc: (...args) => {
      const nextRef = collectionRef.doc(...args);
      return createDocumentProxy(
        router,
        nextRef,
        createContext("document", nextRef.path, context.databaseKey, context.allowDocFallback),
      );
    },
  });
}

export function createQueryProxy(router, queryRef, context) {
  return createBaseProxy(router, queryRef, context);
}

export function createDocumentProxy(router, documentRef, context) {
  return createBaseProxy(router, documentRef, context, {
    get: () => getDocumentWithFallback(router, documentRef, context),
    collection: (...args) => {
      const nextRef = documentRef.collection(...args);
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

export function createBatchProxy(writeBatch) {
  const batch = {
    create(documentRef, data) {
      writeBatch.create(unwrapFirestoreValue(documentRef), data);
      return batch;
    },
    set(documentRef, data, options) {
      if (options) {
        writeBatch.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        writeBatch.set(unwrapFirestoreValue(documentRef), data);
      }

      return batch;
    },
    update(documentRef, data) {
      writeBatch.update(unwrapFirestoreValue(documentRef), data);
      return batch;
    },
    delete(documentRef) {
      writeBatch.delete(unwrapFirestoreValue(documentRef));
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

export function createTransactionProxy(transaction) {
  const routedTransaction = {
    get(documentRefOrQuery) {
      return transaction.get(unwrapFirestoreValue(documentRefOrQuery));
    },
    create(documentRef, data) {
      transaction.create(unwrapFirestoreValue(documentRef), data);
      return routedTransaction;
    },
    set(documentRef, data, options) {
      if (options) {
        transaction.set(unwrapFirestoreValue(documentRef), data, options);
      } else {
        transaction.set(unwrapFirestoreValue(documentRef), data);
      }

      return routedTransaction;
    },
    update(documentRef, data) {
      transaction.update(unwrapFirestoreValue(documentRef), data);
      return routedTransaction;
    },
    delete(documentRef) {
      transaction.delete(unwrapFirestoreValue(documentRef));
      return routedTransaction;
    },
  };

  return routedTransaction;
}


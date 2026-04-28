# firestore-db-router

Backend-only Firestore routing for Node.js. Route top-level collections to different Firebase projects or named Firestore databases while keeping normal Firestore-style application code.

```js
const user = await router.collection("users").doc("user-1").get();
```

Your code asks for `users`. The router decides which Firestore database should handle it.

## Install

```bash
npm install firestore-db-router firebase-admin
```

`firebase-admin` is a peer dependency. This package is for backend code only. Do not use it in frontend/browser applications.

## Why Use This

Use `firestore-db-router` when one backend needs to work with multiple Firestore targets:

- split large collections into dedicated Firebase projects
- use named Firestore databases inside a Firebase project
- keep a default database for unmapped collections
- migrate old data gradually with direct document fallback
- keep backend code close to the native Firestore Admin SDK API

Example routing:

| Collection | Database target |
| --- | --- |
| `users` | users database |
| `orders` | orders database |
| `inventory` | inventory database |
| `products` | default database |

## Quick Start

```js
import { createFirestoreRouter } from "firestore-db-router";

const router = createFirestoreRouter({
  defaultDatabase: "default",
  collectionMap: {
    users: "users",
    orders: "orders",
  },
  fallback: {
    docReads: true,
  },
  databases: {
    default: {
      projectId: "my-main-project",
      serviceAccountPath: "./service-accounts/default.json",
    },
    users: {
      projectId: "my-users-project",
      serviceAccountPath: "./service-accounts/users.json",
    },
    orders: {
      projectId: "my-orders-project",
      serviceAccountPath: "./service-accounts/orders.json",
    },
  },
});

const userSnapshot = await router.collection("users").doc("user-1").get();
const productSnapshot = await router.collection("products").doc("product-1").get();

await router.close();
```

In this example:

- `users/user-1` reads from the `users` database target
- `orders/order-1` reads from the `orders` database target
- `products/product-1` is not mapped, so it reads from `default`

## Emulator Example

```js
import { createFirestoreRouter } from "firestore-db-router";

const router = createFirestoreRouter({
  defaultDatabase: "default",
  collectionMap: {
    users: "users",
    orders: "orders",
  },
  databases: {
    default: {
      projectId: "demo-default",
      useEmulator: true,
      emulator: { host: "127.0.0.1:8080" },
    },
    users: {
      projectId: "demo-users",
      useEmulator: true,
      emulator: { host: "127.0.0.1:8080" },
    },
    orders: {
      projectId: "demo-orders",
      useEmulator: true,
      emulator: { host: "127.0.0.1:8080" },
    },
  },
});
```

If `useEmulator` is true and no host is provided, the router uses `FIRESTORE_EMULATOR_HOST` or `127.0.0.1:8080`.

## Named Firestore Databases

You can route to named Firestore databases inside the same Firebase project by setting `databaseId`.

```js
const router = createFirestoreRouter({
  defaultDatabase: "default",
  collectionMap: {
    analyticsEvents: "analytics",
  },
  databases: {
    default: {
      projectId: "my-project",
      serviceAccountPath: "./service-account.json",
    },
    analytics: {
      projectId: "my-project",
      databaseId: "analytics",
      serviceAccountPath: "./service-account.json",
    },
  },
});
```

If `databaseId` is omitted, Firebase Admin uses the default Firestore database.

## Config Reference

```ts
createFirestoreRouter({
  defaultDatabase: "default",
  collectionMap: {
    users: "usersDb",
  },
  fallback: {
    docReads: true,
  },
  databases: {
    default: {
      projectId: "project-id",
      databaseId: "optional-named-database",
      serviceAccount: serviceAccountObject,
      serviceAccountPath: "./service-account.json",
      useEmulator: false,
      emulator: { host: "127.0.0.1:8080" },
    },
  },
});
```

| Field | Required | Meaning |
| --- | --- | --- |
| `defaultDatabase` | yes | Database key used when no route matches |
| `collectionMap` | no | Top-level collection name to database key mapping |
| `fallback.docReads` | no | Enables direct document read fallback, defaults to `true` |
| `databases` | yes | Named Firestore targets |
| `projectId` | yes | Firebase project id for the target |
| `databaseId` | no | Named Firestore database id |
| `serviceAccount` | no | Firebase service account object |
| `serviceAccountPath` | no | Path to service account JSON |
| `useEmulator` | no | Enables emulator connection |
| `emulator.host` | no | Firestore emulator host |

Do not provide both `serviceAccount` and `serviceAccountPath` for the same database target.

## Routing Rules

Routing uses the first path segment, which is the top-level collection.

```text
users/user-1/orders/order-1
```

The top-level collection is `users`, so the entire path stays on the `users` database target.

Database selection priority:

1. `collectionMap` match
2. database key with the same name as the collection
3. `defaultDatabase`

You can inspect routing without making a Firestore request:

```js
const resolution = router.resolve("users/user-1");
```

## Fallback Behavior

Fallback is intentionally limited to direct document reads.

```js
const snapshot = await router.collection("users").doc("legacy-user").get();
```

Flow:

1. Try `users/legacy-user` in the routed `users` database.
2. If it exists, return it.
3. If it is missing and `fallback.docReads` is enabled, try the default database.
4. Return the default database document only if it exists.

Fallback does not merge collection queries:

```js
await router.collection("users").get();
```

That query only reads the routed `users` database. It does not also read the default database.

This avoids broken pagination, ordering, filtering, and aggregation semantics.

## Writes

Writes go to one resolved database only.

```js
await router.collection("orders").doc("order-1").set({
  total: 199,
  status: "created",
});
```

If `orders` routes to the `orders` database target, the default database is not written.

## Batches And Transactions

Use `batchFor(path)` when all writes in the batch belong to the same routed database.

```js
const batch = router.batchFor("inventory");

batch.set(router.doc("inventory/sku-1"), {
  sku: "sku-1",
  quantity: 10,
});

await batch.commit();
```

Use `runTransactionFor(path, fn)` for transactions on one routed database.

```js
await router.runTransactionFor("inventory", async (transaction) => {
  const ref = router.doc("inventory/sku-1");
  const snapshot = await transaction.get(ref);

  transaction.update(ref, {
    quantity: snapshot.data().quantity + 1,
  });
});
```

Firestore transactions cannot span multiple Firestore databases. Pick the path that resolves to the database used by the transaction.

## Migration Guidance

During a gradual split, old documents may still exist in the default database while new writes go to dedicated databases.

Recommended migration flow:

1. Enable `fallback.docReads`.
2. Route the collection to its dedicated database.
3. Copy old documents from the default database to the dedicated database.
4. Verify collection queries against the dedicated database.
5. Optionally delete old default database copies after verification.

Direct document reads can work during migration because fallback can find old documents. Collection queries require migration because query fallback merging is not supported.

## API

```ts
router.collection(path);
router.doc(path);
router.db(name);
router.resolve(path);
router.batchFor(path);
router.runTransactionFor(path, fn, transactionOptions);
router.close();
```

`router.db(name)` returns the raw Firebase Admin `Firestore` instance for advanced cases.

## Error Classes

```js
import {
  FirestoreRouterError,
  ConfigValidationError,
  PathValidationError,
  DatabaseNotFoundError,
} from "firestore-db-router";
```

## Limitations

- Backend only.
- Direct document read fallback only.
- No query merging across databases.
- Writes target one database only.
- Routing is based on the top-level collection.
- Cross-database transactions are not supported by Firestore and are not attempted.

## TypeScript

This package is written in TypeScript and ships generated declaration files.

```ts
import type { FirestoreRouterConfig, PathResolution } from "firestore-db-router";
```

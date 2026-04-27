# firestore-native-router

`firestore-native-router` is a backend-only Firestore routing layer for Node.js. It lets you keep a default Firestore database while gradually splitting busy collections into dedicated databases, without changing the way your application code reads and writes documents.

## Install

```bash
npm install firestore-native-router
```

## Why It Exists

- keep an existing default database as the fallback source of truth
- route specific collections like `users` or `orders` to dedicated databases
- preserve familiar Firestore-shaped calls such as `db.collection("users").doc("123").get()`
- support gradual migration with direct document read fallback

## Usage

```js
import { createFirestoreRouter } from "firestore-native-router";

const db = createFirestoreRouter({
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

const snapshot = await db.collection("users").doc("legacy-user").get();
```

## Config

Each entry in `databases` supports:

- `projectId`: required
- `serviceAccount`: service account object
- `serviceAccountPath`: absolute or relative path to a service account JSON file
- `useEmulator`: optional boolean
- `emulator.host`: optional emulator host like `127.0.0.1:8080`

If neither `serviceAccount` nor `serviceAccountPath` is provided, the package initializes the Admin app with the `projectId` only. That works well for local emulator usage and can also use ambient Google credentials if your environment already has them.

## Router Helpers

- `router.collection(path)`
- `router.doc(path)`
- `router.db(name)`
- `router.resolve(path)`
- `router.batchFor(path)`
- `router.runTransactionFor(path, fn)`
- `router.close()`

## Important Limitation

In v1, fallback is intentionally limited to direct document reads. Query merging across the dedicated and default databases is not attempted because it breaks Firestore pagination, ordering, and aggregation semantics. Use the included migration script pattern before relying on full collection queries from a split database.


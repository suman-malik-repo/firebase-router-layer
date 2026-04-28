# DB Router Layer

This repository contains the publishable `firestore-db-router` npm package plus a small Express demo API that consumes it from a local `file:` dependency.

`firestore-db-router` is a backend-only Firestore routing layer for Node.js. It lets application code keep using Firestore-style calls while routing top-level collections to different Firebase projects or named Firestore databases.

## Projects

- `packages/firestore-db-router`: final publishable npm package
- `packages/firestore-native-router`: legacy/reference package kept for comparison
- `examples/ecommerce-api`: small Express API for testing routed CRUD
- `IMPLEMENTATION_PLAN.md`: written implementation plan for the full project

## Package Usage

```bash
npm install firestore-db-router firebase-admin
```

```js
import { createFirestoreRouter } from "firestore-db-router";

const router = createFirestoreRouter({
  defaultDatabase: "default",
  collectionMap: {
    users: "users",
    orders: "orders",
  },
  databases: {
    default: { projectId: "my-main-project" },
    users: { projectId: "my-users-project" },
    orders: { projectId: "my-orders-project" },
  },
});

const user = await router.collection("users").doc("user-1").get();
```

See `packages/firestore-db-router/README.md` for the full public npm documentation.

## Quick Start

```bash
npm install
npm run build
npm run test:unit
npm run test:emulator
```

To start the demo API against the Firestore emulator with seeded data:

```bash
npm install
npm run dev:example:emulator
```

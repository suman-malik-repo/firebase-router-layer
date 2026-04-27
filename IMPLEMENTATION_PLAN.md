# Firestore Router Project Plan

## Summary

- Build the repo as a small monorepo with three deliverables: this root plan file, a publishable npm package at `packages/firestore-native-router`, and a demo consumer app at `examples/ecommerce-api`.
- Use JavaScript ESM with npm, Firebase Admin SDK, Express, and an emulator-first workflow so the package can be tested locally before any real Firebase credentials are used.
- Expose a Firestore-like compatibility proxy so usage feels native: `db.collection("users").doc("123").get()`.

## Key Changes

- `createFirestoreRouter(config)` is the package entry point.
- `config.databases` contains keyed database targets with `projectId` plus either `serviceAccount`, `serviceAccountPath`, or emulator-oriented local config.
- `config.defaultDatabase` is required.
- `config.collectionMap` is optional. Routing precedence is explicit map, then same-name database key, then default database.
- `config.fallback.docReads` defaults to `true` in v1.
- `router.collection(path)` and `router.doc(path)` return Firestore-shaped proxy objects.
- Top-level routing uses the first path segment. Nested subcollections stay on the parent document database.
- Writes target one resolved database only.
- `doc(...).get()` checks the dedicated database first and falls back to the default database if the document is missing.
- `router.batchFor(path)`, `router.runTransactionFor(path, fn)`, `router.db(name)`, `router.resolve(path)`, and `router.close()` are included as explicit helpers.
- The package is split into config validation, app registry, path resolution, proxy builders, and error modules.
- The demo app uses a local `file:` dependency, routes `users`, `orders`, and `inventory` to dedicated databases, and leaves `products` on the default database.
- Seed scripts and a migration script are included.

## Testing

- Resolver tests cover mapped collections, unmapped collections, nested subcollections, and invalid config handling.
- Emulator integration tests cover direct read fallback, dedicated writes, routed transactions, batch writes, and default-only collections.
- Demo smoke tests cover user, order, inventory, and product CRUD plus a legacy default-only user read.
- Migration tests cover dry-run reporting, copy mode, and post-migration query completeness on the dedicated database.

## Assumptions And Defaults

- v1 fallback is intentionally limited to direct document reads. Full query merging across dedicated and default databases is out of scope.
- The package is backend-only. Frontend apps should call backend APIs instead of using Admin SDK credentials directly.
- The working package name is `firestore-native-router`.

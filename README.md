# DB Router Layer

This repository contains a backend-only Firestore routing package plus a small Express demo API that consumes it from a local `file:` dependency.

## Projects

- `packages/firestore-native-router`: publishable npm package
- `examples/ecommerce-api`: small Express API for testing routed CRUD
- `IMPLEMENTATION_PLAN.md`: written implementation plan for the full project

## Quick Start

```bash
npm install
npm run test:unit
npm run test:emulator
```

To start the demo API against the Firestore emulator with seeded data:

```bash
npm install
npm run dev:example:emulator
```

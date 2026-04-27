import test from "node:test";
import assert from "node:assert/strict";
import { ConfigValidationError, createFirestoreRouter } from "../src/index.js";

function createRouter() {
  return createFirestoreRouter({
    defaultDatabase: "default",
    collectionMap: {
      users: "users-db",
    },
    databases: {
      default: { projectId: "resolver-default", useEmulator: true },
      "users-db": { projectId: "resolver-users", useEmulator: true },
      orders: { projectId: "resolver-orders", useEmulator: true },
    },
  });
}

test("mapped collection resolves to dedicated database", async () => {
  const router = createRouter();

  try {
    const resolution = router.resolve("users");
    assert.equal(resolution.databaseKey, "users-db");
    assert.equal(resolution.resolutionStrategy, "collectionMap");
    assert.equal(resolution.docFallbackEnabled, true);
  } finally {
    await router.close();
  }
});

test("unmapped collection resolves to default database", async () => {
  const router = createRouter();

  try {
    const resolution = router.resolve("products/product-1");
    assert.equal(resolution.databaseKey, "default");
    assert.equal(resolution.resolutionStrategy, "defaultDatabase");
    assert.equal(resolution.docFallbackEnabled, false);
  } finally {
    await router.close();
  }
});

test("same-name database is used when collection map is missing", async () => {
  const router = createRouter();

  try {
    const resolution = router.resolve("orders/order-1");
    assert.equal(resolution.databaseKey, "orders");
    assert.equal(resolution.resolutionStrategy, "sameNameDatabase");
  } finally {
    await router.close();
  }
});

test("nested subcollections stay on the parent collection database", async () => {
  const router = createRouter();

  try {
    const resolution = router.resolve("users/user-1/orders/order-1");
    assert.equal(resolution.databaseKey, "users-db");
    assert.equal(resolution.topLevelCollection, "users");
  } finally {
    await router.close();
  }
});

test("invalid config fails fast", () => {
  assert.throws(
    () =>
      createFirestoreRouter({
        defaultDatabase: "default",
        databases: {
          default: { projectId: "ok" },
        },
        collectionMap: {
          users: "missing-db",
        },
      }),
    ConfigValidationError,
  );
});


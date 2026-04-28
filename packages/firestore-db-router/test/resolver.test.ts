import test from "node:test";
import assert from "node:assert/strict";
import {
  ConfigValidationError,
  PathValidationError,
  createFirestoreRouter,
} from "../src/index.js";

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
      analytics: {
        projectId: "resolver-default",
        databaseId: "analytics",
        useEmulator: true,
      },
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

test("databaseId is normalized and exposed in config", async () => {
  const router = createRouter();

  try {
    assert.equal(router.config.databases.analytics.databaseId, "analytics");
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

test("invalid databaseId fails fast", () => {
  assert.throws(
    () =>
      createFirestoreRouter({
        defaultDatabase: "default",
        databases: {
          default: { projectId: "ok", databaseId: " " },
        },
      }),
    ConfigValidationError,
  );
});

test("collection and document helpers validate expected path kind", async () => {
  const router = createRouter();

  try {
    assert.throws(() => router.collection("users/user-1"), PathValidationError);
    assert.throws(() => router.doc("users"), PathValidationError);
    assert.throws(() => router.resolve("   "), PathValidationError);
  } finally {
    await router.close();
  }
});

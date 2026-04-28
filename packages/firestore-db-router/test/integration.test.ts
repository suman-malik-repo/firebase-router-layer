import test from "node:test";
import assert from "node:assert/strict";
import { createFirestoreRouter } from "../src/index.js";
import { createDemoRouterConfig } from "../../../shared/demoConfig.js";
import { clearDemoProjects } from "../../../shared/emulator.js";

function createRouter() {
  return createFirestoreRouter(createDemoRouterConfig());
}

test.beforeEach(async () => {
  await clearDemoProjects();
});

test("direct document reads fall back from dedicated db to default db", async () => {
  const router = createRouter();

  try {
    await router.db("default").doc("users/legacy-user").set({
      name: "Legacy User",
      source: "default-db",
    });

    const snapshot = await router.collection("users").doc("legacy-user").get();

    assert.equal(snapshot.exists, true);
    assert.deepEqual(snapshot.data(), {
      name: "Legacy User",
      source: "default-db",
    });
    assert.equal(snapshot.ref.firestore.projectId, "demo-default");
  } finally {
    await router.close();
  }
});

test("writes for mapped collections only hit the dedicated database", async () => {
  const router = createRouter();

  try {
    await router.collection("orders").doc("order-1").set({
      total: 199,
      status: "created",
    });

    const dedicatedDoc = await router.db("orders").doc("orders/order-1").get();
    const defaultDoc = await router.db("default").doc("orders/order-1").get();

    assert.equal(dedicatedDoc.exists, true);
    assert.equal(defaultDoc.exists, false);
    assert.equal(dedicatedDoc.data()?.total, 199);
  } finally {
    await router.close();
  }
});

test("batchFor and runTransactionFor operate on the resolved database", async () => {
  const router = createRouter();

  try {
    const batch = router.batchFor("inventory");
    batch.set(router.doc("inventory/sku-1"), {
      sku: "sku-1",
      quantity: 5,
    });
    await batch.commit();

    await router.runTransactionFor("inventory", async (transaction) => {
      const inventoryRef = router.doc("inventory/sku-1");
      const snapshot = await transaction.get(inventoryRef);
      transaction.update(inventoryRef, {
        quantity: snapshot.data()?.quantity + 2,
      });
    });

    const dedicatedDoc = await router.db("inventory").doc("inventory/sku-1").get();
    const defaultDoc = await router.db("default").doc("inventory/sku-1").get();

    assert.equal(dedicatedDoc.exists, true);
    assert.equal(defaultDoc.exists, false);
    assert.equal(dedicatedDoc.data()?.quantity, 7);
  } finally {
    await router.close();
  }
});

test("default-only collections keep normal CRUD behavior", async () => {
  const router = createRouter();

  try {
    await router.collection("products").doc("product-1").set({
      name: "Router Tee",
      price: 29,
    });

    const productsSnapshot = await router.collection("products").where("price", ">=", 1).get();

    assert.equal(productsSnapshot.size, 1);
    assert.equal(productsSnapshot.docs[0]?.data().name, "Router Tee");
    assert.equal(productsSnapshot.docs[0]?.ref.firestore.projectId, "demo-default");
  } finally {
    await router.close();
  }
});

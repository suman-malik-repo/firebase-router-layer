import test from "node:test";
import assert from "node:assert/strict";
import { createDemoRouter } from "../src/config/router.js";
import { migrateCollection } from "../scripts/migrate-collection.js";
import { seedDemoData } from "../scripts/seed.js";
import { clearDemoProjects } from "../../../shared/emulator.js";

test.beforeEach(async () => {
  await clearDemoProjects();
});

test("dry-run migration reports source and target counts without writes", async () => {
  const router = createDemoRouter();

  try {
    await seedDemoData({ clearFirst: false, router });

    const report = await migrateCollection({
      router,
      collection: "users",
      mode: "dry-run",
    });

    assert.equal(report.mode, "dry-run");
    assert.equal(report.sourceCount, 1);
    assert.equal(report.targetCount, 1);
    assert.equal(report.copiedCount, 0);

    const dedicatedUsers = await router.db("users").collection("users").get();
    assert.equal(dedicatedUsers.size, 1);
  } finally {
    await router.close();
  }
});

test("copy migration clones legacy documents into the dedicated database", async () => {
  const router = createDemoRouter();

  try {
    await seedDemoData({ clearFirst: false, router });

    const report = await migrateCollection({
      router,
      collection: "users",
      mode: "copy",
    });

    const dedicatedSnapshot = await router.db("users").collection("users").get();
    const migratedDoc = await router.db("users").doc("users/legacy-user").get();

    assert.equal(report.mode, "copy");
    assert.equal(report.copiedCount, 1);
    assert.equal(dedicatedSnapshot.size, 2);
    assert.equal(migratedDoc.exists, true);
    assert.equal(migratedDoc.data().source, "default-db");
  } finally {
    await router.close();
  }
});

test("after migration, dedicated database queries can see the full collection", async () => {
  const router = createDemoRouter();

  try {
    await seedDemoData({ clearFirst: false, router });
    await migrateCollection({
      router,
      collection: "users",
      mode: "copy",
    });

    const usersSnapshot = await router.collection("users").get();

    assert.equal(usersSnapshot.size, 2);
    assert.deepEqual(
      usersSnapshot.docs.map((doc) => doc.id).sort(),
      ["legacy-user", "user-1"],
    );
  } finally {
    await router.close();
  }
});


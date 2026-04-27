import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createDemoRouter } from "../src/config/router.js";
import { seedDemoData } from "../scripts/seed.js";
import { clearDemoProjects } from "../../../shared/emulator.js";

test.beforeEach(async () => {
  await clearDemoProjects();
});

test("create and read a user through the API", async () => {
  const router = createDemoRouter();
  const app = createApp({ router });

  try {
    const createResponse = await request(app).post("/users").send({
      id: "user-42",
      name: "API User",
    });

    assert.equal(createResponse.status, 201);
    assert.equal(createResponse.body.id, "user-42");

    const readResponse = await request(app).get("/users/user-42");

    assert.equal(readResponse.status, 200);
    assert.equal(readResponse.body.name, "API User");
  } finally {
    await router.close();
  }
});

test("create and list orders through the API", async () => {
  const router = createDemoRouter();
  const app = createApp({ router });

  try {
    await request(app).post("/orders").send({
      id: "order-99",
      userId: "user-42",
      total: 88,
    });

    const listResponse = await request(app).get("/orders");

    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.body.length, 1);
    assert.equal(listResponse.body[0].id, "order-99");
  } finally {
    await router.close();
  }
});

test("create and update inventory through the API", async () => {
  const router = createDemoRouter();
  const app = createApp({ router });

  try {
    const updateResponse = await request(app).put("/inventory/sku-500").send({
      quantity: 27,
    });

    assert.equal(updateResponse.status, 200);
    assert.equal(updateResponse.body.quantity, 27);

    const readResponse = await request(app).get("/inventory/sku-500");

    assert.equal(readResponse.status, 200);
    assert.equal(readResponse.body.sku, "sku-500");
  } finally {
    await router.close();
  }
});

test("create and list products through the API", async () => {
  const router = createDemoRouter();
  const app = createApp({ router });

  try {
    await request(app).post("/products").send({
      id: "product-7",
      name: "Fallback Product",
      price: 17,
    });

    const listResponse = await request(app).get("/products");

    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.body.length, 1);
    assert.equal(listResponse.body[0].name, "Fallback Product");
  } finally {
    await router.close();
  }
});

test("legacy default-db users can still be fetched through the routed API", async () => {
  const router = createDemoRouter();
  const app = createApp({ router });

  try {
    await seedDemoData({ clearFirst: false, router });

    const response = await request(app).get("/users/legacy-user");

    assert.equal(response.status, 200);
    assert.equal(response.body.source, "default-db");
  } finally {
    await router.close();
  }
});


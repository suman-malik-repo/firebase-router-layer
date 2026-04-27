import { pathToFileURL } from "node:url";
import { createDemoRouter } from "../src/config/router.js";
import { clearDemoProjects } from "../../../shared/emulator.js";

export async function seedDemoData({ clearFirst = true, router = createDemoRouter() } = {}) {
  const ownsRouter = !arguments[0]?.router;

  try {
    if (clearFirst) {
      await clearDemoProjects(router.config);
    }

    await router.db("default").doc("users/legacy-user").set({
      name: "Legacy User",
      role: "legacy",
      source: "default-db",
    });

    await router.collection("users").doc("user-1").set({
      name: "Demo User",
      role: "customer",
    });

    await router.collection("orders").doc("order-1").set({
      userId: "user-1",
      total: 199,
      status: "created",
    });

    await router.collection("inventory").doc("sku-1").set({
      sku: "sku-1",
      quantity: 12,
    });

    await router.collection("products").doc("prod-1").set({
      name: "Router Hoodie",
      price: 59,
    });

    return {
      seeded: true,
      collections: ["users", "orders", "inventory", "products"],
    };
  } finally {
    if (ownsRouter) {
      await router.close();
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await seedDemoData();
  console.log(JSON.stringify(result, null, 2));
}


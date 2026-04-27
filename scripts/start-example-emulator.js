import { createDemoRouter } from "../examples/ecommerce-api/src/config/router.js";
import { createApp } from "../examples/ecommerce-api/src/app.js";
import { seedDemoData } from "../examples/ecommerce-api/scripts/seed.js";

const port = Number(process.env.PORT || 3000);
const router = createDemoRouter();

await seedDemoData({ router, clearFirst: true });

const app = createApp({ router });
const server = app.listen(port, () => {
  console.log(`Ecommerce API listening on http://localhost:${port}`);
});

async function shutdown(exitCode = 0) {
  server.close(async () => {
    await router.close();
    process.exit(exitCode);
  });
}

process.on("SIGINT", () => {
  void shutdown(0);
});

process.on("SIGTERM", () => {
  void shutdown(0);
});


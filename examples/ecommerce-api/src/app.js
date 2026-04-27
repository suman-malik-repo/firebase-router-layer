import express from "express";
import { createDemoRouter } from "./config/router.js";
import { createInventoryRouter } from "./routes/inventory.js";
import { createOrdersRouter } from "./routes/orders.js";
import { createProductsRouter } from "./routes/products.js";
import { createUsersRouter } from "./routes/users.js";

export function createApp({ router = createDemoRouter() } = {}) {
  const app = express();

  app.use(express.json());
  app.locals.router = router;

  app.get("/health", (_request, response) => {
    response.json({ ok: true });
  });

  app.use("/users", createUsersRouter(router));
  app.use("/orders", createOrdersRouter(router));
  app.use("/inventory", createInventoryRouter(router));
  app.use("/products", createProductsRouter(router));

  app.use((error, _request, response, _next) => {
    response.status(500).json({
      error: error.message,
    });
  });

  return app;
}


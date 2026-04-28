import { createFirestoreRouter } from "firestore-db-router";
import { createDemoRouterConfig } from "../../../../shared/demoConfig.js";

export function createDemoRouter(overrides = {}) {
  return createFirestoreRouter(createDemoRouterConfig(overrides));
}

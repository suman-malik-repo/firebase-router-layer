import { createFirestoreRouter } from "firestore-native-router";
import { createDemoRouterConfig } from "../../../../shared/demoConfig.js";

export function createDemoRouter(overrides = {}) {
  return createFirestoreRouter(createDemoRouterConfig(overrides));
}


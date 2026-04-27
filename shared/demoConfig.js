const DEFAULT_EMULATOR_HOST =
  process.env.FIRESTORE_ROUTER_EMULATOR_HOST ||
  process.env.FIRESTORE_EMULATOR_HOST ||
  "127.0.0.1:8080";

export const DEMO_PROJECT_IDS = Object.freeze({
  default: "demo-default",
  users: "demo-users",
  orders: "demo-orders",
  inventory: "demo-inventory",
});

const BASE_COLLECTION_MAP = Object.freeze({
  users: "users",
  orders: "orders",
  inventory: "inventory",
});

const BASE_DATABASES = Object.freeze({
  default: {
    projectId: DEMO_PROJECT_IDS.default,
    useEmulator: true,
    emulator: { host: DEFAULT_EMULATOR_HOST },
  },
  users: {
    projectId: DEMO_PROJECT_IDS.users,
    useEmulator: true,
    emulator: { host: DEFAULT_EMULATOR_HOST },
  },
  orders: {
    projectId: DEMO_PROJECT_IDS.orders,
    useEmulator: true,
    emulator: { host: DEFAULT_EMULATOR_HOST },
  },
  inventory: {
    projectId: DEMO_PROJECT_IDS.inventory,
    useEmulator: true,
    emulator: { host: DEFAULT_EMULATOR_HOST },
  },
});

function mergeDatabaseConfig(baseDatabase, overrideDatabase = {}) {
  return {
    ...baseDatabase,
    ...overrideDatabase,
    emulator: {
      ...(baseDatabase.emulator ?? {}),
      ...(overrideDatabase.emulator ?? {}),
    },
  };
}

export function createDemoRouterConfig(overrides = {}) {
  const databases = {};

  for (const [key, database] of Object.entries(BASE_DATABASES)) {
    databases[key] = mergeDatabaseConfig(database, overrides.databases?.[key]);
  }

  for (const [key, database] of Object.entries(overrides.databases ?? {})) {
    if (!databases[key]) {
      databases[key] = mergeDatabaseConfig({}, database);
    }
  }

  return {
    defaultDatabase: overrides.defaultDatabase ?? "default",
    collectionMap: {
      ...BASE_COLLECTION_MAP,
      ...(overrides.collectionMap ?? {}),
    },
    fallback: {
      docReads: true,
      ...(overrides.fallback ?? {}),
    },
    databases,
  };
}

export function getDemoProjectIds(config = createDemoRouterConfig()) {
  return [...new Set(Object.values(config.databases).map((database) => database.projectId))];
}

export { DEFAULT_EMULATOR_HOST };


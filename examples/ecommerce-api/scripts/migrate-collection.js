import { pathToFileURL } from "node:url";
import { createDemoRouter } from "../src/config/router.js";

function chunk(items, size) {
  const chunks = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export async function inspectCollectionMigration({ router, collection }) {
  const resolution = router.resolve(collection);

  if (resolution.databaseKey === router.config.defaultDatabase) {
    throw new Error(
      `Collection "${collection}" does not resolve to a dedicated database and cannot be migrated`,
    );
  }

  const sourceSnapshot = await router.db(router.config.defaultDatabase).collection(collection).get();
  const targetSnapshot = await router.db(resolution.databaseKey).collection(collection).get();

  return {
    collection,
    defaultDatabase: router.config.defaultDatabase,
    targetDatabase: resolution.databaseKey,
    sourceCount: sourceSnapshot.size,
    targetCount: targetSnapshot.size,
  };
}

export async function migrateCollection({
  router,
  collection,
  mode = "copy",
  batchSize = 200,
} = {}) {
  if (!["dry-run", "copy", "move"].includes(mode)) {
    throw new Error(`Unsupported migration mode "${mode}"`);
  }

  const inspection = await inspectCollectionMigration({ router, collection });

  if (mode === "dry-run") {
    return {
      ...inspection,
      mode,
      copiedCount: 0,
      deletedCount: 0,
    };
  }

  const sourceDb = router.db(inspection.defaultDatabase);
  const targetDb = router.db(inspection.targetDatabase);
  const sourceSnapshot = await sourceDb.collection(collection).get();
  let copiedCount = 0;

  for (const docs of chunk(sourceSnapshot.docs, batchSize)) {
    const batch = targetDb.batch();

    for (const doc of docs) {
      batch.set(targetDb.collection(collection).doc(doc.id), doc.data(), { merge: true });
      copiedCount += 1;
    }

    await batch.commit();
  }

  let deletedCount = 0;

  if (mode === "move") {
    for (const docs of chunk(sourceSnapshot.docs, batchSize)) {
      const batch = sourceDb.batch();

      for (const doc of docs) {
        batch.delete(doc.ref);
        deletedCount += 1;
      }

      await batch.commit();
    }
  }

  const targetSnapshot = await targetDb.collection(collection).get();

  return {
    ...inspection,
    mode,
    copiedCount,
    deletedCount,
    finalTargetCount: targetSnapshot.size,
  };
}

function parseCliArgs(argv) {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];

    if (current === "--collection") {
      args.collection = argv[index + 1];
      index += 1;
      continue;
    }

    if (current === "--mode") {
      args.mode = argv[index + 1];
      index += 1;
    }
  }

  return args;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { collection = "users", mode = "dry-run" } = parseCliArgs(process.argv.slice(2));
  const router = createDemoRouter();

  try {
    const result = await migrateCollection({ router, collection, mode });
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await router.close();
  }
}


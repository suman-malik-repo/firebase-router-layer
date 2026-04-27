import { readFileSync } from "node:fs";
import { cert, deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { DatabaseNotFoundError, FirestoreRouterError } from "./errors.js";

let registrySequence = 0;

function loadCredential(databaseKey, target) {
  if (target.serviceAccount) {
    return cert(target.serviceAccount);
  }

  if (target.serviceAccountPath) {
    try {
      const raw = JSON.parse(readFileSync(target.serviceAccountPath, "utf8"));
      return cert(raw);
    } catch (error) {
      throw new FirestoreRouterError(
        `Failed to read service account for database "${databaseKey}": ${error.message}`,
      );
    }
  }

  return null;
}

export class FirestoreAppRegistry {
  constructor(databases) {
    this.apps = new Map();
    this.firestore = new Map();

    for (const [databaseKey, target] of Object.entries(databases)) {
      this.#register(databaseKey, target);
    }
  }

  #register(databaseKey, target) {
    const options = { projectId: target.projectId };
    const credential = loadCredential(databaseKey, target);

    if (credential) {
      options.credential = credential;
    }

    const appName = `firestore-native-router:${databaseKey}:${target.projectId}:${registrySequence++}`;
    const app = initializeApp(options, appName);
    const firestore = getFirestore(app);

    if (target.emulator?.host) {
      firestore.settings({ host: target.emulator.host, ssl: false });
    }

    this.apps.set(databaseKey, app);
    this.firestore.set(databaseKey, firestore);
  }

  get(databaseKey) {
    if (!this.firestore.has(databaseKey)) {
      throw new DatabaseNotFoundError(`Database "${databaseKey}" is not registered`);
    }

    return this.firestore.get(databaseKey);
  }

  async close() {
    await Promise.all([...this.apps.values()].map((app) => deleteApp(app)));
    this.apps.clear();
    this.firestore.clear();
  }
}


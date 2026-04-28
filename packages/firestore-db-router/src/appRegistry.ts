import { readFileSync } from "node:fs";
import type { App, AppOptions, Credential, ServiceAccount } from "firebase-admin/app";
import { cert, deleteApp, initializeApp } from "firebase-admin/app";
import type { Firestore } from "firebase-admin/firestore";
import { getFirestore } from "firebase-admin/firestore";
import type { NormalizedFirestoreRouterDatabaseConfig } from "./types.js";
import { DatabaseNotFoundError, FirestoreRouterError } from "./errors.js";

let registrySequence = 0;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function loadCredential(
  databaseKey: string,
  target: NormalizedFirestoreRouterDatabaseConfig,
): Credential | null {
  if (target.serviceAccount) {
    return cert(target.serviceAccount);
  }

  if (target.serviceAccountPath) {
    try {
      const raw = JSON.parse(readFileSync(target.serviceAccountPath, "utf8")) as ServiceAccount;
      return cert(raw);
    } catch (error) {
      throw new FirestoreRouterError(
        `Failed to read service account for database "${databaseKey}": ${getErrorMessage(error)}`,
      );
    }
  }

  return null;
}

export class FirestoreAppRegistry {
  private readonly apps = new Map<string, App>();
  private readonly firestore = new Map<string, Firestore>();

  constructor(databases: Record<string, NormalizedFirestoreRouterDatabaseConfig>) {
    for (const [databaseKey, target] of Object.entries(databases)) {
      this.register(databaseKey, target);
    }
  }

  private register(databaseKey: string, target: NormalizedFirestoreRouterDatabaseConfig): void {
    const options: AppOptions = { projectId: target.projectId };
    const credential = loadCredential(databaseKey, target);

    if (credential) {
      options.credential = credential;
    }

    const databaseLabel = target.databaseId ?? "(default)";
    const appName = `firestore-db-router:${databaseKey}:${target.projectId}:${databaseLabel}:${registrySequence++}`;
    const app = initializeApp(options, appName);
    const firestore = target.databaseId ? getFirestore(app, target.databaseId) : getFirestore(app);

    if (target.emulator?.host) {
      firestore.settings({ host: target.emulator.host, ssl: false });
    }

    this.apps.set(databaseKey, app);
    this.firestore.set(databaseKey, firestore);
  }

  get(databaseKey: string): Firestore {
    const firestore = this.firestore.get(databaseKey);

    if (!firestore) {
      throw new DatabaseNotFoundError(`Database "${databaseKey}" is not registered`);
    }

    return firestore;
  }

  async close(): Promise<void> {
    await Promise.all([...this.apps.values()].map((app) => deleteApp(app)));
    this.apps.clear();
    this.firestore.clear();
  }
}

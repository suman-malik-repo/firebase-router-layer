import { createDemoRouterConfig, DEFAULT_EMULATOR_HOST, getDemoProjectIds } from "./demoConfig.js";

function normalizeHost(host) {
  return String(host || DEFAULT_EMULATOR_HOST).replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function emulatorBaseUrl(host) {
  return `http://${normalizeHost(host)}`;
}

export async function clearFirestoreProject(projectId, host = DEFAULT_EMULATOR_HOST) {
  const response = await fetch(
    `${emulatorBaseUrl(host)}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw new Error(`Failed to clear emulator data for project "${projectId}" (${response.status})`);
  }
}

export async function clearDemoProjects(config = createDemoRouterConfig()) {
  const host =
    config.databases.default?.emulator?.host ||
    config.databases.default?.host ||
    DEFAULT_EMULATOR_HOST;

  await Promise.all(getDemoProjectIds(config).map((projectId) => clearFirestoreProject(projectId, host)));
}


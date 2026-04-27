import { spawn } from "node:child_process";

const commands = [
  [process.execPath, ["--test", "packages/firestore-native-router/test/integration.test.js"]],
  [process.execPath, ["--test", "examples/ecommerce-api/test/smoke.test.js"]],
  [process.execPath, ["--test", "examples/ecommerce-api/test/migration.test.js"]],
];

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      cwd: process.cwd(),
      env: process.env,
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Command failed with exit code ${code}: ${command} ${args.join(" ")}`));
    });
  });
}

for (const [command, args] of commands) {
  await runCommand(command, args);
}


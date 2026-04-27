import { accessSync, constants } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const firebaseCli = require.resolve("firebase-tools/lib/bin/firebase.js");
const nodeExecutable = process.execPath;
const nodeExecutableDir = path.dirname(nodeExecutable);

const WINDOWS_JAVA_CANDIDATES = [
  "C:\\Program Files\\Java\\jdk-21",
  "C:\\Program Files\\Java\\jdk-17",
  "C:\\Program Files\\Java\\jdk-11",
];

function canUseJavaHome(javaHome) {
  if (!javaHome) {
    return false;
  }

  try {
    accessSync(path.join(javaHome, "bin", "java.exe"), constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveJavaHome() {
  if (canUseJavaHome(process.env.JAVA_HOME)) {
    return process.env.JAVA_HOME;
  }

  if (process.platform === "win32") {
    for (const candidate of WINDOWS_JAVA_CANDIDATES) {
      if (canUseJavaHome(candidate)) {
        return candidate;
      }
    }
  }

  return process.env.JAVA_HOME || null;
}

const javaHome = resolveJavaHome();
const env = { ...process.env };

if (javaHome && process.platform === "win32") {
  env.JAVA_HOME = javaHome;
  env.PATH = `${path.join(javaHome, "bin")};${env.PATH}`;
}

env.PATH = `${nodeExecutableDir}${path.delimiter}${env.PATH ?? ""}`;
env.NODE = nodeExecutable;

function quoteForShell(value) {
  if (!/\s/.test(value)) {
    return value;
  }

  return `"${value}"`;
}

function rewriteExecScript(args) {
  if (args[0] !== "emulators:exec" || args.length === 0) {
    return args;
  }

  const nextArgs = [...args];
  const lastIndex = nextArgs.length - 1;
  const currentScript = nextArgs[lastIndex];

  if (typeof currentScript !== "string") {
    return nextArgs;
  }

  const absoluteNode = quoteForShell(nodeExecutable);
  nextArgs[lastIndex] = currentScript.replace(
    /(^|[(&|]\s*)node(?=\s)/g,
    (match, prefix) => `${prefix}${absoluteNode}`,
  );

  return nextArgs;
}

const child = spawn(process.execPath, [firebaseCli, ...rewriteExecScript(process.argv.slice(2))], {
  stdio: "inherit",
  env,
  cwd: process.cwd(),
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

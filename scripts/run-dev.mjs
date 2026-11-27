import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = process.env.COSMIC_CUTZ_PYTHON || path.join(root, "backend", ".venv", "Scripts", "python.exe");
const vite = path.join(root, "node_modules", "vite", "bin", "vite.js");

if (!existsSync(python)) {
  console.error("Cosmic Cutz's local media engine is not installed yet.");
  console.error("Run: npm run setup:backend");
  process.exit(1);
}

const children = [
  ["engine", spawn(python, ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8765", "--reload"], { cwd: root, stdio: "inherit" })],
  ["ui", spawn(process.execPath, [vite, "--host", "127.0.0.1"], { cwd: root, stdio: "inherit" })],
];

let stopping = false;
const stopChildTree = (child) => {
  if (child.exitCode !== null || !child.pid) return;
  if (process.platform === "win32") {
    const killer = spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
    killer.on("error", () => child.kill("SIGTERM"));
    killer.on("exit", (code) => {
      if (code !== 0 && child.exitCode === null) child.kill("SIGTERM");
    });
  } else {
    child.kill("SIGTERM");
  }
};

const stop = () => {
  if (stopping) return;
  stopping = true;
  for (const [, child] of children) stopChildTree(child);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const [name, child] of children) {
  child.on("error", (error) => {
    console.error(`[${name}] ${error.message}`);
    stop();
  });
  child.on("exit", (code) => {
    if (!stopping && code !== 0) {
      console.error(`[${name}] stopped with exit code ${code}`);
      stop();
    }
  });
}


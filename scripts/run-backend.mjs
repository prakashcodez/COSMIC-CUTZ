import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = process.env.COSMIC_CUTZ_PYTHON || path.join(
  root,
  "backend",
  ".venv",
  process.platform === "win32" ? "Scripts" : "bin",
  process.platform === "win32" ? "python.exe" : "python",
);
const server = spawn(python, ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8765"], {
  cwd: root,
  stdio: "inherit",
});

server.on("error", (error) => {
  console.error(`Could not start the Cosmic Cutz local engine: ${error.message}`);
  process.exitCode = 1;
});
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    if (process.platform === "win32" && server.pid) {
      const killer = spawn("taskkill.exe", ["/PID", String(server.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
      killer.on("error", () => server.kill(signal));
      killer.on("exit", (code) => {
        if (code !== 0 && server.exitCode === null) server.kill(signal);
      });
    } else {
      server.kill(signal);
    }
  });
}
server.on("exit", (code) => {
  process.exitCode = code ?? 1;
});

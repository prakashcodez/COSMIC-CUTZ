import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const windows = process.platform === "win32";
const python = process.env.COSMIC_CUTZ_SETUP_PYTHON || (windows ? "py" : "python3.12");
const venv = path.join(root, "backend", ".venv");
const venvPython = path.join(venv, windows ? "Scripts" : "bin", windows ? "python.exe" : "python");

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

try {
  if (!existsSync(venvPython)) {
    if (windows) {
      run(python, ["-3.12", "-m", "venv", venv]);
    } else {
      run(python, ["-m", "venv", venv]);
    }
  } else {
    console.log("Existing Python environment found; keeping it and checking its dependencies.");
  }
  run(venvPython, ["-m", "pip", "install", "-r", path.join(root, "backend", "requirements.txt")]);
  console.log("Cosmic Cutz local media engine is ready.");
} catch (error) {
  console.error(`Could not set up the Cosmic Cutz local engine: ${error.message}`);
  process.exit(1);
}

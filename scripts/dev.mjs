import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const useColor = process.stdout.isTTY;

const colors = {
  reset: "\x1b[0m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  blue: "\x1b[34m",
  red: "\x1b[31m",
  gray: "\x1b[90m",
};

function paint(color, text) {
  return useColor ? `${colors[color]}${text}${colors.reset}` : text;
}

function readPortFromEnv(serviceDir, fallback) {
  const envPath = path.join(serviceDir, ".env");
  if (!fs.existsSync(envPath)) return fallback;
  const match = fs.readFileSync(envPath, "utf8").match(/^PORT\s*=\s*(\d+)/m);
  return match ? Number(match[1]) : fallback;
}

function checkPortOpen(port, host = "127.0.0.1", timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

function tryStartDockerContainer(name) {
  const result = spawnSync("docker", ["start", name], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return result.status === 0;
}

async function ensureInfra() {
  const deps = [
    { label: "MongoDB", port: 27017, container: "mongodb" },
    { label: "Redis", port: 6379, container: "backend-redis-1" },
  ];

  for (const dep of deps) {
    if (await checkPortOpen(dep.port)) {
      console.log(paint("gray", `[dev] ${dep.label} already running on :${dep.port}`));
      continue;
    }

    console.log(paint("gray", `[dev] Starting ${dep.label} container (${dep.container})...`));
    if (tryStartDockerContainer(dep.container)) {
      const deadline = Date.now() + 10000;
      let ready = false;
      while (Date.now() < deadline) {
        if (await checkPortOpen(dep.port)) {
          ready = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 300));
      }
      if (ready) {
        console.log(paint("green", `[dev] ${dep.label} ready on :${dep.port}`));
      } else {
        console.warn(
          paint("yellow", `[dev] Started ${dep.container}, but :${dep.port} is not reachable yet.`)
        );
      }
    } else {
      console.warn(
        paint(
          "yellow",
          `[dev] ${dep.label} is not reachable on :${dep.port} (could not start container "${dep.container}").`
        )
      );
    }
  }
}

const services = [
  {
    name: "auth",
    color: "green",
    dir: path.join(rootDir, "backend", "services", "auth"),
    bin: path.join("node_modules", "nodemon", "bin", "nodemon.js"),
    args: ["index.js"],
    port: readPortFromEnv(path.join(rootDir, "backend", "services", "auth"), 8001),
  },
  {
    name: "chat",
    color: "blue",
    dir: path.join(rootDir, "backend", "services", "chat"),
    bin: path.join("node_modules", "nodemon", "bin", "nodemon.js"),
    args: ["index.js"],
    port: readPortFromEnv(path.join(rootDir, "backend", "services", "chat"), 8002),
  },
  {
    name: "agent",
    color: "magenta",
    dir: path.join(rootDir, "backend", "services", "agent"),
    bin: path.join("node_modules", "nodemon", "bin", "nodemon.js"),
    args: ["index.js"],
    port: readPortFromEnv(path.join(rootDir, "backend", "services", "agent"), 8003),
  },
  {
    name: "gateway",
    color: "cyan",
    dir: path.join(rootDir, "backend", "gateway"),
    bin: path.join("node_modules", "nodemon", "bin", "nodemon.js"),
    args: ["index.js"],
    port: readPortFromEnv(path.join(rootDir, "backend", "gateway"), 8000),
  },
  {
    name: "frontend",
    color: "yellow",
    dir: path.join(rootDir, "frontend"),
    bin: path.join("node_modules", "vite", "bin", "vite.js"),
    args: [],
    port: 5173,
  },
];

const padLen = Math.max(...services.map((s) => s.name.length));
const children = [];
let shuttingDown = false;

function prefixStream(stream, label, color, target) {
  let buffer = "";
  const prefix = `${paint(color, `[${label.padEnd(padLen)}]`)} `;
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`${prefix}${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`${prefix}${buffer}\n`);
      buffer = "";
    }
  });
}

function killTree(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (isWin) {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
  } else {
    try {
      child.kill("SIGTERM");
    } catch {}
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(paint("gray", "\n[dev] Stopping all services..."));
  for (const child of children) {
    killTree(child);
  }
  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

async function main() {
  for (const svc of services) {
    const binPath = path.join(svc.dir, svc.bin);
    if (!fs.existsSync(binPath)) {
      console.error(
        paint(
          "red",
          `[dev] Missing dependencies for "${svc.name}". Run: cd "${path.relative(rootDir, svc.dir)}" && npm ci`
        )
      );
      process.exit(1);
    }
  }

  const busy = [];
  for (const svc of services) {
    if (await checkPortOpen(svc.port)) {
      busy.push(`${svc.name} (:${svc.port})`);
    }
  }

  if (busy.length > 0) {
    console.error(paint("red", `[dev] Ports already in use: ${busy.join(", ")}`));
    if (busy.some((b) => b.includes(":5173") || b.includes(":3000"))) {
      console.error(
        paint("yellow", '[dev] If Docker Compose is running, stop it first with: docker compose down')
      );
    }
    process.exit(1);
  }

  await ensureInfra();

  console.log(paint("green", "[dev] Starting auth, chat, agent, gateway, and frontend (Ctrl+C to stop)..."));

  for (const svc of services) {
    const child = spawn(process.execPath, [svc.bin, ...svc.args], {
      cwd: svc.dir,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, FORCE_COLOR: useColor ? "1" : "0" },
    });
    children.push(child);

    prefixStream(child.stdout, svc.name, svc.color, process.stdout);
    prefixStream(child.stderr, svc.name, svc.color, process.stderr);

    child.on("exit", (code, signal) => {
      if (shuttingDown) return;
      console.error(
        paint(
          "red",
          `[dev] ${svc.name} exited unexpectedly (code=${code ?? "null"}, signal=${signal ?? "none"}).`
        )
      );
      shutdown(code || 1);
    });
  }
}

main().catch((err) => {
  console.error(paint("red", `[dev] Failed to start: ${err.message}`));
  shutdown(1);
});

import { spawn } from "node:child_process";

const procs = [
  { name: "API", color: "\x1b[35m", cmd: "node", args: ["apps/api/server.mjs"] },
  { name: "PORTFOLIO", color: "\x1b[36m", cmd: "npm", args: ["--workspace=apps/portfolio", "run", "dev"] },
  { name: "ADMIN", color: "\x1b[33m", cmd: "npm", args: ["--workspace=apps/admin", "run", "dev"] },
];

const children = [];

function shutdown() {
  for (const c of children) {
    try { c.kill("SIGTERM"); } catch {}
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

for (const p of procs) {
  const child = spawn(p.cmd, p.args, { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  children.push(child);
  const tag = `${p.color}[${p.name}]\x1b[0m`;
  child.stdout.on("data", (d) => process.stdout.write(`${tag} ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`${tag} ${d}`));
  child.on("exit", (code) => {
    console.log(`${tag} exited with code ${code}`);
  });
}

console.log("\n🚀 Starting Harsh Mehrotra 3D Portfolio Stack:");
console.log("   • API Server : http://localhost:3001");
console.log("   • Portfolio  : http://localhost:5175");
console.log("   • Admin Panel: http://localhost:5174  (password in apps/api/.env)\n");

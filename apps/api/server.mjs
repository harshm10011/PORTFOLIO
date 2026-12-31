import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { defaultContent } from "./defaultContent.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");
const ENV_FILE = path.join(__dirname, ".env");

// Load local .env safely without external packages
function loadEnv() {
  if (!fs.existsSync(ENV_FILE)) return;
  const lines = fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.API_PORT || 3001);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "harsh2026";
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(CONTENT_FILE)) {
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(defaultContent, null, 2), "utf8");
}

function readContent() {
  try {
    return JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8"));
  } catch {
    fs.writeFileSync(CONTENT_FILE, JSON.stringify(defaultContent, null, 2), "utf8");
    return structuredClone(defaultContent);
  }
}

function writeContent(next) {
  const stamped = { ...next, updatedAt: new Date().toISOString() };
  const tmp = CONTENT_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(stamped, null, 2), "utf8");
  fs.renameSync(tmp, CONTENT_FILE);
  broadcast("content_updated", { updatedAt: stamped.updatedAt });
  return stamped;
}

// HMAC token helpers
function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function safePasswordEqual(input) {
  const h1 = crypto.createHash("sha256").update(String(input || "")).digest();
  const h2 = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(h1, h2);
}

// SSE clients
const sseClients = new Set();
function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Keepalive ping for SSE
setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(": ping\n\n");
    } catch {
      sseClients.delete(res);
    }
  }
}, 25000);

function setCors(req, res) {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function parseBody(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function requireAuth(req, res) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const verified = verifyToken(token);
  if (!verified) {
    sendJson(res, 401, { error: "Unauthorized — please sign in to the Admin Panel." });
    return null;
  }
  return verified;
}

const MIME_MAP = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

const ALLOWED_SECTIONS = new Set([
  "profile",
  "monitor",
  "caseStudies",
  "vibeProjects",
  "experienceHeading",
  "experienceSub",
  "experiencePosterEyebrow",
  "experiencePosterQuote",
  "experienceProgression",
  "experience",
  "beyondHeading",
  "beyondSub",
  "beyondWork",
  "bookshelfHeading",
  "bookshelfSub",
  "bookshelf",
  "chapters",
  "kindWordsHeading",
  "kindWordsSub",
  "kindWords",
  "console",
  "socialLinks",
]);

const server = http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;

  try {
    // Health
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        clients: sseClients.size,
        updatedAt: readContent().updatedAt,
      });
    }

    // Serve uploaded files safely
    if (pathname.startsWith("/uploads/") && req.method === "GET") {
      const safeName = path.basename(decodeURIComponent(pathname.slice("/uploads/".length)));
      const fullPath = path.join(UPLOADS_DIR, safeName);
      if (!fullPath.startsWith(UPLOADS_DIR) || !fs.existsSync(fullPath)) {
        return sendJson(res, 404, { error: "File not found" });
      }
      const ext = path.extname(safeName).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_MAP[ext] || "application/octet-stream" });
      fs.createReadStream(fullPath).pipe(res);
      return;
    }

    // SSE live sync stream
    if (pathname === "/api/events" && req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ updatedAt: readContent().updatedAt })}\n\n`);
      sseClients.add(res);
      req.on("close", () => sseClients.delete(res));
      return;
    }

    // Public portfolio content read
    if (pathname === "/api/content" && req.method === "GET") {
      return sendJson(res, 200, readContent());
    }

    // Auth login
    if (pathname === "/api/auth/login" && req.method === "POST") {
      const body = await parseBody(req, 16 * 1024);
      if (!safePasswordEqual(body.password)) {
        return sendJson(res, 401, { error: "Incorrect password." });
      }
      const expiresAt = Date.now() + TOKEN_TTL_MS;
      const token = signToken({ role: "admin", iat: Date.now(), exp: expiresAt });
      return sendJson(res, 200, { token, expiresAt });
    }

    // Auth verify
    if (pathname === "/api/auth/verify" && req.method === "GET") {
      const payload = requireAuth(req, res);
      if (!payload) return;
      return sendJson(res, 200, { ok: true, expiresAt: payload.exp });
    }

    // Protected: Full content replace
    if (pathname === "/api/content" && req.method === "PUT") {
      if (!requireAuth(req, res)) return;
      const body = await parseBody(req);
      if (!body || typeof body !== "object" || !body.profile) {
        return sendJson(res, 400, { error: "Invalid content document." });
      }
      const saved = writeContent(body);
      return sendJson(res, 200, saved);
    }

    // Protected: Reset to defaults
    if (pathname === "/api/content/reset" && req.method === "POST") {
      if (!requireAuth(req, res)) return;
      const saved = writeContent(structuredClone(defaultContent));
      return sendJson(res, 200, saved);
    }

    // Protected: Patch single section
    if (pathname.startsWith("/api/content/") && req.method === "PATCH") {
      if (!requireAuth(req, res)) return;
      const section = pathname.slice("/api/content/".length);
      if (!ALLOWED_SECTIONS.has(section)) {
        return sendJson(res, 400, { error: `Unknown section: ${section}` });
      }
      const body = await parseBody(req);
      const current = readContent();
      current[section] = body.value;
      const saved = writeContent(current);
      return sendJson(res, 200, saved);
    }

    // Protected: File upload (base64 data URL)
    if (pathname === "/api/upload" && req.method === "POST") {
      if (!requireAuth(req, res)) return;
      const body = await parseBody(req, 14 * 1024 * 1024);
      const { filename, dataUrl } = body;
      if (!filename || typeof dataUrl !== "string" || !dataUrl.includes(",")) {
        return sendJson(res, 400, { error: "Provide filename and dataUrl." });
      }
      const ext = path.extname(String(filename)).toLowerCase();
      if (!(ext in MIME_MAP)) {
        return sendJson(res, 400, { error: `Unsupported file type: ${ext}` });
      }
      const base = path.basename(String(filename), ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "file";
      const finalName = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}-${base}${ext}`;
      const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const buf = Buffer.from(b64, "base64");
      fs.writeFileSync(path.join(UPLOADS_DIR, finalName), buf);
      return sendJson(res, 201, { url: `http://localhost:${PORT}/uploads/${finalName}`, filename: finalName, bytes: buf.length });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || "Server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Portfolio API running at http://localhost:${PORT}`);
  console.log(`Admin auth active (configure ADMIN_PASSWORD in apps/api/.env)`);
});

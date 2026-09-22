import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createProxyMiddleware } from "http-proxy-middleware";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const port = Number(process.env.PORT || 3001);
const pythonTarget = process.env.PYTHON_API_URL || "http://127.0.0.1:8000";
const dist = path.resolve(__dirname, process.env.FRONTEND_DIST || "../frontend/dist");

app.use(cors({ origin: true, credentials: true }));

app.get("/health", async (_req, res) => {
  try {
    const upstream = await fetch(`${pythonTarget}/health`);
    const data = await upstream.json();
    res.status(upstream.status).json({ node: "ok", python: data });
  } catch (error) {
    res.status(503).json({ node: "ok", python: "unreachable", message: error.message });
  }
});

function proxyError(_err, _req, res) {
  if (!res.headersSent) {
    res.status(502).json({ error: { field: "general", message: "No se pudo conectar con el backend Python." } });
  }
}

// Express strips the mount prefix ("/api" or "/uploads") before invoking
// a mounted middleware. Python, however, exposes those prefixes in its routes.
// Rewrite the stripped path back to the exact FastAPI URL.
const apiProxy = createProxyMiddleware({
  target: pythonTarget,
  changeOrigin: true,
  xfwd: true,
  pathRewrite: { "^/": "/api/" },
  on: { error: proxyError }
});

const uploadsProxy = createProxyMiddleware({
  target: pythonTarget,
  changeOrigin: true,
  xfwd: true,
  pathRewrite: { "^/": "/uploads/" },
  on: { error: proxyError }
});

app.use("/api", apiProxy);
app.use("/uploads", uploadsProxy);

app.use(express.static(dist));

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(dist, "admin.html"));
});

app.get(/.*/, (req, res) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
    return res.status(404).json({ error: { field: "general", message: "Ruta no encontrada." } });
  }
  res.sendFile(path.join(dist, "index.html"));
});

app.listen(port, () => {
  console.log(`Arkenas Node gateway escuchando en http://localhost:${port}`);
  console.log(`Backend Python objetivo: ${pythonTarget}`);
});

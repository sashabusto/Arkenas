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
<<<<<<< HEAD
const pythonTarget = process.env.PYTHON_API_URL || "http://127.0.0.1:8000";
const dist = path.resolve(__dirname, process.env.FRONTEND_DIST || "../frontend/dist");
=======

const pythonTarget = (
  process.env.PYTHON_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const dist = path.resolve(
  __dirname,
  process.env.FRONTEND_DIST || "../frontend/dist"
);
>>>>>>> ba49f6929fe9f2ca071299d52048d5f7fbcfe9d9

app.use(cors({ origin: true, credentials: true }));

app.get("/health", async (_req, res) => {
  try {
    const upstream = await fetch(`${pythonTarget}/health`);
    const data = await upstream.json();
<<<<<<< HEAD
    res.status(upstream.status).json({ node: "ok", python: data });
  } catch (error) {
    res.status(503).json({ node: "ok", python: "unreachable", message: error.message });
  }
});

const proxy = createProxyMiddleware({
  target: pythonTarget,
  changeOrigin: true,
  xfwd: true,
  on: {
    error(err, _req, res) {
      if (!res.headersSent) {
        res.status(502).json({ error: { field: "general", message: "No se pudo conectar con el backend Python." } });
      }
    }
  }
});

app.use("/api", proxy);
app.use("/uploads", proxy);
=======

    res.status(upstream.status).json({
      node: "ok",
      python: data
    });
  } catch (error) {
    res.status(503).json({
      node: "ok",
      python: "unreachable",
      message: error.message
    });
  }
});

function proxyError(_err, _req, res) {
  if (!res.headersSent) {
    res.status(502).json({
      error: {
        field: "general",
        message: "No se pudo conectar con el backend Python."
      }
    });
  }
}

const pythonProxy = createProxyMiddleware({
  target: pythonTarget,
  changeOrigin: true,
  xfwd: true,

  pathFilter: (pathname) =>
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/uploads" ||
    pathname.startsWith("/uploads/"),

  on: {
    proxyReq(proxyReq, req) {
      console.log(
        `[PROXY] ${req.method} ${req.originalUrl} -> ${pythonTarget}${proxyReq.path}`
      );
    },

    error: proxyError,
  },
});

app.use(pythonProxy);
>>>>>>> ba49f6929fe9f2ca071299d52048d5f7fbcfe9d9

app.use(express.static(dist));

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(dist, "admin.html"));
});

app.get("/support", (_req, res) => {
  res.sendFile(path.join(dist, "support.html"));
});

app.get(/.*/, (req, res) => {
<<<<<<< HEAD
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
    return res.status(404).json({ error: { field: "general", message: "Ruta no encontrada." } });
  }
  res.sendFile(path.join(dist, "index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Arkenas Node gateway escuchando en 0.0.0.0:${port}`);
  console.log(`Backend Python objetivo: ${pythonTarget}`);
});
=======
  if (
    req.path.startsWith("/api/") ||
    req.path.startsWith("/uploads/")
  ) {
    return res.status(404).json({
      error: {
        field: "general",
        message: "Ruta no encontrada."
      }
    });
  }

  res.sendFile(path.join(dist, "index.html"));
});

app.listen(port, () => {
  console.log(
    `Arkenas Node gateway escuchando en http://localhost:${port}`
  );
  console.log(`Backend Python objetivo: ${pythonTarget}`);
});
>>>>>>> ba49f6929fe9f2ca071299d52048d5f7fbcfe9d9

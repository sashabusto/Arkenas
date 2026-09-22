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

    // Render necesita un 200 para considerar vivo al servicio.
    // La respuesta de Python sigue mostrando si la BD funciona.
    res.status(200).json({
      node: "ok",
      python: data,
    });
  } catch (error) {
    res.status(200).json({
      node: "ok",
      python: "unreachable",
      message: error.message,
    });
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

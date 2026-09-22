# Arkenas Full Stack

React + Vite -> Node/Express -> Python/FastAPI -> TiDB Cloud (MySQL-compatible).

## Desarrollo local

1. La base ya está creada en TiDB Cloud y el `schema.sql`/`seed.sql` ya fueron ejecutados.
2. Copiar `.env.example` a `backend/python/.env` y completar las credenciales de TiDB para ejecutar el backend local.
3. Python:

```powershell
cd backend\python
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

4. Node:

```powershell
cd gateway-node
npm install
npm run dev
```

5. Frontend:

```powershell
cd frontend
npm install
npm run dev
```

## Publicación gratuita

Ver `deploy/README.md`. La variante publicada usa un único Web Service Docker en Render y una base TiDB Cloud Starter externa.

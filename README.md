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

## Funcionalidades incorporadas según el documento funcional

La entrega incluye, además del flujo visual original, los casos de uso de Mis eventos (modificación, cancelación y seña), sugerencias con imágenes, Mi cuenta con edición y baja protegida, reportes con prueba fotográfica, calificaciones habilitadas al finalizar eventos, edición completa del perfil/feed del proveedor, alta/modificación/baja de proveedores desde administración, gestión de clientes, reordenamiento por arrastre del catálogo y un panel independiente para Soporte al Cliente.

El panel administrativo está en `/admin` y el panel de soporte en `/support`. Las credenciales de prueba están en `CREDENCIALES_DEMO.md` y el detalle de lo implementado en `CUMPLIMIENTO_FUNCIONAL.md` y el mapeo de requerimientos en `CHECKLIST_DOCUMENTO_FUNCIONAL.md`.

Las tablas `PagoSena` y `Soporte` se incorporan al esquema MySQL y también se crean de forma segura en el arranque cuando la base ya estaba instalada.

## Deploy con GitHub + Render

El repositorio conserva `render.yaml` en la raíz y usa un único Web Service Docker. `autoDeployTrigger: commit` hace que Render vuelva a desplegar cuando cambia la rama vinculada; el primer despliegue se realiza desde Render conectando el repositorio de GitHub y el Blueprint.

Completá en Render las variables marcadas como `sync: false` (MySQL/TiDB y Resend). En la configuración actual `AUTO_INIT_DB=false`, por lo que `database/schema.sql` debe haber sido ejecutado al menos una vez. El arranque crea de forma idempotente las tablas nuevas `PagoSena` y `Soporte`. `render.yaml` deja `CREATE_DEMO_ACCOUNTS=true` para que las cuentas de prueba queden disponibles automáticamente; al terminar la demo conviene cambiarlo a `false`.


## Alta de administradores
El registro de una cuenta de administrador usa el código configurado en la variable de entorno `ADMIN_REGISTRATION_CODE`. En Render: **Dashboard > arkenas > Environment > ADMIN_REGISTRATION_CODE**. Para desarrollo local, `.env.example` propone `ARKENAS-ADMIN-2026`; en producción conviene usar otro valor privado.

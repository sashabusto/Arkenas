from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
import asyncio
import json
import os
import secrets
import uuid

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .config import UPLOAD_DIR, MAX_EVENT_PHOTOS, MAX_PROVIDER_PHOTOS, MAX_UPLOAD_MB, CREATE_DEMO_ACCOUNTS
from .db import db_conn
from .email_service import send_management_email
from .security import create_token, current_identity, hash_password, require_role, verify_password


ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".svg"}


def api_error(message: str, status: int = 400, field: str = "general"):
    raise HTTPException(status_code=status, detail={"field": field, "message": message})


def month_label(d: datetime | date) -> str:
    months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
    return f"{months[d.month - 1]} de {d.year}"


def save_upload(upload: UploadFile, folder: str, prefix: str) -> str:
    ext = Path(upload.filename or "").suffix.lower()
    content_type = (upload.content_type or "").lower()
    if not content_type.startswith("image/") and ext not in ALLOWED_IMAGE_EXT:
        api_error(f"{upload.filename or 'El archivo'} no es una imagen.", 422)
    if ext and ext not in ALLOWED_IMAGE_EXT:
        api_error("El formato de imagen no está permitido.", 422)
    target_dir = UPLOAD_DIR / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{prefix}_{uuid.uuid4().hex}{ext or '.jpg'}"
    target = target_dir / safe_name
    data = upload.file.read()
    if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
        api_error(f"La imagen supera el máximo de {MAX_UPLOAD_MB} MB.", 422)
    target.write_bytes(data)
    return f"/uploads/{folder}/{safe_name}"


def parse_date(value: str, field: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        api_error("La fecha no es válida.", 422, field)


def get_client(identity):
    if identity.get("role") != "cliente":
        api_error("Esta operación requiere una cuenta de cliente.", 403)
    return int(identity["sub"])


def get_provider(identity):
    if identity.get("role") != "proveedor":
        api_error("Esta operación requiere una cuenta de proveedor.", 403)
    return int(identity["sub"])


def get_admin(identity):
    if identity.get("role") != "admin":
        api_error("Esta operación requiere una cuenta de administrador.", 403)
    return int(identity["sub"])


def get_support(identity):
    if identity.get("role") != "support":
        api_error("Esta operación requiere una cuenta de soporte.", 403)
    return int(identity["sub"])


def estimate_event_total(cur, tipo: str, qty: int, catalog_id: int | None = None) -> float:
    """Estimación académica usada para calcular la seña mínima (20%)."""
    if catalog_id:
        cur.execute(
            "SELECT PrecioEstimado FROM CatalogoEvento WHERE IDCatalogo=%s AND Activo=1",
            (catalog_id,),
        )
        row = cur.fetchone()
        if row and row["PrecioEstimado"] is not None:
            return float(row["PrecioEstimado"])

    cur.execute(
        "SELECT PrecioEstimado,CantInvitados FROM CatalogoEvento "
        "WHERE Activo=1 AND Tipo=%s AND PrecioEstimado>0 AND CantInvitados>0",
        (tipo,),
    )
    rows = cur.fetchall()
    if not rows:
        cur.execute(
            "SELECT PrecioEstimado,CantInvitados FROM CatalogoEvento "
            "WHERE Activo=1 AND PrecioEstimado>0 AND CantInvitados>0"
        )
        rows = cur.fetchall()
    if not rows:
        return 0.0

    avg_per_guest = sum(float(r["PrecioEstimado"]) / int(r["CantInvitados"]) for r in rows) / len(rows)
    return round(avg_per_guest * max(1, int(qty)), 2)


def minimum_deposit_for(cur, tipo: str, qty: int, catalog_id: int | None = None) -> tuple[float, float]:
    estimated_total = estimate_event_total(cur, tipo, qty, catalog_id)
    minimum = round(estimated_total * 0.20, 2) if estimated_total > 0 else 0.0
    return estimated_total, minimum




def provider_conflicts(cur, provider_ids: list[int], event_date: date, exclude_event_id: int | None = None) -> list[int]:
    """Devuelve proveedores ocupados por bloqueo manual o por otro evento activo."""
    if not provider_ids:
        return []
    placeholders = ",".join(["%s"] * len(provider_ids))
    cur.execute(
        f"SELECT CUIT FROM DisponibilidadProveedor WHERE Fecha=%s AND CUIT IN ({placeholders})",
        [event_date, *provider_ids],
    )
    blocked = {int(r["CUIT"]) for r in cur.fetchall()}
    params = [event_date, *provider_ids]
    sql = (
        f"SELECT DISTINCT ep.CUIT FROM Evento_Proveedor ep "
        f"JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT "
        f"WHERE e.FechaEvento=%s AND e.Estado <> 'CANCELADO' AND ep.CUIT IN ({placeholders})"
    )
    if exclude_event_id is not None:
        sql += " AND e.IDEvento<>%s"
        params.append(exclude_event_id)
    cur.execute(sql, params)
    blocked.update(int(r["CUIT"]) for r in cur.fetchall())
    return sorted(blocked)


def provider_alternatives(cur, cuit: int, event_date: date) -> list[dict]:
    cur.execute("SELECT Categoria FROM Proveedor WHERE CUIT=%s AND Activo=1", (cuit,))
    row = cur.fetchone()
    if not row:
        return []
    cur.execute(
        "SELECT CUIT,Nombre,Categoria FROM Proveedor WHERE Activo=1 AND Categoria=%s AND CUIT<>%s ORDER BY Nombre",
        (row["Categoria"], cuit),
    )
    candidates = cur.fetchall()
    ids = [int(r["CUIT"]) for r in candidates]
    blocked = set(provider_conflicts(cur, ids, event_date))
    return [
        {"cuit": int(r["CUIT"]), "name": r["Nombre"], "category": r["Categoria"]}
        for r in candidates if int(r["CUIT"]) not in blocked
    ][:3]


def close_stale_chats(conn=None):
    own = conn is None
    if own:
        ctx = db_conn()
        conn = ctx.__enter__()
    try:
        cur = conn.cursor()
        cur.execute(
            "UPDATE ChatSoporte SET Estado='CERRADO', FechaCierre=NOW() "
            "WHERE Estado='ACTIVO' AND UltimaActividad < DATE_SUB(NOW(), INTERVAL 10 MINUTE)"
        )
        if own:
            ctx.__exit__(None, None, None)
    except Exception as exc:
        if own:
            ctx.__exit__(type(exc), exc, exc.__traceback__)
        raise


DEMO_ADMIN_HASH = "scrypt$16384$8$1$0a94e7ace475dd5dc91d013ff3c6011c$be3c4089c2a73df7d5f65f26923affca4fd35598ee47c54fd5e3d006eab43abe2f78238cef8661e3e86516d644a875a83e2376112c74fcd9dbf4dc1a356279c9"
DEMO_PROVIDER_HASH = "scrypt$16384$8$1$6d1cd5b7684c062b99193263652eca95$a7413fbbd4278ec0b328d06fdd22043c50c8f573fcf7a8831fb88bbe86de886c0965d606fd251ee95bd2bcdd1ada4d80c2ad3f844a49512aeac82f6d0da5c4c4"
DEMO_CLIENT_HASH = "scrypt$16384$8$1$a7ce4435ee13e831380c3508a3709373$bc1eae1b2d6d2c8eb2ae340f0fd57cf0478b952dcee3944bd0f42d36e7e932fc715546486f968826e4ed3991e9861cccb9a2830b708b738924659106707ed79a"
DEMO_SUPPORT_HASH = "scrypt$16384$8$1$373808b7a4038cecc4f1a239ae21ec2a$c915ba0d1a20917cccca1d73e81f21de49cf8f09ad433f47645c0323b480bbe413b7eec277d391ee947de546c0b66049a242d5b51681fa562485016eb60e6d2c"


def ensure_runtime_schema():
    # Migraciones idempotentes para bases instaladas con versiones anteriores.
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            """CREATE TABLE IF NOT EXISTS PagoSena (
                IDPago INT NOT NULL AUTO_INCREMENT,
                IDEvento INT NOT NULL,
                Usuario BIGINT NOT NULL,
                Monto DECIMAL(14,2) NOT NULL,
                Metodo ENUM('EFECTIVO','TARJETA') NOT NULL,
                Estado ENUM('CONFIRMADO','PENDIENTE') NOT NULL DEFAULT 'CONFIRMADO',
                Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (IDPago),
                UNIQUE KEY uq_pago_evento_usuario (IDEvento, Usuario),
                KEY idx_pago_evento (IDEvento, Usuario),
                CONSTRAINT fk_pago_evento_usuario
                    FOREIGN KEY (IDEvento, Usuario) REFERENCES Evento(IDEvento, DNIoCUIT) ON DELETE CASCADE
            ) ENGINE=InnoDB"""
        )
        cur.execute(
            """CREATE TABLE IF NOT EXISTS DisponibilidadProveedor (
                CUIT BIGINT NOT NULL,
                Fecha DATE NOT NULL,
                Motivo VARCHAR(180) NULL,
                PRIMARY KEY (CUIT, Fecha),
                KEY idx_disp_proveedor_fecha (Fecha, CUIT),
                CONSTRAINT fk_disp_proveedor
                    FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
            ) ENGINE=InnoDB"""
        )
        cur.execute(
            """CREATE TABLE IF NOT EXISTS DisponibilidadSalon (
                IDSalon INT NOT NULL,
                Fecha DATE NOT NULL,
                Motivo VARCHAR(180) NULL,
                PRIMARY KEY (IDSalon, Fecha),
                KEY idx_disp_salon_fecha (Fecha, IDSalon),
                CONSTRAINT fk_disp_salon
                    FOREIGN KEY (IDSalon)
                    REFERENCES Salon(IDSalon)
                    ON DELETE CASCADE
            ) ENGINE=InnoDB"""
        )
        cur.execute(
            """CREATE TABLE IF NOT EXISTS EventoProveedorDetalle (
                IDEvento INT NOT NULL,
                DNIoCUIT BIGINT NOT NULL,
                CUIT BIGINT NOT NULL,
                Detalle TEXT NOT NULL,
                PRIMARY KEY (IDEvento, DNIoCUIT, CUIT),
                CONSTRAINT fk_evento_proveedor_detalle_evento
                    FOREIGN KEY (IDEvento, DNIoCUIT) REFERENCES Evento(IDEvento, DNIoCUIT) ON DELETE CASCADE,
                CONSTRAINT fk_evento_proveedor_detalle_proveedor
                    FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
            ) ENGINE=InnoDB"""
        )
        cur.execute(
            """CREATE TABLE IF NOT EXISTS Soporte (
                IDSoporte INT NOT NULL AUTO_INCREMENT,
                DNI BIGINT NULL,
                Correo VARCHAR(120) NOT NULL,
                Contrasena VARCHAR(255) NOT NULL,
                Nombre VARCHAR(90) NOT NULL,
                Activo TINYINT(1) NOT NULL DEFAULT 1,
                PRIMARY KEY (IDSoporte),
                UNIQUE KEY uq_soporte_correo (Correo),
                UNIQUE KEY uq_soporte_dni (DNI)
            ) ENGINE=InnoDB"""
        )
        if CREATE_DEMO_ACCOUNTS:
            # Perfiles de prueba solicitados. Se actualizan por clave para que siempre
            # conserven las credenciales documentadas luego de un redeploy.
            cur.execute(
                "INSERT INTO Usuario (DNIoCUIT,Correo,Contrasena,Nombre,Telefono,Activo) VALUES (%s,%s,%s,%s,%s,1) "
                "ON DUPLICATE KEY UPDATE Correo=VALUES(Correo),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Telefono=VALUES(Telefono),Activo=1",
                (40999999, "cliente.demo@arkenas.local", DEMO_CLIENT_HASH, "Cliente Demo Arkenas", "11 4999-9999"),
            )
            cur.execute(
                "INSERT INTO Proveedor (CUIT,StockInicial,DescProducto,Nombre,Categoria,Correo,UsuarioLogin,Contrasena,Tint,ObsHint,Activo) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,1) "
                "ON DUPLICATE KEY UPDATE StockInicial=VALUES(StockInicial),DescProducto=VALUES(DescProducto),Nombre=VALUES(Nombre),Categoria=VALUES(Categoria),Correo=VALUES(Correo),UsuarioLogin=VALUES(UsuarioLogin),Contrasena=VALUES(Contrasena),Activo=1",
                (20999999999, 25, "Proveedor creado para pruebas funcionales.", "Proveedor Demo Arkenas", "Servicio de prueba", "proveedor.demo@arkenas.local", "proveedor_demo", DEMO_PROVIDER_HASH, "#5B37A0", "Indicá observaciones para el proveedor demo."),
            )
            cur.execute(
                "INSERT INTO Administrador (DNI,Correo,Contrasena,Nombre,Activo) VALUES (%s,%s,%s,%s,1) "
                "ON DUPLICATE KEY UPDATE DNI=VALUES(DNI),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Activo=1",
                (30999999, "admin.demo@arkenas.local", DEMO_ADMIN_HASH, "Administrador Demo Arkenas"),
            )
            cur.execute(
                "INSERT INTO Soporte (DNI,Correo,Contrasena,Nombre,Activo) VALUES (%s,%s,%s,%s,1) "
                "ON DUPLICATE KEY UPDATE DNI=VALUES(DNI),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Activo=1",
                (31999999, "soporte.demo@arkenas.local", DEMO_SUPPORT_HASH, "Soporte Demo Arkenas"),
            )


async def stale_chat_loop():
    while True:
        try:
            with db_conn() as conn:
                close_stale_chats(conn)
        except Exception:
            pass
        await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        ensure_runtime_schema()
    except Exception:
        # Database connectivity is still reported by /health; keeping startup
        # tolerant makes local development possible before the database is ready.
        pass
    task = asyncio.create_task(stale_chat_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="Arkenas API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3001", "http://127.0.0.1:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


@app.get("/health")
def health():
    try:
        with db_conn() as conn:
            conn.cursor().execute("SELECT 1")
        return {"ok": True, "service": "arkenas-api", "database": "ok"}
    except Exception as exc:
        return JSONResponse(status_code=503, content={"ok": False, "service": "arkenas-api", "error": str(exc)})


# ---------------------------------------------------------------------------
# AUTH
# ---------------------------------------------------------------------------

class RegisterIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=45)
    telefono: str = Field(min_length=8, max_length=30)
    dni: str = Field(min_length=7, max_length=11)
    correo: str = Field(min_length=5, max_length=90)
    password: str = Field(min_length=8, max_length=120)
    repetirPassword: str = Field(min_length=8, max_length=120)
    mayorEdad: bool = False
    tipoCuenta: str = "cliente"
    codigoAdmin: str | None = None


class LoginIn(BaseModel):
    identificador: str
    password: str


@app.post("/api/auth/registro")
def register(payload: RegisterIn):
    if not payload.mayorEdad:
        api_error("Debés confirmar que sos mayor de edad para crear la cuenta.", 422, "mayorEdad")
    if payload.password != payload.repetirPassword:
        api_error("Las contraseñas no coinciden.", 422, "repetirPassword")
    if "@" not in payload.correo:
        api_error("Ingresá un correo electrónico válido.", 422, "correo")
    try:
        dni = int(payload.dni)
    except ValueError:
        api_error("La identificación debe contener solo números.", 422, "dni")

    account_type = (payload.tipoCuenta or "cliente").strip().lower()
    if account_type not in {"cliente", "admin"}:
        api_error("El tipo de cuenta no es válido.", 422, "tipoCuenta")

    if account_type == "admin":
        expected_code = os.getenv("ADMIN_REGISTRATION_CODE", "").strip()
        if not expected_code:
            api_error("El alta pública de administradores no está habilitada.", 503, "codigoAdmin")
        if not secrets.compare_digest((payload.codigoAdmin or "").strip(), expected_code):
            api_error("El código de administrador es incorrecto.", 403, "codigoAdmin")

    correo = payload.correo.strip()
    with db_conn() as conn:
        cur = conn.cursor()
        # DNI y correo no pueden quedar duplicados entre clientes y administradores.
        cur.execute("SELECT 1 FROM Usuario WHERE DNIoCUIT=%s", (dni,))
        if cur.fetchone():
            api_error("Ya existe una cuenta con esa identificación.", 409, "dni")
        cur.execute("SELECT 1 FROM Administrador WHERE DNI=%s", (dni,))
        if cur.fetchone():
            api_error("Ya existe una cuenta con esa identificación.", 409, "dni")
        cur.execute("SELECT 1 FROM Usuario WHERE LOWER(Correo)=LOWER(%s)", (correo,))
        if cur.fetchone():
            api_error("Ese correo ya está en uso. Probá con otro.", 409, "correo")
        cur.execute("SELECT 1 FROM Administrador WHERE LOWER(Correo)=LOWER(%s)", (correo,))
        if cur.fetchone():
            api_error("Ese correo ya está en uso. Probá con otro.", 409, "correo")

        password_hash = hash_password(payload.password)
        if account_type == "admin":
            cur.execute(
                "INSERT INTO Administrador (DNI,Correo,Contrasena,Nombre,Activo) VALUES (%s,%s,%s,%s,1)",
                (dni, correo, password_hash, payload.nombre.strip()),
            )
        else:
            cur.execute(
                "INSERT INTO Usuario (DNIoCUIT, Correo, Contrasena, Nombre, Telefono) VALUES (%s,%s,%s,%s,%s)",
                (dni, correo, password_hash, payload.nombre.strip(), payload.telefono.strip()),
            )
    if account_type == "admin":
        return {"ok": True, "role": "admin"}

    return {"ok": True, "role": "cliente"}

@app.post("/api/auth/login")
def login(payload: LoginIn):
    ident = payload.identificador.strip()
    with db_conn() as conn:
        cur = conn.cursor()
        if ident.isdigit():
            cur.execute("SELECT * FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (int(ident),))
        else:
            cur.execute("SELECT * FROM Usuario WHERE LOWER(Correo)=LOWER(%s) AND Activo=1", (ident,))
        user = cur.fetchone()
        if not user:
            api_error("No encontramos una cuenta asociada a ese correo o DNI/CUIT.", 404, "usuario")
        if not verify_password(payload.password, user["Contrasena"]):
            api_error("La contraseña es incorrecta.", 401, "password")
        cur.execute("SELECT DISTINCT CUIT FROM Evento_Proveedor ep JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT WHERE e.DNIoCUIT=%s", (user["DNIoCUIT"],))
        contrataciones = [str(r["CUIT"]) for r in cur.fetchall()]
        cur.execute("SELECT DISTINCT ep.CUIT FROM Evento_Proveedor ep JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT WHERE e.DNIoCUIT=%s AND e.Estado <> 'CANCELADO' AND e.FechaEvento < CURDATE()", (user["DNIoCUIT"],))
        contrataciones_calificables = [str(r["CUIT"]) for r in cur.fetchall()]
    token = create_token(str(user["DNIoCUIT"]), "cliente")
    return {
        "token": token,
        "id": user["DNIoCUIT"],
        "nombre": user["Nombre"],
        "usuario": user["Correo"],
        "correo": user["Correo"],
        "dni": str(user["DNIoCUIT"]),
        "telefono": user["Telefono"] or "",
        "contrataciones": contrataciones,
        "contratacionesCalificables": contrataciones_calificables,
        "role": "cliente",
    }


class ProviderLoginIn(BaseModel):
    usuario: str
    password: str


@app.post("/api/proveedores/login")
def provider_login(payload: ProviderLoginIn):
    ident = payload.usuario.strip()
    with db_conn() as conn:
        cur = conn.cursor()
        if ident.isdigit():
            cur.execute("SELECT * FROM Proveedor WHERE CUIT=%s AND Activo=1", (int(ident),))
        else:
            cur.execute(
                "SELECT * FROM Proveedor WHERE Activo=1 AND (LOWER(UsuarioLogin)=LOWER(%s) OR LOWER(Correo)=LOWER(%s))",
                (ident, ident),
            )
        provider = cur.fetchone()
        if not provider:
            api_error("No encontramos esa cuenta de proveedor.", 404, "usuario")
        if not provider["Contrasena"] or not verify_password(payload.password, provider["Contrasena"]):
            api_error("La contraseña es incorrecta.", 401, "password")
    token = create_token(str(provider["CUIT"]), "proveedor")
    return {
        "token": token,
        "cuit": provider["CUIT"],
        "providerId": str(provider["CUIT"]),
        "name": provider["Nombre"],
        "category": provider["Categoria"],
        "desc": provider["DescProducto"],
        "correo": provider["Correo"] or "",
        "stockInicial": provider["StockInicial"],
        "role": "proveedor",
    }


class AdminLoginIn(BaseModel):
    usuario: str
    password: str


@app.post("/api/admin/login")
def admin_login(payload: AdminLoginIn):
    ident = payload.usuario.strip()
    with db_conn() as conn:
        cur = conn.cursor()
        if ident.isdigit():
            cur.execute("SELECT * FROM Administrador WHERE DNI=%s AND Activo=1", (int(ident),))
        else:
            cur.execute("SELECT * FROM Administrador WHERE LOWER(Correo)=LOWER(%s) AND Activo=1", (ident,))
        admin = cur.fetchone()
        if not admin or not verify_password(payload.password, admin["Contrasena"]):
            api_error("Credenciales de administrador incorrectas.", 401)
    token = create_token(str(admin["IDAdministrador"]), "admin")
    return {"token": token, "id": admin["IDAdministrador"], "nombre": admin["Nombre"], "correo": admin["Correo"], "role": "admin"}


class SupportLoginIn(BaseModel):
    usuario: str
    password: str


@app.post("/api/soporte/login")
def support_login(payload: SupportLoginIn):
    ident = payload.usuario.strip()
    with db_conn() as conn:
        cur = conn.cursor()
        if ident.isdigit():
            cur.execute("SELECT * FROM Soporte WHERE DNI=%s AND Activo=1", (int(ident),))
        else:
            cur.execute("SELECT * FROM Soporte WHERE LOWER(Correo)=LOWER(%s) AND Activo=1", (ident,))
        support = cur.fetchone()
        if not support or not verify_password(payload.password, support["Contrasena"]):
            api_error("Credenciales de soporte incorrectas.", 401)
    token = create_token(str(support["IDSoporte"]), "support")
    return {"token": token, "id": support["IDSoporte"], "nombre": support["Nombre"], "correo": support["Correo"], "role": "support"}


# ---------------------------------------------------------------------------
# PUBLIC DATA USED BY THE EXISTING FRONT
# ---------------------------------------------------------------------------

@app.get("/api/tipos-evento")
def get_event_types():
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT Codigo, Nombre, Tagline, Art, Grad, Imagen FROM TipoEvento WHERE Activo=1 ORDER BY Orden, Nombre")
        return [
            {"id": r["Codigo"], "name": r["Nombre"], "tagline": r["Tagline"], "art": r["Art"], "grad": r["Grad"], "img": r["Imagen"]}
            for r in cur.fetchall()
        ]


@app.get("/api/proveedores")
def get_providers():
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT CUIT, Nombre, Categoria, DescProducto, Tint, ObsHint FROM Proveedor WHERE Activo=1 ORDER BY Nombre")
        providers = cur.fetchall()
        out = []
        for p in providers:
            cur.execute("SELECT ID, Foto, Titulo, Nota FROM FotosProveedor WHERE CUIT=%s ORDER BY ID", (p["CUIT"],))
            works = []
            seen_photos = set()
            for r in cur.fetchall():
                photo_key = (r["Foto"] or "").strip().lower()
                if not photo_key or photo_key in seen_photos:
                    continue
                seen_photos.add(photo_key)
                works.append({"id": r["ID"], "title": r["Titulo"] or "Trabajo", "note": r["Nota"] or "", "img": r["Foto"]})
                if len(works) == 3:
                    break
            out.append({
                "id": str(p["CUIT"]),
                "cuit": p["CUIT"],
                "name": p["Nombre"],
                "category": p["Categoria"],
                "desc": p["DescProducto"],
                "tint": p["Tint"] or "#3A2266",
                "obsHint": p["ObsHint"] or "Indicá tus preferencias.",
                "works": works,
            })
        return out


@app.get("/api/catalogo")
def get_catalog():
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT c.IDCatalogo,c.Nombre,c.Tipo,c.Tematica,c.CantInvitados,c.PrecioEstimado,c.Descripcion,c.Imagen "
            "FROM CatalogoEvento c WHERE c.Activo=1 ORDER BY c.Orden,c.IDCatalogo"
        )
        rows = cur.fetchall()
        result = []
        for r in rows:
            cur.execute("SELECT CUIT FROM CatalogoEventoProveedor WHERE IDCatalogo=%s ORDER BY CUIT", (r["IDCatalogo"],))
            result.append({
                "id": str(r["IDCatalogo"]),
                "name": r["Nombre"],
                "type": r["Tipo"],
                "theme": r["Tematica"],
                "img": r["Imagen"],
                "guests": r["CantInvitados"],
                "price": float(r["PrecioEstimado"]),
                "services": [str(x["CUIT"]) for x in cur.fetchall()],
                "desc": r["Descripcion"] or "",
            })
        return result


@app.get("/api/fechas-no-disponibles")
def unavailable_dates():
    # Ya no bloqueamos un día completo porque exista otro evento: la disponibilidad
    # se determina por proveedor y, si corresponde, por salón.
    return []


@app.get("/api/salones")
def get_salons(
    fecha: str,
    cantidad: int = 1,
    excludeEventId: int | None = None,
):
    event_date = parse_date(fecha, "fecha")

    with db_conn() as conn:
        cur = conn.cursor()

        cur.execute(
            "SELECT IDSalon,Nombre,Direccion,Capacidad,Descripcion "
            "FROM Salon "
            "WHERE Activo=1 "
            "AND Capacidad >= %s "
            "ORDER BY Capacidad,Nombre",
            (max(1, cantidad),),
        )

        result = []

        for salon in cur.fetchall():
            salon_id = salon["IDSalon"]

            # Bloqueo colocado manualmente por admin
            cur.execute(
                "SELECT 1 "
                "FROM DisponibilidadSalon "
                "WHERE IDSalon=%s AND Fecha=%s",
                (
                    salon_id,
                    event_date,
                ),
            )

            admin_blocked = cur.fetchone() is not None

            # Evento reservado
            if excludeEventId:
                cur.execute(
                    "SELECT 1 FROM Evento "
                    "WHERE IDSalon=%s "
                    "AND FechaEvento=%s "
                    "AND Estado<>'CANCELADO' "
                    "AND IDEvento<>%s",
                    (
                        salon_id,
                        event_date,
                        excludeEventId,
                    ),
                )
            else:
                cur.execute(
                    "SELECT 1 FROM Evento "
                    "WHERE IDSalon=%s "
                    "AND FechaEvento=%s "
                    "AND Estado<>'CANCELADO'",
                    (
                        salon_id,
                        event_date,
                    ),
                )

            event_reserved = cur.fetchone() is not None

            available = (
                not admin_blocked
                and not event_reserved
            )

            result.append({
                "id": salon_id,
                "name": salon["Nombre"],
                "address": salon["Direccion"],
                "capacity": salon["Capacidad"],
                "desc": salon["Descripcion"] or "",
                "available": available,
            })

        return result


@app.get("/api/disponibilidad-proveedores")
def provider_public_availability(cuits: str = "", fecha: str | None = None):
    event_date = parse_date(fecha, "fecha") if fecha else None
    provider_ids = []
    for raw in (cuits or "").split(","):
        raw = raw.strip()
        if raw:
            if not raw.isdigit():
                api_error("La lista de proveedores no es válida.", 422, "cuits")
            provider_ids.append(int(raw))
    if not provider_ids:
        return {"date": event_date.isoformat() if event_date else None, "providers": {}, "unavailableDates": {}}
    with db_conn() as conn:
        cur = conn.cursor()
        placeholders = ",".join(["%s"] * len(provider_ids))
        unavailable = {str(cuit): [] for cuit in provider_ids}
        cur.execute(f"SELECT CUIT,Fecha FROM DisponibilidadProveedor WHERE Fecha>=CURDATE() AND CUIT IN ({placeholders}) ORDER BY Fecha", provider_ids)
        for r in cur.fetchall(): unavailable[str(r["CUIT"])].append(r["Fecha"].isoformat())
        cur.execute(
            f"SELECT DISTINCT ep.CUIT,e.FechaEvento FROM Evento_Proveedor ep JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT "
            f"WHERE e.Estado<>'CANCELADO' AND e.FechaEvento>=CURDATE() AND ep.CUIT IN ({placeholders}) ORDER BY e.FechaEvento",
            provider_ids,
        )
        for r in cur.fetchall():
            key=str(r["CUIT"]); iso=r["FechaEvento"].isoformat()
            if iso not in unavailable[key]: unavailable[key].append(iso)
        out = {}
        if event_date:
            blocked = set(provider_conflicts(cur, provider_ids, event_date))
            for cuit in provider_ids:
                out[str(cuit)] = {"available": cuit not in blocked, "alternatives": provider_alternatives(cur, cuit, event_date) if cuit in blocked else []}
        return {"date": event_date.isoformat() if event_date else None, "providers": out, "unavailableDates": unavailable}


@app.get("/api/comentarios")
def get_comments():
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT c.IDComentario,c.Usuario,c.Descripcion,c.Puntuacion,c.Fecha,u.Nombre "
            "FROM Comentarios c JOIN Usuario u ON u.DNIoCUIT=c.Usuario ORDER BY c.Fecha DESC"
        )
        comments = cur.fetchall()
        result = []
        for c in comments:
            cur.execute("SELECT CUIT,Puntuacion FROM ComentarioProveedor WHERE IDComentario=%s AND Usuario=%s", (c["IDComentario"], c["Usuario"]))
            ratings = {str(r["CUIT"]): float(r["Puntuacion"]) for r in cur.fetchall()}
            result.append({
                "id": c["IDComentario"],
                "user": c["Nombre"],
                "serviceRating": float(c["Puntuacion"]),
                "providerRatings": ratings,
                "text": c["Descripcion"],
                "date": month_label(c["Fecha"]),
            })
        return result


# ---------------------------------------------------------------------------
# EVENTS / REQUESTS
# ---------------------------------------------------------------------------

@app.post("/api/solicitudes")
async def submit_request(
    tipoEvento: str = Form(...),
    cantidadPersonas: str | None = Form(None),
    tematica: str = Form(""),
    servicios: str = Form("[]"),
    quiereFotografia: bool = Form(False),
    fechaEvento: str = Form(...),
    usaSalonArkenas: bool = Form(False),
    fechaVisitaSalon: str | None = Form(None),
    direccionEvento: str | None = Form(None),
    salonId: str | None = Form(None),
    catalogoBaseId: str | None = Form(None),
    montoSena: str = Form(...),
    metodoPago: str = Form(...),
    fotosReferencia: list[UploadFile] | None = File(None),
    identity=Depends(current_identity),
):
    user_id = get_client(identity)
    event_date = parse_date(fechaEvento, "fecha")
    if event_date <= date.today():
        api_error("La fecha del evento debe ser futura.", 422, "fecha")
    try:
        deposit_amount = float(montoSena)
    except (TypeError, ValueError):
        api_error("Ingresá un importe de seña válido.", 422, "montoSena")
    if deposit_amount <= 0 or deposit_amount > 999999999:
        api_error("El importe de la seña debe ser mayor a cero.", 422, "montoSena")
    payment_method = metodoPago.strip().upper()
    if payment_method not in {"EFECTIVO", "TARJETA"}:
        api_error("Elegí un medio de pago válido.", 422, "metodoPago")
    if cantidadPersonas in (None, "", "null"):
        api_error("Ingresá la cantidad de invitados.", 422, "cantidadPersonas")
    try:
        qty = int(cantidadPersonas)
    except (TypeError, ValueError):
        api_error("La cantidad de personas no es válida.", 422, "cantidadPersonas")
    if qty < 1:
        api_error("La cantidad de personas debe ser mayor a cero.", 422, "cantidadPersonas")
    if not tipoEvento:
        api_error("Elegí el tipo de evento.", 422, "tipo")
    if fotosReferencia and len(fotosReferencia) > MAX_EVENT_PHOTOS:
        api_error(f"Podés adjuntar hasta {MAX_EVENT_PHOTOS} fotos.", 422, "fotosReferencia")
    try:
        service_items = json.loads(servicios or "[]")
    except json.JSONDecodeError:
        api_error("La selección de servicios no es válida.", 422, "servicios")
    if not isinstance(service_items, list):
        api_error("La selección de servicios no es válida.", 422, "servicios")
    if not service_items:
        api_error("Elegí al menos un proveedor o servicio para el evento.", 422, "servicios")

    if usaSalonArkenas:
        if not salonId:
            api_error("Elegí un salón disponible de Arkenas.", 422, "salonId")
        with db_conn() as conn:
            cur = conn.cursor()
            cur.execute("SELECT * FROM Salon WHERE IDSalon=%s AND Activo=1", (int(salonId),))
            salon = cur.fetchone()
            if not salon:
                api_error("El salón seleccionado no existe.", 422, "salonId")
            if qty and salon["Capacidad"] < qty:
                api_error("El salón seleccionado no tiene capacidad suficiente.", 422, "salonId")
            cur.execute(
                "SELECT 1 FROM DisponibilidadSalon "
                "WHERE IDSalon=%s AND Fecha=%s",
                (
                    salon["IDSalon"],
                    event_date,
                ),
            )

            if cur.fetchone():
                api_error(
                    "Ese salón no está disponible para la fecha elegida.",
                    409,
                    "salonId",
                )
            cur.execute("SELECT 1 FROM Evento WHERE IDSalon=%s AND FechaEvento=%s AND Estado <> 'CANCELADO'", (salon["IDSalon"], event_date))
            if cur.fetchone():
                api_error("Ese salón ya no está disponible para la fecha elegida.", 409, "salonId")
            address = salon["Direccion"]
            visit_date = None
    else:
        if not (direccionEvento or "").strip():
            api_error("Ingresá la dirección donde se realizará el evento.", 422, "direccionEvento")
        if not fechaVisitaSalon:
            api_error("Elegí una fecha previa para la reunión en la locación.", 422, "fechaVisitaSalon")
        visit_date = parse_date(fechaVisitaSalon, "fechaVisitaSalon")
        if not date.today() < visit_date < event_date:
            api_error("La fecha de la reunión debe ser futura y anterior al evento.", 422, "fechaVisitaSalon")
        address = direccionEvento.strip()
        salon = None

    if fechaVisitaSalon and not usaSalonArkenas:
        visit_date = parse_date(fechaVisitaSalon, "fechaVisitaSalon")
    if catalogoBaseId not in (None, "", "null", "0"):
        try:
            base_id = int(catalogoBaseId)
        except ValueError:
            api_error("El paquete de catálogo no es válido.", 422, "catalogoBaseId")
        if base_id <= 0:
            api_error("El paquete de catálogo no es válido.", 422, "catalogoBaseId")
    else:
        base_id = None

    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM TipoEvento WHERE Codigo=%s AND Activo=1", (tipoEvento,))
        if not cur.fetchone():
            api_error("El tipo de evento no existe.", 422, "tipo")
        if base_id:
            cur.execute("SELECT 1 FROM CatalogoEvento WHERE IDCatalogo=%s AND Activo=1", (base_id,))
            if not cur.fetchone():
                api_error("El paquete del catálogo no existe.", 422, "catalogoBaseId")
        provider_ids = []
        for item in service_items:
            pid = str(item.get("proveedorId", "")).strip()
            if not pid.isdigit():
                api_error("Hay un proveedor seleccionado que no es válido.", 422, "servicios")
            provider_ids.append(int(pid))
        if len(provider_ids) != len(set(provider_ids)):
            api_error("No podés seleccionar el mismo proveedor dos veces.", 422, "servicios")
        if provider_ids:
            placeholders = ",".join(["%s"] * len(provider_ids))
            cur.execute(f"SELECT CUIT FROM Proveedor WHERE Activo=1 AND CUIT IN ({placeholders})", provider_ids)
            existing = {int(r["CUIT"]) for r in cur.fetchall()}
            if set(provider_ids) != existing:
                api_error("Hay un proveedor seleccionado que no está disponible.", 422, "servicios")
        conflicts = provider_conflicts(cur, provider_ids, event_date)
        if conflicts:
            cur.execute(f"SELECT CUIT,Nombre FROM Proveedor WHERE CUIT IN ({','.join(['%s'] * len(conflicts))})", conflicts)
            names = ", ".join(r["Nombre"] for r in cur.fetchall())
            api_error(f"La fecha elegida no está disponible para: {names}. Elegí otra fecha o un proveedor sugerido.", 409, "fecha")

        estimated_total, minimum_deposit = minimum_deposit_for(cur, tipoEvento, qty, base_id)
        if minimum_deposit > 0 and deposit_amount + 0.001 < minimum_deposit:
            api_error(
                f"La seña mínima es el 20% del presupuesto estimado: ${minimum_deposit:,.0f}.",
                422,
                "montoSena",
            )

        # Prevent two events by the same client on the same date.
        cur.execute("SELECT 1 FROM Evento WHERE DNIoCUIT=%s AND FechaEvento=%s AND Estado <> 'CANCELADO'", (user_id, event_date))
        if cur.fetchone():
            api_error("Ya tenés una solicitud para esa fecha.", 409, "fecha")
        descripcion = (tematica or "").strip() or "Solicitud de evento generada desde Arkenas."
        cur.execute(
            "INSERT INTO Evento (Direccion,FechaRevision,FechaEvento,FechaVisita,CantInvitados,Tipo,Tema,Descripcion,DNIoCUIT,UsaSalonArkenas,IDSalon,FotografiaSolicitada,IDCatalogoBase) "
            "VALUES (%s,NULL,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (address, event_date, visit_date, qty, tipoEvento, (tematica or "").strip(), descripcion, user_id, int(usaSalonArkenas), salon["IDSalon"] if salon else None, int(quiereFotografia), base_id),
        )
        event_id = cur.lastrowid
        for item in service_items:
            provider_id = int(item["proveedorId"])
            cur.execute(
                "INSERT INTO Evento_Proveedor (FechaRealizacion,Observaciones,IDEvento,DNIoCUIT,CUIT) VALUES (%s,%s,%s,%s,%s)",
                (event_date, str(item.get("observaciones", ""))[:255], event_id, user_id, provider_id),
            )
            detail = item.get("detalle") or {}
            cur.execute(
                "INSERT INTO EventoProveedorDetalle (IDEvento,DNIoCUIT,CUIT,Detalle) VALUES (%s,%s,%s,%s)",
                (event_id, user_id, provider_id, json.dumps(detail, ensure_ascii=False)),
            )
        if fotosReferencia:
            folder = f"events/{event_id}_{user_id}"
            for idx, upload in enumerate(fotosReferencia, 1):
                path = save_upload(upload, folder, f"ref_{idx}")
                cur.execute("INSERT INTO FotosEvento (Foto,IDEvento,Usuario) VALUES (%s,%s,%s)", (path, event_id, user_id))
        cur.execute(
            "INSERT INTO PagoSena (IDEvento,Usuario,Monto,Metodo,Estado) VALUES (%s,%s,%s,%s,'CONFIRMADO')",
            (event_id, user_id, deposit_amount, payment_method),
        )
    return {
        "id": event_id,
        "ok": True,
        "presupuestoEstimado": estimated_total,
        "senaMinima": minimum_deposit,
        "sena": {"monto": deposit_amount, "metodo": payment_method},
    }


@app.get("/api/mis-eventos")
def my_events(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT e.IDEvento,e.FechaEvento,e.FechaVisita,e.Direccion,e.CantInvitados,e.Tipo,e.Tema,e.Descripcion,e.Estado,e.UsaSalonArkenas,e.IDSalon,e.IDCatalogoBase,s.Nombre salon "
            "FROM Evento e LEFT JOIN Salon s ON s.IDSalon=e.IDSalon WHERE e.DNIoCUIT=%s ORDER BY e.FechaEvento DESC",
            (user_id,),
        )
        events = []
        for e in cur.fetchall():
            cur.execute(
                "SELECT p.CUIT,p.Nombre,p.Categoria,ep.Observaciones,d.Detalle FROM Evento_Proveedor ep "
                "JOIN Proveedor p ON p.CUIT=ep.CUIT "
                "LEFT JOIN EventoProveedorDetalle d ON d.IDEvento=ep.IDEvento AND d.DNIoCUIT=ep.DNIoCUIT AND d.CUIT=ep.CUIT "
                "WHERE ep.IDEvento=%s AND ep.DNIoCUIT=%s ORDER BY p.Nombre",
                (e["IDEvento"], user_id),
            )
            providers = []
            for r in cur.fetchall():
                try:
                    detail = json.loads(r["Detalle"] or "{}")
                except (TypeError, json.JSONDecodeError):
                    detail = {}
                providers.append({"cuit": r["CUIT"], "id": str(r["CUIT"]), "name": r["Nombre"], "category": r["Categoria"], "observaciones": r["Observaciones"], "detail": detail})
            cur.execute("SELECT Monto,Metodo,Estado,Fecha FROM PagoSena WHERE IDEvento=%s AND Usuario=%s LIMIT 1", (e["IDEvento"], user_id))
            payment = cur.fetchone()
            days_until = (e["FechaEvento"] - date.today()).days
            active_future = e["Estado"] not in {"CANCELADO", "REALIZADO"} and e["FechaEvento"] >= date.today()
            editable = active_future and days_until >= 10
            cancellable = active_future and days_until >= 10
            cur.execute("SELECT PrecioEstimado FROM CatalogoEvento c JOIN Evento ev ON ev.IDCatalogoBase=c.IDCatalogo WHERE ev.IDEvento=%s AND ev.DNIoCUIT=%s", (e["IDEvento"], user_id))
            cat_price = cur.fetchone()
            estimated_total, minimum_deposit = minimum_deposit_for(
                cur, e["Tipo"], e["CantInvitados"] or 1, e["IDCatalogoBase"]
            )
            events.append({
                "id": e["IDEvento"],
                "date": e["FechaEvento"].isoformat(),
                "visitDate": e["FechaVisita"].isoformat() if e["FechaVisita"] else None,
                "address": e["Direccion"],
                "guests": e["CantInvitados"],
                "type": e["Tipo"],
                "theme": e["Tema"] or "",
                "description": e["Descripcion"],
                "status": e["Estado"],
                "usesArkenasSalon": bool(e["UsaSalonArkenas"]),
                "salon": ({"id": e["IDSalon"], "name": e["salon"]} if e["IDSalon"] else None),
                "providers": providers,
                "daysUntil": days_until,
                "canEdit": editable,
                "canCancel": cancellable,
                "cancelReason": ("La cancelación requiere al menos 10 días de anticipación." if active_future and not cancellable else None),
                "catalogPrice": float(cat_price["PrecioEstimado"]) if cat_price else None,
                "estimatedTotal": estimated_total,
                "minimumDeposit": minimum_deposit,
                "payment": ({"paid": True, "amount": float(payment["Monto"]), "method": payment["Metodo"], "status": payment["Estado"], "date": payment["Fecha"].isoformat()} if payment else {"paid": False}),
            })
        return events


class EventUpdateIn(BaseModel):
    fechaEvento: str = Field(..., min_length=10, max_length=10)
    usaSalonArkenas: bool = False
    salonId: int | None = None
    direccionEvento: str | None = None
    fechaVisitaSalon: str | None = None
    servicios: list[dict] = Field(default_factory=list)


@app.put("/api/mis-eventos/{event_id}")
def update_event(event_id: int, payload: EventUpdateIn, identity=Depends(current_identity)):
    user_id = get_client(identity)
    event_date = parse_date(payload.fechaEvento, "fechaEvento")
    if event_date <= date.today():
        api_error("La fecha del evento debe ser futura.", 422, "fechaEvento")

    visit_date = None
    address = None
    salon_id = None
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Evento WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
        event = cur.fetchone()
        if not event:
            api_error("Evento no encontrado.", 404)
        if event["Estado"] in {"CANCELADO", "REALIZADO"}:
            api_error("Este evento ya no se puede modificar.", 409)
        if (event["FechaEvento"] - date.today()).days < 10:
            api_error("Solo podés modificar un evento con al menos 10 días de anticipación.", 409)
        if not payload.servicios:
            api_error("El evento debe conservar al menos un proveedor o servicio.", 422, "servicios")

        if payload.usaSalonArkenas:
            if not payload.salonId:
                api_error("Elegí un salón disponible de Arkenas.", 422, "salonId")
            cur.execute("SELECT * FROM Salon WHERE IDSalon=%s AND Activo=1", (payload.salonId,))
            salon = cur.fetchone()
            if not salon:
                api_error("El salón seleccionado no existe.", 422, "salonId")
            if event["CantInvitados"] and salon["Capacidad"] < event["CantInvitados"]:
                api_error("El salón seleccionado no tiene capacidad suficiente.", 422, "salonId")
            cur.execute("SELECT 1 FROM Evento WHERE IDSalon=%s AND FechaEvento=%s AND Estado <> 'CANCELADO' AND IDEvento<>%s", (payload.salonId, event_date, event_id))
            if cur.fetchone():
                api_error("Ese salón ya no está disponible para la fecha elegida.", 409, "salonId")
            address = salon["Direccion"]
            salon_id = salon["IDSalon"]
        else:
            address = (payload.direccionEvento or "").strip()
            if not address:
                api_error("Ingresá la dirección donde se realizará el evento.", 422, "direccionEvento")
            if not payload.fechaVisitaSalon:
                api_error("Elegí una fecha previa para la reunión en la locación.", 422, "fechaVisitaSalon")
            visit_date = parse_date(payload.fechaVisitaSalon, "fechaVisitaSalon")
            if not date.today() < visit_date < event_date:
                api_error("La fecha de la reunión debe ser futura y anterior al evento.", 422, "fechaVisitaSalon")

        cur.execute("SELECT 1 FROM Evento WHERE DNIoCUIT=%s AND FechaEvento=%s AND Estado <> 'CANCELADO' AND IDEvento<>%s", (user_id, event_date, event_id))
        if cur.fetchone():
            api_error("Ya tenés otro evento para esa fecha.", 409, "fechaEvento")

        provider_ids = []
        for item in payload.servicios:
            pid = str(item.get("proveedorId", "")).strip()
            if not pid.isdigit():
                api_error("Hay un proveedor seleccionado que no es válido.", 422, "servicios")
            provider_ids.append(int(pid))
        if len(provider_ids) != len(set(provider_ids)):
            api_error("No podés seleccionar el mismo proveedor dos veces.", 422, "servicios")
        conflicts = provider_conflicts(cur, provider_ids, event_date, exclude_event_id=event_id)
        if conflicts:
            cur.execute(f"SELECT Nombre FROM Proveedor WHERE CUIT IN ({','.join(['%s'] * len(conflicts))})", conflicts)
            api_error("La nueva fecha no está disponible para: " + ", ".join(r["Nombre"] for r in cur.fetchall()), 409, "fechaEvento")
        if provider_ids:
            placeholders = ",".join(["%s"] * len(provider_ids))
            cur.execute(f"SELECT CUIT FROM Proveedor WHERE Activo=1 AND CUIT IN ({placeholders})", provider_ids)
            existing = {int(r["CUIT"]) for r in cur.fetchall()}
            if existing != set(provider_ids):
                api_error("Hay un proveedor seleccionado que no está disponible.", 422, "servicios")

        cur.execute("UPDATE Evento SET FechaEvento=%s,FechaVisita=%s,Direccion=%s,UsaSalonArkenas=%s,IDSalon=%s WHERE IDEvento=%s AND DNIoCUIT=%s", (event_date, visit_date, address, int(payload.usaSalonArkenas), salon_id, event_id, user_id))
        cur.execute("DELETE FROM Evento_Proveedor WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
        cur.execute("DELETE FROM EventoProveedorDetalle WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
        for item in payload.servicios:
            provider_id = int(item["proveedorId"])
            cur.execute("INSERT INTO Evento_Proveedor (FechaRealizacion,Observaciones,IDEvento,DNIoCUIT,CUIT) VALUES (%s,%s,%s,%s,%s)", (event_date, str(item.get("observaciones", ""))[:255], event_id, user_id, provider_id))
            cur.execute("INSERT INTO EventoProveedorDetalle (IDEvento,DNIoCUIT,CUIT,Detalle) VALUES (%s,%s,%s,%s)", (event_id, user_id, provider_id, json.dumps(item.get("detalle") or {}, ensure_ascii=False)))
    return {"ok": True, "id": event_id}


@app.post("/api/mis-eventos/{event_id}/cancelar")
def cancel_event(event_id: int, identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT FechaEvento,Estado FROM Evento WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
        event = cur.fetchone()
        if not event:
            api_error("Evento no encontrado.", 404)
        if event["Estado"] == "CANCELADO":
            api_error("El evento ya está cancelado.", 409)
        days_until = (event["FechaEvento"] - date.today()).days
        if days_until < 10:
            api_error("Solo podés cancelar un evento con al menos 10 días de anticipación.", 409)
        cur.execute("UPDATE Evento SET Estado='CANCELADO' WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
    return {"ok": True, "id": event_id}


class DepositIn(BaseModel):
    monto: float = Field(gt=0, le=999999999)
    metodo: str


@app.post("/api/mis-eventos/{event_id}/sena")
def pay_deposit(event_id: int, payload: DepositIn, identity=Depends(current_identity)):
    user_id = get_client(identity)
    metodo = payload.metodo.strip().upper()
    if metodo not in {"EFECTIVO", "TARJETA"}:
        api_error("Elegí un medio de pago válido: efectivo o tarjeta.", 422, "metodo")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT IDEvento,FechaEvento,Estado,CantInvitados,Tipo,IDCatalogoBase FROM Evento WHERE IDEvento=%s AND DNIoCUIT=%s", (event_id, user_id))
        event = cur.fetchone()
        if not event:
            api_error("Evento no encontrado.", 404)
        if event["Estado"] == "CANCELADO":
            api_error("No podés pagar la seña de un evento cancelado.", 409)
        estimated_total, minimum_deposit = minimum_deposit_for(
            cur, event["Tipo"], event["CantInvitados"] or 1, event["IDCatalogoBase"]
        )
        if minimum_deposit > 0 and payload.monto + 0.001 < minimum_deposit:
            api_error(
                f"La seña mínima es el 20% del presupuesto estimado: ${minimum_deposit:,.0f}.",
                422,
                "monto",
            )
        cur.execute("SELECT IDPago FROM PagoSena WHERE IDEvento=%s AND Usuario=%s", (event_id, user_id))
        if cur.fetchone():
            api_error("La seña de este evento ya fue registrada.", 409)
        cur.execute("INSERT INTO PagoSena (IDEvento,Usuario,Monto,Metodo,Estado) VALUES (%s,%s,%s,%s,'CONFIRMADO')", (event_id, user_id, payload.monto, metodo))
        pago_id = cur.lastrowid
    return {
        "ok": True,
        "id": pago_id,
        "metodo": metodo,
        "monto": payload.monto,
        "presupuestoEstimado": estimated_total,
        "senaMinima": minimum_deposit,
    }



# ---------------------------------------------------------------------------
# COMMENTS
# ---------------------------------------------------------------------------

class CommentIn(BaseModel):
    serviceRating: float
    providerRatings: dict[str, float] = Field(default_factory=dict)
    text: str = Field(min_length=10, max_length=500)


@app.post("/api/comentarios")
def post_comment(payload: CommentIn, identity=Depends(current_identity)):
    user_id = get_client(identity)
    if not 1 <= payload.serviceRating <= 5:
        api_error("La puntuación debe estar entre 1 y 5.", 422, "serviceRating")
    for rating in payload.providerRatings.values():
        if not 1 <= rating <= 5:
            api_error("Las puntuaciones de proveedores deben estar entre 1 y 5.", 422, "providerRatings")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT Nombre FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (user_id,))
        current_user = cur.fetchone()
        if not current_user:
            api_error("La cuenta no existe.", 404)
        validated = []
        for provider_id, rating in payload.providerRatings.items():
            try:
                cuit = int(provider_id)
            except ValueError:
                api_error("Hay una puntuación asociada a un proveedor inválido.", 422, "providerRatings")
            cur.execute(
                "SELECT 1 FROM Evento_Proveedor ep JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT WHERE e.DNIoCUIT=%s AND ep.CUIT=%s AND e.Estado <> 'CANCELADO' AND e.FechaEvento < CURDATE() LIMIT 1",
                (user_id, cuit),
            )
            if not cur.fetchone():
                api_error("Solo podés calificar proveedores que hayan participado en un evento ya finalizado.", 403, "providerRatings")
            validated.append((cuit, float(rating)))
        cur.execute("INSERT INTO Comentarios (Descripcion,Puntuacion,Usuario) VALUES (%s,%s,%s)", (payload.text.strip(), payload.serviceRating, user_id))
        comment_id = cur.lastrowid
        for cuit, rating in validated:
            cur.execute("INSERT INTO ComentarioProveedor (IDComentario,Usuario,CUIT,Puntuacion) VALUES (%s,%s,%s,%s)", (comment_id, user_id, cuit, rating))
    return {
        "id": comment_id,
        "user": current_user["Nombre"],
        "serviceRating": float(payload.serviceRating),
        "providerRatings": {str(cuit): rating for cuit, rating in validated},
        "text": payload.text.strip(),
        "date": month_label(datetime.now()),
    }


# ---------------------------------------------------------------------------
# SUGGESTIONS + SUPPORT CHAT
# ---------------------------------------------------------------------------

@app.post("/api/sugerencias")
async def create_suggestion(
    descripcion: str = Form(...),
    fotos: list[UploadFile] | None = File(None),
    identity=Depends(current_identity),
):
    user_id = get_client(identity)
    if len(descripcion.strip()) < 10:
        api_error("La descripción es obligatoria y debe tener al menos 10 caracteres.", 422, "descripcion")
    if fotos and len(fotos) > MAX_EVENT_PHOTOS:
        api_error(f"Podés adjuntar hasta {MAX_EVENT_PHOTOS} fotos.", 422, "fotos")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("INSERT INTO Sugerencias (Usuario,Descripcion) VALUES (%s,%s)", (user_id, descripcion.strip()))
        suggestion_id = cur.lastrowid
        if fotos:
            folder = f"sugerencias/{suggestion_id}"
            for idx, upload in enumerate(fotos, 1):
                path = save_upload(upload, folder, f"ref_{idx}")
                cur.execute("INSERT INTO SugerenciaFoto (IDSugerencia,Foto) VALUES (%s,%s)", (suggestion_id, path))
    return {"ok": True, "id": suggestion_id}


def get_or_create_chat(conn, user_id: int):
    cur = conn.cursor()
    close_stale_chats(conn)
    cur.execute("SELECT * FROM ChatSoporte WHERE Usuario=%s AND Estado='ACTIVO' ORDER BY IDChat DESC LIMIT 1", (user_id,))
    chat = cur.fetchone()
    if chat:
        return chat
    cur.execute("INSERT INTO ChatSoporte (Usuario) VALUES (%s)", (user_id,))
    chat_id = cur.lastrowid
    cur.execute("INSERT INTO MensajeSoporte (IDChat,RemitenteTipo,Texto) VALUES (%s,'SOPORTE',%s)", (chat_id, "¡Hola! Somos el equipo de Arkenas. Contanos qué querés festejar, cuántas personas serían y para cuándo, y te ayudamos."))
    cur.execute("SELECT * FROM ChatSoporte WHERE IDChat=%s", (chat_id,))
    return cur.fetchone()


@app.get("/api/soporte/chat")
def get_chat(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        chat = get_or_create_chat(conn, user_id)
        cur = conn.cursor()
        cur.execute("SELECT IDMensaje,RemitenteTipo,Texto,Fecha FROM MensajeSoporte WHERE IDChat=%s ORDER BY Fecha,IDMensaje", (chat["IDChat"],))
        return {
            "id": chat["IDChat"],
            "status": chat["Estado"],
            "messages": [
                {"id": r["IDMensaje"], "from": "me" if r["RemitenteTipo"] == "CLIENTE" else "admin", "text": r["Texto"], "date": r["Fecha"].isoformat()}
                for r in cur.fetchall()
            ],
        }


class MessageIn(BaseModel):
    mensaje: str = Field(min_length=1, max_length=2000)


@app.post("/api/consultas")
def send_consulta(payload: MessageIn, identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        chat = get_or_create_chat(conn, user_id)
        if chat["Estado"] != "ACTIVO":
            api_error("El chat ya fue cerrado. Abrí una nueva conversación.", 409)
        cur = conn.cursor()
        cur.execute("INSERT INTO MensajeSoporte (IDChat,RemitenteTipo,Texto) VALUES (%s,'CLIENTE',%s)", (chat["IDChat"], payload.mensaje.strip()))
        cur.execute("UPDATE ChatSoporte SET UltimaActividad=NOW() WHERE IDChat=%s", (chat["IDChat"],))
    return {"ok": True, "chatId": chat["IDChat"]}


@app.post("/api/soporte/cerrar")
def close_chat(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("UPDATE ChatSoporte SET Estado='CERRADO',FechaCierre=NOW() WHERE Usuario=%s AND Estado='ACTIVO'", (user_id,))
    return {"ok": True}


# ---------------------------------------------------------------------------
# ACCOUNT + REPORTING PROVIDERS
# ---------------------------------------------------------------------------

@app.get("/api/cuenta")
def get_account(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT DNIoCUIT,Correo,Nombre,Telefono,FechaAlta FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (user_id,))
        user = cur.fetchone()
        if not user:
            api_error("La cuenta no existe.", 404)
    return {"dni": str(user["DNIoCUIT"]), "correo": user["Correo"], "nombre": user["Nombre"], "telefono": user["Telefono"] or "", "fechaAlta": user["FechaAlta"].date().isoformat()}


class AccountUpdateIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=45)
    correo: str = Field(min_length=5, max_length=90)
    telefono: str = Field(min_length=8, max_length=30)
    passwordActual: str | None = None
    passwordNueva: str | None = Field(default=None, min_length=8, max_length=120)


@app.put("/api/cuenta")
def update_account(payload: AccountUpdateIn, identity=Depends(current_identity)):
    user_id = get_client(identity)
    correo = payload.correo.strip()
    if "@" not in correo:
        api_error("Ingresá un correo electrónico válido.", 422, "correo")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (user_id,))
        user = cur.fetchone()
        if not user:
            api_error("La cuenta no existe.", 404)
        cur.execute("SELECT DNIoCUIT FROM Usuario WHERE LOWER(Correo)=LOWER(%s) AND DNIoCUIT<>%s", (correo, user_id))
        if cur.fetchone():
            api_error("Ese correo ya está en uso.", 409, "correo")
        password_hash = user["Contrasena"]
        if payload.passwordNueva:
            if not payload.passwordActual or not verify_password(payload.passwordActual, user["Contrasena"]):
                api_error("La contraseña actual no es correcta.", 422, "passwordActual")
            password_hash = hash_password(payload.passwordNueva)
        cur.execute(
            "UPDATE Usuario SET Nombre=%s,Correo=%s,Telefono=%s,Contrasena=%s WHERE DNIoCUIT=%s",
            (payload.nombre.strip(), correo, payload.telefono.strip(), password_hash, user_id),
        )
    return {"ok": True, "dni": str(user_id), "nombre": payload.nombre.strip(), "correo": correo, "telefono": payload.telefono.strip()}


def delete_block_reason(conn, user_id: int):
    cur = conn.cursor()
    cur.execute(
        "SELECT IDEvento,FechaEvento,Tipo FROM Evento WHERE DNIoCUIT=%s AND Estado <> 'CANCELADO' "
        "AND FechaEvento BETWEEN CURDATE() AND DATE_ADD(CURDATE(),INTERVAL 7 DAY) ORDER BY FechaEvento LIMIT 1",
        (user_id,),
    )
    row = cur.fetchone()
    if row:
        return f"No podés eliminar la cuenta porque tenés reservado un evento para el {row['FechaEvento'].strftime('%d/%m/%Y')}, dentro de los próximos 7 días."
    return None


@app.get("/api/cuenta/puede-eliminar")
def can_delete_account(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        reason = delete_block_reason(conn, user_id)
    return {"canDelete": reason is None, "reason": reason}


@app.delete("/api/cuenta")
def delete_account(identity=Depends(current_identity)):
    user_id = get_client(identity)
    with db_conn() as conn:
        reason = delete_block_reason(conn, user_id)
        if reason:
            api_error(reason, 409)
        cur = conn.cursor()
        cur.execute("SELECT Correo,Nombre FROM Usuario WHERE DNIoCUIT=%s", (user_id,))
        user = cur.fetchone()
        if not user:
            api_error("La cuenta no existe.", 404)
        cur.execute("INSERT INTO AuditoriaEliminacion (TipoCuenta,Identificacion,IDAdministrador,Motivo) VALUES ('CLIENTE',%s,NULL,%s)", (user_id, "Eliminación solicitada por el propio cliente."))
        cur.execute("SELECT IDEvento FROM Evento WHERE DNIoCUIT=%s", (user_id,))
        event_ids = [r["IDEvento"] for r in cur.fetchall()]
        if event_ids:
            marks = ",".join(["%s"] * len(event_ids))
            cur.execute(f"DELETE FROM FotosEvento WHERE Usuario=%s AND IDEvento IN ({marks})", [user_id, *event_ids])
            cur.execute(f"DELETE FROM Evento_Proveedor WHERE DNIoCUIT=%s AND IDEvento IN ({marks})", [user_id, *event_ids])
            cur.execute(f"DELETE FROM Evento WHERE DNIoCUIT=%s AND IDEvento IN ({marks})", [user_id, *event_ids])
        cur.execute("DELETE FROM Usuario WHERE DNIoCUIT=%s", (user_id,))
    sent = send_management_email(
        "Arkenas - Baja de cuenta de cliente",
        f"Se eliminó la cuenta de {user['Nombre']} ({user_id}, {user['Correo']}) por solicitud del propio cliente."
    )
    return {"ok": True, "emailSent": sent}


@app.post("/api/mis-eventos/{event_id}/reportes")
async def report_provider(
    event_id: int,
    proveedor: str = Form(...),
    descripcion: str = Form(...),
    foto: UploadFile = File(...),
    identity=Depends(current_identity),
):
    user_id = get_client(identity)
    try:
        cuit = int(proveedor)
    except ValueError:
        api_error("El proveedor indicado no es válido.", 422, "proveedor")
    if not descripcion.strip():
        api_error("El reporte necesita una descripción.", 422, "descripcion")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT e.FechaEvento,e.Estado FROM Evento e WHERE e.IDEvento=%s AND e.DNIoCUIT=%s", (event_id, user_id))
        event = cur.fetchone()
        if not event or event["Estado"] == "CANCELADO" or event["FechaEvento"] >= date.today():
            api_error("Solo podés reportar proveedores después de realizado el evento.", 403)
        cur.execute("SELECT 1 FROM Evento_Proveedor WHERE IDEvento=%s AND DNIoCUIT=%s AND CUIT=%s", (event_id, user_id, cuit))
        if not cur.fetchone():
            api_error("Solo podés reportar proveedores que participaron de tu evento.", 403)
        path = save_upload(foto, f"reportes/{event_id}_{user_id}", "prueba")
        cur.execute(
            "INSERT INTO Reportes (Descripcion,FotoPrueba,Usuario,Proveedor,IDEvento) VALUES (%s,%s,%s,%s,%s)",
            (descripcion.strip()[:500], path, user_id, cuit, event_id),
        )
        report_id = cur.lastrowid
    return {"ok": True, "id": report_id}


# ---------------------------------------------------------------------------
# PROVIDER PROFILE
# ---------------------------------------------------------------------------

@app.get("/api/proveedores/{cuit}")
def provider_detail(cuit: int, identity=Depends(current_identity)):
    if identity.get("role") not in {"proveedor", "admin", "cliente"}:
        api_error("Sin permisos.", 403)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT CUIT,Nombre,Categoria,DescProducto,Tint,ObsHint,Correo,UsuarioLogin,StockInicial FROM Proveedor WHERE CUIT=%s AND Activo=1", (cuit,))
        p = cur.fetchone()
        if not p:
            api_error("Proveedor no encontrado.", 404)
        cur.execute("SELECT ID,Foto,Titulo,Nota FROM FotosProveedor WHERE CUIT=%s ORDER BY ID", (cuit,))
        photos = [{"id": r["ID"], "title": r["Titulo"] or "Trabajo", "note": r["Nota"] or "", "img": r["Foto"]} for r in cur.fetchall()]
    return {"id": str(p["CUIT"]), "cuit": p["CUIT"], "name": p["Nombre"], "category": p["Categoria"], "desc": p["DescProducto"], "works": photos, "correo": p["Correo"] or "", "usuario": p["UsuarioLogin"] or "", "stockInicial": p["StockInicial"]}


class ProviderCalendarIn(BaseModel):
    fechasNoDisponibles: list[str] = Field(default_factory=list)


@app.get("/api/proveedores/{cuit}/calendario")
def provider_calendar(cuit: int, identity=Depends(current_identity)):
    actor_cuit = get_provider(identity)
    if actor_cuit != cuit:
        api_error("Solo podés consultar tu propio calendario.", 403)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT Fecha,Motivo FROM DisponibilidadProveedor WHERE CUIT=%s AND Fecha>=CURDATE() ORDER BY Fecha", (cuit,))
        blocked = [{"date": r["Fecha"].isoformat(), "reason": r["Motivo"] or "No disponible"} for r in cur.fetchall()]
        cur.execute(
            "SELECT e.IDEvento,e.FechaEvento,e.Tipo,e.Tema,e.CantInvitados,e.Estado,e.Direccion,e.IDSalon,"
            "u.Nombre AS ClienteNombre,s.Nombre AS SalonNombre FROM Evento_Proveedor ep "
            "JOIN Evento e ON e.IDEvento=ep.IDEvento AND e.DNIoCUIT=ep.DNIoCUIT "
            "JOIN Usuario u ON u.DNIoCUIT=e.DNIoCUIT "
            "LEFT JOIN Salon s ON s.IDSalon=e.IDSalon "
            "WHERE ep.CUIT=%s AND e.Estado<>'CANCELADO' AND e.FechaEvento>=CURDATE() ORDER BY e.FechaEvento,e.IDEvento",
            (cuit,),
        )
        events = [{
            "id": r["IDEvento"],
            "date": r["FechaEvento"].isoformat(),
            "type": r["Tipo"],
            "theme": r["Tema"] or "",
            "guests": r["CantInvitados"],
            "status": r["Estado"],
            "client": r["ClienteNombre"] or "Cliente",
            "location": r["SalonNombre"] or r["Direccion"] or "A confirmar",
            "usesArkenasSalon": bool(r["IDSalon"]),
        } for r in cur.fetchall()]
    return {"blocked": blocked, "events": events}


@app.put("/api/proveedores/{cuit}/calendario")
def update_provider_calendar(cuit: int, payload: ProviderCalendarIn, identity=Depends(current_identity)):
    actor_cuit = get_provider(identity)
    if actor_cuit != cuit:
        api_error("Solo podés editar tu propio calendario.", 403)
    dates = []
    for raw in payload.fechasNoDisponibles:
        parsed = parse_date(raw, "fechasNoDisponibles")
        if parsed >= date.today():
            dates.append(parsed)
    dates = sorted(set(dates))
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM DisponibilidadProveedor WHERE CUIT=%s AND Fecha>=CURDATE()", (cuit,))
        for d in dates:
            cur.execute("INSERT INTO DisponibilidadProveedor (CUIT,Fecha,Motivo) VALUES (%s,%s,%s)", (cuit, d, "Marcado como no disponible por el proveedor"))
    return {"ok": True, "fechasNoDisponibles": [d.isoformat() for d in dates]}


@app.put("/api/proveedores/{cuit}")
async def update_provider(
    cuit: int,
    nombre: str = Form(...),
    categoria: str = Form(...),
    correo: str = Form(""),
    stockInicial: int = Form(...),
    desc: str = Form(...),
    works: str = Form("[]"),
    fotos: list[UploadFile] | None = File(None),
    identity=Depends(current_identity),
):
    actor_cuit = get_provider(identity)
    if actor_cuit != cuit:
        api_error("Solo podés editar tu propio perfil.", 403)
    nombre = nombre.strip()
    categoria = categoria.strip()
    correo = correo.strip()
    desc = desc.strip()
    if len(nombre) < 2:
        api_error("Ingresá el nombre del proveedor.", 422, "nombre")
    if len(categoria) < 2:
        api_error("Ingresá la categoría o servicio.", 422, "categoria")
    if correo and "@" not in correo:
        api_error("Ingresá un correo electrónico válido.", 422, "correo")
    if stockInicial < 0:
        api_error("El stock/disponibilidad no puede ser negativo.", 422, "stockInicial")
    if len(desc) > 255:
        api_error("La descripción es demasiado larga.", 422, "desc")
    try:
        metadata = json.loads(works or "[]")
    except json.JSONDecodeError:
        api_error("Las fotos existentes no son válidas.", 422, "works")
    metadata = metadata if isinstance(metadata, list) else []
    if len(metadata) + len(fotos or []) > MAX_PROVIDER_PHOTOS:
        api_error(f"Podés tener hasta {MAX_PROVIDER_PHOTOS} fotos.", 422, "fotos")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM Proveedor WHERE CUIT=%s AND Activo=1", (cuit,))
        if not cur.fetchone():
            api_error("Proveedor no encontrado.", 404)
        if correo:
            cur.execute("SELECT CUIT FROM Proveedor WHERE LOWER(Correo)=LOWER(%s) AND CUIT<>%s", (correo, cuit))
            if cur.fetchone():
                api_error("Ese correo ya está usado por otro proveedor.", 409, "correo")
        cur.execute(
            "UPDATE Proveedor SET Nombre=%s,Categoria=%s,Correo=%s,StockInicial=%s,DescProducto=%s WHERE CUIT=%s",
            (nombre, categoria, correo or None, stockInicial, desc, cuit),
        )
        # Replace the gallery atomically, preserving the URLs of existing files.
        cur.execute("DELETE FROM FotosProveedor WHERE CUIT=%s", (cuit,))
        for item in metadata:
            img = str(item.get("img") or "")
            if not (img.startswith("/uploads/") or img.startswith("/Imagenes/")):
                continue
            cur.execute(
                "INSERT INTO FotosProveedor (Foto,CUIT,Titulo,Nota) VALUES (%s,%s,%s,%s)",
                (img, cuit, str(item.get("title") or "Trabajo")[:90], str(item.get("note") or "")[:90]),
            )
        for idx, upload in enumerate(fotos or [], 1):
            path = save_upload(upload, f"providers/{cuit}", f"work_{idx}")
            cur.execute(
                "INSERT INTO FotosProveedor (Foto,CUIT,Titulo,Nota) VALUES (%s,%s,%s,%s)",
                (path, cuit, Path(upload.filename or "Trabajo").stem[:90], "Nuevo trabajo"),
            )
        cur.execute("SELECT ID,Foto,Titulo,Nota FROM FotosProveedor WHERE CUIT=%s ORDER BY ID", (cuit,))
        saved_works = [
            {"id": r["ID"], "title": r["Titulo"] or "Trabajo", "note": r["Nota"] or "", "img": r["Foto"]}
            for r in cur.fetchall()
        ]
    return {
        "ok": True,
        "name": nombre,
        "category": categoria,
        "correo": correo,
        "stockInicial": stockInicial,
        "desc": desc,
        "works": saved_works,
    }


# ---------------------------------------------------------------------------
# ADMIN
# ---------------------------------------------------------------------------

@app.get("/api/admin/reportes")
def admin_reports(identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT r.IDReporte,r.Descripcion,r.FotoPrueba,r.Fecha,r.Estado,r.Usuario,r.Proveedor,r.IDEvento,u.Nombre usuarioNombre,u.Correo usuarioCorreo,p.Nombre proveedorNombre,p.CUIT "
            "FROM Reportes r JOIN Usuario u ON u.DNIoCUIT=r.Usuario JOIN Proveedor p ON p.CUIT=r.Proveedor ORDER BY r.Fecha DESC"
        )
        return [
            {"id": r["IDReporte"], "descripcion": r["Descripcion"], "foto": r["FotoPrueba"], "fecha": r["Fecha"].isoformat(), "estado": r["Estado"], "usuario": {"id": str(r["Usuario"]), "nombre": r["usuarioNombre"], "correo": r["usuarioCorreo"]}, "proveedor": {"cuit": str(r["CUIT"]), "nombre": r["proveedorNombre"]}, "eventId": r["IDEvento"]}
            for r in cur.fetchall()
        ]


class EvaluationIn(BaseModel):
    valido: bool
    justificacion: str = Field(min_length=5, max_length=1000)


@app.post("/api/admin/reportes/{report_id}/evaluacion")
def evaluate_report(report_id: int, payload: EvaluationIn, identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT r.*,u.Nombre usuarioNombre,u.Correo usuarioCorreo,p.Nombre proveedorNombre,p.CUIT FROM Reportes r "
            "JOIN Usuario u ON u.DNIoCUIT=r.Usuario JOIN Proveedor p ON p.CUIT=r.Proveedor WHERE r.IDReporte=%s",
            (report_id,),
        )
        report = cur.fetchone()
        if not report:
            api_error("Reporte no encontrado.", 404)
        cur.execute("SELECT 1 FROM EvaluacionReporte WHERE IDReporte=%s", (report_id,))
        if cur.fetchone():
            api_error("Este reporte ya fue evaluado.", 409)
        cur.execute(
            "INSERT INTO EvaluacionReporte (IDReporte,IDAdministrador,Valido,Justificacion) VALUES (%s,%s,%s,%s)",
            (report_id, admin_id, int(payload.valido), payload.justificacion.strip()),
        )
        cur.execute("UPDATE Reportes SET Estado=%s WHERE IDReporte=%s", ("VALIDO" if payload.valido else "NO_VALIDO", report_id))
    body = (
        f"Reporte #{report_id}\n\nUsuario: {report['Usuario']} - {report['usuarioNombre']} ({report['usuarioCorreo']})\n"
        f"Proveedor: {report['CUIT']} - {report['proveedorNombre']}\nEvento: #{report['IDEvento']}\n\n"
        f"Descripción:\n{report['Descripcion']}\n\nResultado: {'VÁLIDO' if payload.valido else 'NO VÁLIDO'}\n"
        f"Justificación del administrador:\n{payload.justificacion.strip()}\n"
    )
    sent = send_management_email("Arkenas - Evaluación de reporte", body)
    with db_conn() as conn:
        conn.cursor().execute("UPDATE EvaluacionReporte SET EmailEnviado=%s WHERE IDReporte=%s", (int(sent), report_id))
    return {"ok": True, "emailSent": sent}


@app.get("/api/admin/usuarios")
def admin_users(identity=Depends(require_role("admin"))):
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT DNIoCUIT,Nombre,Correo,Telefono,FechaAlta FROM Usuario WHERE Activo=1 ORDER BY Nombre")
        return [{"id": str(r["DNIoCUIT"]), "nombre": r["Nombre"], "correo": r["Correo"], "telefono": r["Telefono"] or "", "fechaAlta": r["FechaAlta"].isoformat()} for r in cur.fetchall()]


@app.get("/api/admin/proveedores")
def admin_providers(identity=Depends(require_role("admin"))):
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT CUIT,Nombre,Categoria,DescProducto,StockInicial,Correo,UsuarioLogin FROM Proveedor WHERE Activo=1 ORDER BY Nombre")
        return [{"id": str(r["CUIT"]), "cuit": r["CUIT"], "nombre": r["Nombre"], "categoria": r["Categoria"], "desc": r["DescProducto"], "stockInicial": r["StockInicial"], "correo": r["Correo"] or "", "usuario": r["UsuarioLogin"] or ""} for r in cur.fetchall()]


class AdminUserUpdateIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=45)
    correo: str = Field(min_length=5, max_length=90)
    telefono: str = Field(min_length=8, max_length=30)


@app.put("/api/admin/usuarios/{target_id}")
def admin_update_user(target_id: int, payload: AdminUserUpdateIn, identity=Depends(require_role("admin"))):
    get_admin(identity)
    correo = payload.correo.strip()
    if "@" not in correo:
        api_error("Ingresá un correo electrónico válido.", 422, "correo")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (target_id,))
        if not cur.fetchone():
            api_error("Cliente no encontrado.", 404)
        cur.execute("SELECT DNIoCUIT FROM Usuario WHERE LOWER(Correo)=LOWER(%s) AND DNIoCUIT<>%s", (correo, target_id))
        if cur.fetchone():
            api_error("Ese correo ya está en uso.", 409, "correo")
        cur.execute("UPDATE Usuario SET Nombre=%s,Correo=%s,Telefono=%s WHERE DNIoCUIT=%s", (payload.nombre.strip(), correo, payload.telefono.strip(), target_id))
    return {"ok": True}


class AdminProviderUpdateIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=90)
    categoria: str = Field(min_length=2, max_length=90)
    descripcion: str = Field(min_length=2, max_length=255)
    stockInicial: int = Field(ge=0)
    correo: str | None = None
    usuarioLogin: str | None = None
    contrasenaNueva: str | None = Field(default=None, min_length=8, max_length=120)


@app.put("/api/admin/proveedores/{cuit}")
def admin_update_provider(cuit: int, payload: AdminProviderUpdateIn, identity=Depends(require_role("admin"))):
    get_admin(identity)
    correo = (payload.correo or "").strip()
    usuario_login = (payload.usuarioLogin or "").strip()
    if correo and "@" not in correo:
        api_error("Ingresá un correo electrónico válido.", 422, "correo")
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Proveedor WHERE CUIT=%s AND Activo=1", (cuit,))
        provider = cur.fetchone()
        if not provider:
            api_error("Proveedor no encontrado.", 404)
        if correo:
            cur.execute("SELECT CUIT FROM Proveedor WHERE LOWER(Correo)=LOWER(%s) AND CUIT<>%s", (correo, cuit))
            if cur.fetchone():
                api_error("Ese correo ya está usado por otro proveedor.", 409, "correo")
        if usuario_login:
            cur.execute("SELECT CUIT FROM Proveedor WHERE LOWER(UsuarioLogin)=LOWER(%s) AND CUIT<>%s", (usuario_login, cuit))
            if cur.fetchone():
                api_error("Ese usuario de acceso ya está usado por otro proveedor.", 409, "usuarioLogin")
        password_hash = provider["Contrasena"]
        if payload.contrasenaNueva:
            password_hash = hash_password(payload.contrasenaNueva)
        cur.execute(
            "UPDATE Proveedor SET Nombre=%s,Categoria=%s,DescProducto=%s,StockInicial=%s,Correo=%s,UsuarioLogin=%s,Contrasena=%s WHERE CUIT=%s",
            (payload.nombre.strip(), payload.categoria.strip(), payload.descripcion.strip(), payload.stockInicial, correo or None, usuario_login or None, password_hash, cuit),
        )
    return {"ok": True}


class DeleteReasonIn(BaseModel):
    motivo: str = Field(min_length=30, max_length=1000)


def admin_delete_client_by_id(conn, target_id: int, admin_id: int, reason: str):
    cur = conn.cursor()
    cur.execute("SELECT * FROM Usuario WHERE DNIoCUIT=%s AND Activo=1", (target_id,))
    target = cur.fetchone()
    if not target:
        api_error("Cliente no encontrado.", 404)
    cur.execute("INSERT INTO AuditoriaEliminacion (TipoCuenta,Identificacion,IDAdministrador,Motivo) VALUES ('CLIENTE',%s,%s,%s)", (target_id, admin_id, reason))
    cur.execute("SELECT IDEvento FROM Evento WHERE DNIoCUIT=%s", (target_id,))
    ids = [r["IDEvento"] for r in cur.fetchall()]
    if ids:
        marks = ",".join(["%s"] * len(ids))
        cur.execute(f"DELETE FROM FotosEvento WHERE Usuario=%s AND IDEvento IN ({marks})", [target_id, *ids])
        cur.execute(f"DELETE FROM Evento_Proveedor WHERE DNIoCUIT=%s AND IDEvento IN ({marks})", [target_id, *ids])
        cur.execute(f"DELETE FROM Evento WHERE DNIoCUIT=%s AND IDEvento IN ({marks})", [target_id, *ids])
    cur.execute("DELETE FROM Usuario WHERE DNIoCUIT=%s", (target_id,))
    return target


@app.delete("/api/admin/usuarios/{target_id}")
def admin_delete_user(target_id: int, payload: DeleteReasonIn, identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    with db_conn() as conn:
        target = admin_delete_client_by_id(conn, target_id, admin_id, payload.motivo.strip())
    sent = send_management_email(
        "Arkenas - Eliminación administrativa de cliente",
        f"Administrador #{admin_id} eliminó la cuenta {target_id} ({target['Nombre']}, {target['Correo']}).\n\nMotivo:\n{payload.motivo.strip()}"
    )
    return {"ok": True, "emailSent": sent}


@app.delete("/api/admin/proveedores/{cuit}")
def admin_delete_provider(cuit: int, payload: DeleteReasonIn, identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Proveedor WHERE CUIT=%s AND Activo=1", (cuit,))
        target = cur.fetchone()
        if not target:
            api_error("Proveedor no encontrado.", 404)
        # Keep an audit record, then remove dependent rows in a safe order.
        cur.execute("INSERT INTO AuditoriaEliminacion (TipoCuenta,Identificacion,IDAdministrador,Motivo) VALUES ('PROVEEDOR',%s,%s,%s)", (cuit, admin_id, payload.motivo.strip()))
        cur.execute("DELETE FROM ComentarioProveedor WHERE CUIT=%s", (cuit,))
        cur.execute("DELETE FROM Evento_Proveedor WHERE CUIT=%s", (cuit,))
        cur.execute("DELETE FROM CatalogoEventoProveedor WHERE CUIT=%s", (cuit,))
        cur.execute("DELETE FROM Reportes WHERE Proveedor=%s", (cuit,))
        cur.execute("DELETE FROM FotosProveedor WHERE CUIT=%s", (cuit,))
        cur.execute("DELETE FROM Proveedor WHERE CUIT=%s", (cuit,))
    sent = send_management_email(
        "Arkenas - Eliminación administrativa de proveedor",
        f"Administrador #{admin_id} eliminó al proveedor {cuit} ({target['Nombre']}).\n\nMotivo:\n{payload.motivo.strip()}"
    )
    return {"ok": True, "emailSent": sent}


class ProviderCreateIn(BaseModel):
    cuit: int
    nombre: str = Field(min_length=2, max_length=90)
    categoria: str = Field(min_length=2, max_length=90)
    descripcion: str = Field(min_length=2, max_length=255)
    stockInicial: int = Field(ge=0)
    correo: str | None = None
    usuarioLogin: str | None = None
    contrasena: str | None = Field(default=None, min_length=8, max_length=120)


@app.post("/api/admin/proveedores")
def create_provider(payload: ProviderCreateIn, identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    username = (payload.usuarioLogin or f"prov_{payload.cuit}").strip()
    temp_password = payload.contrasena or secrets.token_urlsafe(10)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM Proveedor WHERE CUIT=%s", (payload.cuit,))
        if cur.fetchone():
            api_error("Ya existe un proveedor con ese CUIT.", 409, "cuit")
        cur.execute("SELECT 1 FROM Proveedor WHERE UsuarioLogin=%s", (username,))
        if cur.fetchone():
            api_error("Ese usuario de proveedor ya existe.", 409, "usuarioLogin")
        cur.execute(
            "INSERT INTO Proveedor (CUIT,StockInicial,DescProducto,Nombre,Categoria,Correo,UsuarioLogin,Contrasena) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
            (payload.cuit, payload.stockInicial, payload.descripcion.strip(), payload.nombre.strip(), payload.categoria.strip(), (payload.correo or None), username, hash_password(temp_password)),
        )
    return {"ok": True, "cuit": payload.cuit, "usuario": username, "contrasenaInicial": temp_password}


class CatalogOrderIn(BaseModel):
    ids: list[int] = Field(min_length=1)

class SalonAvailabilityIn(BaseModel):
    fecha: str
    bloqueado: bool


@app.get("/api/admin/salones")
def admin_salons(identity=Depends(require_role("admin"))):
    get_admin(identity)

    with db_conn() as conn:
        cur = conn.cursor()

        cur.execute(
            "SELECT IDSalon,Nombre,Direccion,Capacidad,Descripcion "
            "FROM Salon "
            "WHERE Activo=1 "
            "ORDER BY Nombre"
        )

        return [
            {
                "id": r["IDSalon"],
                "name": r["Nombre"],
                "address": r["Direccion"],
                "capacity": r["Capacidad"],
                "desc": r["Descripcion"] or "",
            }
            for r in cur.fetchall()
        ]


@app.get("/api/admin/salones/{salon_id}/calendario")
def admin_salon_calendar(
    salon_id: int,
    identity=Depends(require_role("admin")),
):
    get_admin(identity)

    with db_conn() as conn:
        cur = conn.cursor()

        cur.execute(
            "SELECT IDSalon,Nombre "
            "FROM Salon "
            "WHERE IDSalon=%s AND Activo=1",
            (salon_id,),
        )

        salon = cur.fetchone()

        if not salon:
            api_error("Salón no encontrado.", 404)

        cur.execute(
            "SELECT Fecha,Motivo "
            "FROM DisponibilidadSalon "
            "WHERE IDSalon=%s AND Fecha>=CURDATE() "
            "ORDER BY Fecha",
            (salon_id,),
        )

        blocked = [
            {
                "date": r["Fecha"].isoformat(),
                "reason": r["Motivo"] or "Bloqueado por administración",
            }
            for r in cur.fetchall()
        ]

        cur.execute(
            "SELECT IDEvento,FechaEvento,Tipo,Tema,Estado "
            "FROM Evento "
            "WHERE IDSalon=%s "
            "AND Estado<>'CANCELADO' "
            "AND FechaEvento>=CURDATE() "
            "ORDER BY FechaEvento",
            (salon_id,),
        )

        events = [
            {
                "id": r["IDEvento"],
                "date": r["FechaEvento"].isoformat(),
                "type": r["Tipo"],
                "theme": r["Tema"] or "",
                "status": r["Estado"],
            }
            for r in cur.fetchall()
        ]

        return {
            "salon": {
                "id": salon["IDSalon"],
                "name": salon["Nombre"],
            },
            "blocked": blocked,
            "events": events,
        }


@app.put("/api/admin/salones/{salon_id}/disponibilidad")
def admin_salon_availability(
    salon_id: int,
    payload: SalonAvailabilityIn,
    identity=Depends(require_role("admin")),
):
    get_admin(identity)

    selected_date = parse_date(
        payload.fecha,
        "fecha",
    )

    if selected_date < date.today():
        api_error(
            "No podés modificar fechas pasadas.",
            422,
            "fecha",
        )

    with db_conn() as conn:
        cur = conn.cursor()

        cur.execute(
            "SELECT 1 FROM Salon "
            "WHERE IDSalon=%s AND Activo=1",
            (salon_id,),
        )

        if not cur.fetchone():
            api_error("Salón no encontrado.", 404)

        # Si ya existe un evento, el admin no puede
        # modificar manualmente esa fecha.
        cur.execute(
            "SELECT 1 FROM Evento "
            "WHERE IDSalon=%s "
            "AND FechaEvento=%s "
            "AND Estado<>'CANCELADO'",
            (
                salon_id,
                selected_date,
            ),
        )

        if cur.fetchone():
            api_error(
                "Ese día ya tiene un evento reservado.",
                409,
                "fecha",
            )

        if payload.bloqueado:
            cur.execute(
                "INSERT INTO DisponibilidadSalon "
                "(IDSalon,Fecha,Motivo) "
                "VALUES (%s,%s,%s) "
                "ON DUPLICATE KEY UPDATE "
                "Motivo=VALUES(Motivo)",
                (
                    salon_id,
                    selected_date,
                    "Bloqueado por administración",
                ),
            )
        else:
            cur.execute(
                "DELETE FROM DisponibilidadSalon "
                "WHERE IDSalon=%s AND Fecha=%s",
                (
                    salon_id,
                    selected_date,
                ),
            )

    return {
        "ok": True,
        "date": selected_date.isoformat(),
        "blocked": payload.bloqueado,
    }


@app.get("/api/admin/catalogo")
def admin_catalog(identity=Depends(require_role("admin"))):
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT IDCatalogo,Nombre,Tipo,Orden,PrecioEstimado FROM CatalogoEvento WHERE Activo=1 ORDER BY Orden,IDCatalogo")
        return [{"id": r["IDCatalogo"], "name": r["Nombre"], "type": r["Tipo"], "order": r["Orden"], "price": float(r["PrecioEstimado"])} for r in cur.fetchall()]


@app.put("/api/admin/catalogo/orden")
def reorder_catalog(payload: CatalogOrderIn, identity=Depends(require_role("admin"))):
    admin_id = get_admin(identity)
    unique_ids = list(dict.fromkeys(payload.ids))
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT IDCatalogo FROM CatalogoEvento WHERE Activo=1")
        existing = {r["IDCatalogo"] for r in cur.fetchall()}
        if set(unique_ids) != existing:
            api_error("La lista del catálogo no coincide con los eventos existentes.", 422, "ids")
        for pos, cat_id in enumerate(unique_ids, 1):
            cur.execute("UPDATE CatalogoEvento SET Orden=%s WHERE IDCatalogo=%s", (pos, cat_id))
    return {"ok": True, "adminId": admin_id}


def support_panel_data():
    close_stale_chats()
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT c.IDChat,c.Usuario,c.Estado,c.FechaInicio,c.UltimaActividad,u.Nombre,u.Correo "
            "FROM ChatSoporte c JOIN Usuario u ON u.DNIoCUIT=c.Usuario WHERE c.Estado='ACTIVO' ORDER BY c.UltimaActividad DESC"
        )
        chats = cur.fetchall()
        result = []
        for chat in chats:
            cur.execute("SELECT IDMensaje,RemitenteTipo,Texto,Fecha FROM MensajeSoporte WHERE IDChat=%s ORDER BY Fecha,IDMensaje", (chat["IDChat"],))
            result.append({
                "id": chat["IDChat"],
                "usuario": {"id": str(chat["Usuario"]), "nombre": chat["Nombre"], "correo": chat["Correo"]},
                "estado": chat["Estado"],
                "fechaInicio": chat["FechaInicio"].isoformat(),
                "ultimaActividad": chat["UltimaActividad"].isoformat(),
                "messages": [{"id": r["IDMensaje"], "from": r["RemitenteTipo"], "text": r["Texto"], "date": r["Fecha"].isoformat()} for r in cur.fetchall()],
            })
        return {"activeCount": len(result), "chats": result}


@app.get("/api/admin/soporte")
def admin_support_read_only(identity=Depends(require_role("admin"))):
    # El administrador puede supervisar el estado general, pero no responder.
    return support_panel_data()


@app.get("/api/soporte/panel")
def support_panel(identity=Depends(require_role("support"))):
    get_support(identity)
    return support_panel_data()


@app.post("/api/soporte/{chat_id}/mensajes")
def support_message(chat_id: int, payload: MessageIn, identity=Depends(require_role("support"))):
    support_id = get_support(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT Estado FROM ChatSoporte WHERE IDChat=%s", (chat_id,))
        chat = cur.fetchone()
        if not chat or chat["Estado"] != "ACTIVO":
            api_error("El chat no está activo.", 409)
        cur.execute("INSERT INTO MensajeSoporte (IDChat,RemitenteTipo,Texto) VALUES (%s,'SOPORTE',%s)", (chat_id, payload.mensaje.strip()))
        cur.execute("UPDATE ChatSoporte SET UltimaActividad=NOW() WHERE IDChat=%s", (chat_id,))
    return {"ok": True, "supportId": support_id}


@app.post("/api/soporte/{chat_id}/cerrar")
def support_close_chat(chat_id: int, identity=Depends(require_role("support"))):
    support_id = get_support(identity)
    with db_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT Estado FROM ChatSoporte WHERE IDChat=%s", (chat_id,))
        chat = cur.fetchone()
        if not chat or chat["Estado"] != "ACTIVO":
            api_error("El chat no está activo.", 409)
        cur.execute("UPDATE ChatSoporte SET Estado='CERRADO',FechaCierre=NOW() WHERE IDChat=%s", (chat_id,))
    return {"ok": True, "supportId": support_id}


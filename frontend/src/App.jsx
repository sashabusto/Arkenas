import React, { useState, useEffect, useMemo, useRef } from "react";

/* =====================================================================
   ARKENAS · Organizador de eventos
   Front-end React conectado a Node/Express -> FastAPI -> MySQL.
   Los datos de tipos, proveedores, catálogo, comentarios, eventos y soporte
   se consultan en tiempo real desde la API; no hay usuarios demo en memoria.
   ===================================================================== */

/* ============================ DATOS DESDE LA BASE ============================ */
// El contenido funcional se carga exclusivamente desde la API.

/* ============================ UTILIDADES ============================ */

const pad = (n) => String(n).padStart(2, "0");
const fromISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const fmtDate = (s) => fromISO(s).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const money = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

/* ============================ CAPA DE DATOS ============================ */

const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = typeof window !== "undefined" ? localStorage.getItem("arkenas_token") : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const isForm = options.body instanceof FormData;
  if (options.body !== undefined && !isForm && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data.error || { field: "general", message: "Ocurrió un error al comunicarse con el servidor." };
  return data;
}

const api = {
  async login({ identificador, usuario, password, dni }) {
    return request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identificador: identificador || usuario || dni, password }),
    });
  },
  async register(payload) {
    return request("/api/auth/registro", { method: "POST", body: JSON.stringify(payload) });
  },
  async providerLogin(payload) {
    return request("/api/proveedores/login", { method: "POST", body: JSON.stringify(payload) });
  },
  async adminLogin(payload) {
    return request("/api/admin/login", { method: "POST", body: JSON.stringify(payload) });
  },
  async getEventTypes() { return request("/api/tipos-evento"); },
  async getProviders() { return request("/api/proveedores"); },
  async getCatalog() { return request("/api/catalogo"); },
  async getUnavailableDates() { return request("/api/fechas-no-disponibles"); },
  async getSalons(fecha, cantidad) { return request(`/api/salones?fecha=${encodeURIComponent(fecha)}&cantidad=${encodeURIComponent(cantidad || 1)}`); },
  async getGeneralComments() { return request("/api/comentarios"); },
  async submitRequest(payload) {
    const fd = new FormData();
    fd.append("tipoEvento", payload.tipoEvento);
    if (payload.cantidadPersonas != null) fd.append("cantidadPersonas", String(payload.cantidadPersonas));
    fd.append("tematica", payload.tematica || "");
    fd.append("servicios", JSON.stringify(payload.servicios || []));
    fd.append("quiereFotografia", String(!!payload.quiereFotografia));
    fd.append("fechaEvento", payload.fechaEvento);
    fd.append("usaSalonArkenas", String(!!payload.usaSalonArkenas));
    if (payload.fechaVisitaSalon) fd.append("fechaVisitaSalon", payload.fechaVisitaSalon);
    if (payload.direccionEvento) fd.append("direccionEvento", payload.direccionEvento);
    if (payload.salonId) fd.append("salonId", String(payload.salonId));
    if (payload.catalogoBaseId) fd.append("catalogoBaseId", String(payload.catalogoBaseId));
    (payload.fotosReferencia || []).forEach((file) => fd.append("fotosReferencia", file));
    return request("/api/solicitudes", { method: "POST", body: fd });
  },
  async getMyEvents() { return request("/api/mis-eventos"); },
  async getAccount() { return request("/api/cuenta"); },
  async canDeleteAccount() { return request("/api/cuenta/puede-eliminar"); },
  async deleteAccount() { return request("/api/cuenta", { method: "DELETE" }); },
  async sendConsulta(mensaje) { return request("/api/consultas", { method: "POST", body: JSON.stringify({ mensaje }) }); },
  async getChat() { return request("/api/soporte/chat"); },
  async closeChat() { return request("/api/soporte/cerrar", { method: "POST" }); },
  async sendSuggestion(descripcion, files = []) {
    const fd = new FormData();
    fd.append("descripcion", descripcion);
    files.forEach((f) => fd.append("fotos", f));
    return request("/api/sugerencias", { method: "POST", body: fd });
  },
  async postGeneralComment({ serviceRating, providerRatings, text }) {
    return request("/api/comentarios", {
      method: "POST",
      body: JSON.stringify({ serviceRating, providerRatings, text }),
    });
  },
  async reportProvider(eventId, cuit, descripcion, file) {
    const fd = new FormData();
    fd.append("proveedor", String(cuit));
    fd.append("descripcion", descripcion);
    fd.append("foto", file);
    return request(`/api/mis-eventos/${eventId}/reportes`, { method: "POST", body: fd });
  },
  async updateProviderProfile(providerId, patch) {
    const fd = new FormData();
    fd.append("desc", patch.desc || "");
    const kept = (patch.works || []).map((w) => ({ id: w.id || null, title: w.title || "Trabajo", note: w.note || "", img: w.id ? w.img : null }));
    fd.append("works", JSON.stringify(kept));
    (patch.works || []).filter((w) => w.file).forEach((w) => fd.append("fotos", w.file));
    return request(`/api/proveedores/${providerId}`, { method: "PUT", body: fd });
  },
};

/* ============================ DIBUJOS Y LOGO ============================ */

const star = (cx, cy, r) =>
  `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;

function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18.5" fill="none" stroke="#F1CF8A" strokeWidth="2" />
      <path d={star(20, 20, 12)} fill="#F1CF8A" />
    </svg>
  );
}

function Art({ kind }) {
  const g = "#F1CF8A";
  const s = { fill: "none", stroke: g, strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      {kind === "rings" && (
        <g>
          <circle cx="160" cy="220" r="95" {...s} />
          <circle cx="245" cy="220" r="95" {...s} />
          <path d="M203 68l24 28-24 36-24-36z" fill={g} />
        </g>
      )}
      {kind === "stars" && (
        <g fill={g}>
          <path d={star(200, 190, 120)} />
          <path d={star(90, 90, 44)} opacity=".8" />
          <path d={star(320, 110, 34)} opacity=".7" />
          <path d={star(310, 300, 52)} opacity=".85" />
          <path d={star(85, 300, 28)} opacity=".6" />
        </g>
      )}
      {kind === "balloons" && (
        <g>
          <g stroke={g} strokeWidth="3" fill="none" opacity=".8">
            <path d="M140 228q14 60-10 142" />
            <path d="M230 204q-14 70 6 166" />
            <path d="M310 246q-10 50 4 124" />
          </g>
          <ellipse cx="140" cy="150" rx="62" ry="78" fill="#F0578A" opacity=".92" />
          <ellipse cx="230" cy="120" rx="66" ry="84" fill={g} opacity=".95" />
          <ellipse cx="310" cy="180" rx="52" ry="66" fill="#fff" opacity=".85" />
          <ellipse cx="120" cy="125" rx="12" ry="20" fill="#fff" opacity=".35" transform="rotate(20 120 125)" />
        </g>
      )}
      {kind === "squares" && (
        <g {...s} strokeWidth="4">
          <rect x="110" y="110" width="180" height="180" transform="rotate(45 200 200)" />
          <rect x="150" y="150" width="100" height="100" transform="rotate(45 200 200)" />
          <circle cx="200" cy="200" r="16" fill={g} />
          <path d="M40 200h56M304 200h56" />
        </g>
      )}
      {kind === "moon" && (
        <g>
          <path d="M260 90A120 120 0 1 0 300 290A102 102 0 1 1 260 90Z" fill={g} opacity=".95" />
          <path d={star(320, 100, 26)} fill="#fff" />
          <path d={star(340, 190, 16)} fill="#fff" opacity=".8" />
          <g fill="#fff" opacity=".85">
            <circle cx="240" cy="335" r="28" />
            <circle cx="282" cy="318" r="38" />
            <circle cx="326" cy="336" r="26" />
            <rect x="240" y="336" width="86" height="26" />
          </g>
        </g>
      )}
      {kind === "cap" && (
        <g>
          <path d="M200 105L335 165L200 225L65 165Z" fill={g} />
          <path d="M125 200v55q75 45 150 0v-55L200 232Z" {...s} />
          <path d="M335 165v85" {...s} />
          <circle cx="335" cy="262" r="12" fill={g} />
        </g>
      )}
    </svg>
  );
}

/* ============================ CARRUSEL HERO ============================ */

const INTERVAL = 6500;

function Hero({ slides = [], variant = "full", cta, onCta }) {
  const safeSlides = Array.isArray(slides) ? slides : [];
  const reduce = useMemo(
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!playing) return;
    if (!safeSlides.length) return;
    const t = setTimeout(() => setI((n) => (n + 1) % safeSlides.length), INTERVAL);
    return () => clearTimeout(t);
  }, [i, playing, run, safeSlides.length]);

  const cur = safeSlides[i] || safeSlides[0] || { id: "empty", name: "Arkenas", tagline: "Organizá tu evento con nosotros.", grad: "linear-gradient(135deg,#2A1650 0%,#6B2C8F 55%,#E8457C 130%)", art: "rings" };
  const Title = variant === "full" ? "h1" : "div";

  return (
    <section
      className={`hero ${variant}${playing ? " playing" : ""}`}
      aria-roledescription="carousel"
      aria-label="Tipos de eventos"
      style={{ "--dur": `${INTERVAL}ms` }}
    >
      {safeSlides.map((s, idx) => (
        <div key={s.id} className={`slide${idx === i ? " on" : ""}`} aria-hidden={idx !== i}>
          <div
            className="slide-bg"
            style={{ backgroundImage: s.img ? `linear-gradient(rgba(0,0,0,.15),rgba(0,0,0,.15)),url(${s.img})` : s.grad }}
          />
          <div className="slide-art"><Art kind={s.art} /></div>
        </div>
      ))}
      <div className="hero-shade" />
      <div className="hero-inner">
        <div className="hero-text" key={cur.id}>
          <Title className="hero-title">{cur.name}</Title>
          <p>{cur.tagline}</p>
          {cta && (
            <button className="btn btn-gold" onClick={() => onCta(cur)}>{cta}</button>
          )}
        </div>
      </div>
      <div className="hero-nav">
        {safeSlides.map((s, idx) => (
          <button
            key={s.id}
            className={`hero-tab${idx === i ? " on" : ""}`}
            onClick={() => { setI(idx); setRun((r) => r + 1); }}
            aria-label={`Ver ${s.name}`}
            aria-current={idx === i}
          >
            <span className="bar">{idx === i && <i key={`${i}-${run}`} />}</span>
            <span className="lbl">{s.name}</span>
          </button>
        ))}
        <button
          className="hero-pause"
          onClick={() => { setPlaying((p) => !p); setRun((r) => r + 1); }}
          aria-label={playing ? "Pausar carrusel" : "Reanudar carrusel"}
        >
          {playing ? "❚❚" : "▶"}
        </button>
      </div>
    </section>
  );
}

/* ============================ CAMPOS REUTILIZABLES ============================ */

function TextField({ label, id, value, onChange, error, type = "text", onEnter, autoComplete, placeholder, inputMode, right }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input
          id={id}
          className={`input${error ? " err" : ""}`}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          onKeyDown={(e) => e.key === "Enter" && onEnter && onEnter()}
        />
        {right}
      </div>
      {error && <p className="msg-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

function Switch({ checked, onChange, label, desc }) {
  return (
    <button className="switch-row" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span className={`switch${checked ? " on" : ""}`}><i /></span>
      <span>
        <strong>{label}</strong>
        {desc && <span className="muted small block">{desc}</span>}
      </span>
    </button>
  );
}

function Stars({ value, size = "1.05rem" }) {
  return (
    <span className="stars" role="img" aria-label={`${value.toFixed(1)} de 5 estrellas`} style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= Math.round(value) ? "f" : "e"}>★</span>
      ))}
    </span>
  );
}

// Selector de puntuación (1 a 5 estrellitas clickeables), reutilizado para
// calificar el servicio general de Arkenas y a cada proveedor contratado.
function StarPicker({ value, onChange, label }) {
  return (
    <div className="star-picker-row">
      <span className="spr-label">{label}</span>
      <span className="star-input" role="radiogroup" aria-label={`Puntuación para ${label}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n} type="button" role="radio" aria-checked={value === n}
            aria-label={`${n} estrellas`} className={n <= value ? "f" : "e"}
            onClick={() => onChange(n)}
          >★</button>
        ))}
      </span>
    </div>
  );
}

function Modal({ onClose, label, children }) {
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", h); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/* ============================ CALENDARIO ============================ */

function Calendar({ value, onChange, unavailable, minISO, maxISO }) {
  const now = new Date();
  const seed = value ? fromISO(value) : minISO ? fromISO(minISO) : now;
  const [cur, setCur] = useState({ y: seed.getFullYear(), m: seed.getMonth() });
  const first = new Date(cur.y, cur.m, 1);
  const offset = (first.getDay() + 6) % 7; // semana que empieza en lunes
  const total = new Date(cur.y, cur.m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, k) => k + 1)];
  const shift = (d) => setCur(({ y, m }) => { const n = new Date(y, m + d, 1); return { y: n.getFullYear(), m: n.getMonth() }; });
  const canPrev = cur.y * 12 + cur.m > now.getFullYear() * 12 + now.getMonth();
  const rawTitle = first.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Mes anterior">‹</button>
        <strong>{title}</strong>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Mes siguiente">›</button>
      </div>
      <div className="cal-grid">
        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"].map((d) => <span key={d} className="cal-dow">{d}</span>)}
        {cells.map((d, idx) => {
          if (!d) return <span key={`e${idx}`} />;
          const iso = toISO(new Date(cur.y, cur.m, d));
          const booked = unavailable.has(iso);
          const out = iso < minISO || (maxISO && iso > maxISO);
          const sel = iso === value;
          const cls = `cal-day${sel ? " sel" : ""}${booked ? " booked" : ""}${out && !booked ? " past" : ""}`;
          return (
            <button
              key={iso}
              className={cls}
              disabled={booked || out}
              aria-pressed={sel}
              aria-label={`${fmtDate(iso)}${booked ? ", no disponible" : ""}`}
              onClick={() => onChange(iso)}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="cal-legend">
        <span><i className="sw free" /> Disponible</span>
        <span><i className="sw booked" /> No disponible</span>
        <span><i className="sw sel" /> Elegido</span>
      </div>
    </div>
  );
}

/* ============================ ACCESO (LOGIN / REGISTRO / PROVEEDORES) ============================ */

function LoginForm({ onLogin, notice }) {
  const [mode, setMode] = useState("correo");
  const [f, setF] = useState({ correo: "", password: "", dni: "" });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async () => {
    const e = {};
    if (mode === "correo" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim())) e.correo = "Ingresá un correo electrónico válido.";
    if (mode === "dni" && !/^\d{7,11}$/.test(f.dni.trim())) e.dni = "Ingresá tu DNI/CUIT, solo números.";
    if (!f.password) e.password = "Ingresá tu contraseña.";
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await api.login({ identificador: mode === "correo" ? f.correo.trim() : f.dni.trim(), password: f.password });
      localStorage.setItem("arkenas_token", u.token);
      onLogin(u);
    } catch (x) {
      setErr({ [x.field || "general"]: x.message || "No pudimos iniciar sesión. Probá de nuevo." });
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="auth-title">Bienvenido a Arkenas</h1>
      <p className="muted">Ingresá para armar tu evento con nosotros.</p>
      {notice && <p className="notice ok-notice" role="status">{notice}</p>}
      {mode === "correo" ? (
        <TextField label="Correo electrónico" id="l-correo" value={f.correo} onChange={set("correo")} error={err.correo} onEnter={submit} autoComplete="username" />
      ) : (
        <TextField label="DNI / CUIT" id="l-dni" value={f.dni} onChange={set("dni")} error={err.dni} onEnter={submit} inputMode="numeric" autoComplete="off" />
      )}
      <TextField
        label="Contraseña" id="l-password" type={show ? "text" : "password"} value={f.password} onChange={set("password")}
        error={err.password} onEnter={submit} autoComplete="current-password"
        right={<button className="show-btn" onClick={() => setShow((s) => !s)} type="button">{show ? "Ocultar" : "Mostrar"}</button>}
      />
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Verificando…" : "Iniciar sesión"}</button>
      <button className="link" type="button" style={{ marginTop: ".8rem" }} onClick={() => { setMode((m) => m === "correo" ? "dni" : "correo"); setErr({}); }}>
        Otras opciones de Inicio de sesión
      </button>
    </div>
  );
}

function RegisterForm({ onDone }) {
  const [f, setF] = useState({ nombre: "", telefono: "", dni: "", correo: "", password: "", repetirPassword: "" });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async () => {
    const e = {};
    if (f.nombre.trim().length < 3) e.nombre = "Ingresá tu nombre y apellido.";
    if (!/^[\d\s+()-]{8,}$/.test(f.telefono.trim())) e.telefono = "Ingresá un teléfono válido, con código de área.";
    if (!/^\d{7,11}$/.test(f.dni.trim())) e.dni = "Ingresá tu DNI/CUIT, solo números.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim())) e.correo = "Ingresá un correo electrónico válido.";
    if (f.password.length < 8) e.password = "La contraseña debe tener al menos 8 caracteres.";
    if (f.password !== f.repetirPassword) e.repetirPassword = "Las contraseñas no coinciden.";
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api.register(f);
      onDone();
    } catch (x) {
      setErr({ [x.field || "general"]: x.message || "No pudimos crear la cuenta. Probá de nuevo." });
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="auth-title">Creá tu cuenta</h1>
      <p className="muted">Solo te lleva un minuto.</p>
      <TextField label="Nombre y apellido" id="r-nombre" value={f.nombre} onChange={set("nombre")} error={err.nombre} autoComplete="name" />
      <TextField label="Número de teléfono" id="r-tel" value={f.telefono} onChange={set("telefono")} error={err.telefono} inputMode="tel" autoComplete="tel" />
      <TextField label="DNI / CUIT" id="r-dni" value={f.dni} onChange={set("dni")} error={err.dni} inputMode="numeric" autoComplete="off" />
      <TextField label="Correo electrónico" id="r-correo" value={f.correo} onChange={set("correo")} error={err.correo} autoComplete="email" />
      <TextField label="Contraseña" id="r-pass" type="password" value={f.password} onChange={set("password")} error={err.password} onEnter={submit} autoComplete="new-password" />
      <TextField label="Repetir contraseña" id="r-pass2" type="password" value={f.repetirPassword} onChange={set("repetirPassword")} error={err.repetirPassword} onEnter={submit} autoComplete="new-password" />
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Creando cuenta…" : "Crear cuenta"}</button>
    </div>
  );
}

function ProviderLoginForm({ onLogin, onBack }) {
  const [f, setF] = useState({ usuario: "", password: "" });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async () => {
    const e = {};
    if (!f.usuario.trim()) e.usuario = "Ingresá tu usuario.";
    if (!f.password) e.password = "Ingresá tu contraseña.";
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const acc = await api.providerLogin(f);
      onLogin(acc);
    } catch (x) {
      setErr({ [x.field || "general"]: x.message || "No pudimos iniciar sesión." });
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="auth-title">Acceso de proveedores</h1>
      <p className="muted">Ingresá con la cuenta que te armó el equipo de Arkenas para cargar tus fotos y tu descripción.</p>
      <TextField label="Correo, usuario o CUIT" id="p-usuario" value={f.usuario} onChange={set("usuario")} error={err.usuario} onEnter={submit} autoComplete="username" />
      <TextField
        label="Contraseña" id="p-password" type={show ? "text" : "password"} value={f.password} onChange={set("password")}
        error={err.password} onEnter={submit} autoComplete="current-password"
        right={<button className="show-btn" onClick={() => setShow((s) => !s)} type="button">{show ? "Ocultar" : "Mostrar"}</button>}
      />
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Verificando…" : "Ingresar como proveedor"}</button>
      <button className="link back-link" onClick={onBack}>Volver al acceso de clientes</button>
    </div>
  );
}

function AuthScreen({ onLogin, onProviderLogin, eventTypes }) {
  const [mode, setMode] = useState("login"); // login | register | provider
  const [notice, setNotice] = useState("");
  const isProvider = mode === "provider";
  return (
    <div className="auth">
      <Hero slides={eventTypes} variant="backdrop" />
      <div className="auth-brand"><Logo size={34} /><span>Arkenas</span></div>
      <div className="auth-card">
        {!isProvider && (
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Iniciar sesión</button>
            <button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "on" : ""} onClick={() => { setMode("register"); setNotice(""); }}>Registrarme</button>
          </div>
        )}
        {mode === "login" ? (
          <LoginForm onLogin={onLogin} notice={notice} />
        ) : mode === "register" ? (
          <RegisterForm onDone={() => { setNotice("Cuenta creada. Ya podés iniciar sesión."); setMode("login"); }} />
        ) : (
          <ProviderLoginForm onLogin={onProviderLogin} onBack={() => setMode("login")} />
        )}
        {!isProvider && (
          <p className="prov-switch">
            ¿Sos uno de nuestros proveedores?{" "}
            <button className="link" onClick={() => setMode("provider")}>Ingresá acá</button>
          </p>
        )}
      </div>
    </div>
  );
}

/* ============================ NAVEGACIÓN ============================ */

const NAV = [
  ["home", "Inicio"],
  ["form", "Solicitar evento"],
  ["events", "Mis eventos"],
  ["providers", "Proveedores y comentarios"],
  ["catalog", "Catálogo"],
  ["help", "Ayuda"],
  ["account", "Mi cuenta"],
];

function Navbar({ view, goto, user, onLogout }) {
  const [open, setOpen] = useState(false);
  return (
    <nav className="nav" aria-label="Principal">
      <div className="nav-in">
        <button className="brand" onClick={() => goto("home")}><Logo /><span>Arkenas</span></button>
        <button className="burger" onClick={() => setOpen((o) => !o)} aria-label="Abrir menú" aria-expanded={open}>
          <span /><span /><span />
        </button>
        <div className={`nav-links${open ? " open" : ""}`}>
          {NAV.map(([id, label]) => (
            <button key={id} className={view === id ? "on" : ""} onClick={() => { goto(id); setOpen(false); }}>{label}</button>
          ))}
          <div className="nav-user">
            <span className="avatar" aria-hidden="true">{user.nombre.charAt(0).toUpperCase()}</span>
            <button className="logout" onClick={onLogout}>Cerrar sesión</button>
          </div>
        </div>
      </div>
    </nav>
  );
}

/* ============================ INICIO ============================ */

function Home({ data, goto }) {
  return (
    <>
      <Hero slides={data.eventTypes} cta="Quiero organizar este evento" onCta={(t) => goto("form", { tipo: t.id })} />
      <section className="wrap">
        <h2 className="sec-title">¿Qué vas a festejar?</h2>
        <p className="sec-sub">Elegí el tipo de evento y armamos tu solicitud junto a nuestros proveedores.</p>
        <div className="tiles">
          {data.eventTypes.map((t) => (
            <button key={t.id} className="tile" style={{ background: t.grad }} onClick={() => goto("form", { tipo: t.id })}>
              <span className="tile-art"><Art kind={t.art} /></span>
              <span className="tile-name">{t.name}</span>
              <span className="tile-tag">{t.tagline}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="wrap paths-wrap">
        <h2 className="sec-title">Formas de empezar</h2>
        <div className="paths">
          <div className="path">
            <h3>Ya tengo una idea</h3>
            <p>Contanos la temática, sumá fotos de referencia, elegí los servicios y la fecha.</p>
            <button className="btn btn-outline" onClick={() => goto("form")}>Contanos tu idea</button>
          </div>
          <div className="path">
            <h3>Quiero ver opciones armadas</h3>
            <p>Eventos completos con presupuesto estimado, para arrancar sobre algo concreto.</p>
            <button className="btn btn-outline" onClick={() => goto("catalog")}>Ver el catálogo</button>
          </div>
          <div className="path">
            <h3>Mirá proveedores y opiniones</h3>
            <p>Conocé el trabajo real de cada proveedor y lo que cuentan otros clientes antes de decidirte.</p>
            <button className="btn btn-outline" onClick={() => goto("providers")}>Ver proveedores y comentarios</button>
          </div>
          <div className="path">
            <h3>No sé por dónde empezar</h3>
            <p>Escribile a un administrador y te ayudamos a definir tu evento paso a paso.</p>
            <button className="btn btn-outline" onClick={() => goto("help")}>Hablar con un administrador</button>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================ FORMULARIO DE SOLICITUD ============================ */

const MAX_FOTOS = 6;
const MAX_MB = 5;

function RequestForm({ data, seed, goto }) {
  const base = seed.base;
  const [tipo, setTipo] = useState(base ? base.type : seed.tipo || "");
  const [tema, setTema] = useState(base ? base.theme : "");
  const [cantidadPersonas, setCantidadPersonas] = useState("");
  const [servicios, setServicios] = useState(() =>
    base ? Object.fromEntries(base.services.map((id) => [id, { obs: "" }])) : {}
  );
  const [fotos, setFotos] = useState([]);
  const [fotoMsg, setFotoMsg] = useState("");
  const [fotografia, setFotografia] = useState(false);
  const [fecha, setFecha] = useState("");
  const [usaSalon, setUsaSalon] = useState(false);
  const [direccion, setDireccion] = useState("");
  const [salonId, setSalonId] = useState("");
  const [salones, setSalones] = useState([]);
  const [loadingSalones, setLoadingSalones] = useState(false);
  const [visita, setVisita] = useState("");
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);
  const fileRef = useRef(null);
  const fotosRef = useRef([]);
  fotosRef.current = fotos;

  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const unavailable = useMemo(() => new Set(data.booked), [data.booked]);
  const tomorrow = toISO(addDays(1));
  const beforeEvent = fecha ? toISO(new Date(fromISO(fecha).getTime() - 86400000)) : null;
  useEffect(() => {
    let alive = true;
    if (!usaSalon || !fecha) { setSalones([]); setSalonId(""); return; }
    setLoadingSalones(true);
    api.getSalons(fecha, cantidadPersonas || 1).then((list) => { if (alive) setSalones(list); }).catch(() => { if (alive) setSalones([]); }).finally(() => alive && setLoadingSalones(false));
    return () => { alive = false; };
  }, [usaSalon, fecha, cantidadPersonas]);

  const addFiles = (list) => {
    const msgs = [];
    const next = [...fotos];
    for (const file of Array.from(list)) {
      if (!file.type.startsWith("image/")) { msgs.push(`${file.name} no es una imagen.`); continue; }
      if (file.size > MAX_MB * 1024 * 1024) { msgs.push(`${file.name} pesa más de ${MAX_MB} MB.`); continue; }
      if (next.length >= MAX_FOTOS) { msgs.push(`Podés adjuntar hasta ${MAX_FOTOS} fotos.`); break; }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    setFotos(next);
    setFotoMsg(msgs.join(" "));
    if (fileRef.current) fileRef.current.value = "";
  };
  const removeFoto = (idx) => {
    URL.revokeObjectURL(fotos[idx].url);
    setFotos((f) => f.filter((_, k) => k !== idx));
  };

  const toggleServicio = (id) =>
    setServicios((s) => {
      const n = { ...s };
      if (n[id]) delete n[id]; else n[id] = { obs: "" };
      return n;
    });
  const setCampo = (id, k, v) => setServicios((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));

  const pickFecha = (iso) => {
    setFecha(iso);
    setErr((e) => ({ ...e, fecha: undefined }));
    if (visita && visita >= iso) setVisita("");
  };

  const submit = async () => {
    const e = {};
    if (!tipo) e.tipo = "Elegí el tipo de evento.";
    if (!fecha) e.fecha = "Elegí la fecha del evento.";
    if (usaSalon && !salonId) e.salonId = "Elegí un salón disponible.";
    if (!usaSalon && !direccion.trim()) e.direccionEvento = "Ingresá la dirección del evento.";
    if (!usaSalon && fecha && beforeEvent >= tomorrow && !visita) e.fechaVisitaSalon = "Elegí una fecha previa para la reunión.";
    setErr(e);
    if (Object.keys(e).length) {
      const el = document.getElementById(e.tipo ? "campo-tipo" : "campo-fecha");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    const payload = {
      tipoEvento: tipo,
      cantidadPersonas: cantidadPersonas === "" ? null : Number(cantidadPersonas),
      tematica: tema.trim(),
      fotosReferencia: fotos.map((f) => f.file),
      servicios: Object.entries(servicios).map(([proveedorId, v]) => ({
        proveedorId,
        observaciones: v.obs.trim(),
      })),
      quiereFotografia: fotografia,
      fechaEvento: fecha,
      usaSalonArkenas: usaSalon,
      fechaVisitaSalon: !usaSalon && visita ? visita : null,
      direccionEvento: !usaSalon ? direccion.trim() : null,
      salonId: usaSalon ? salonId : null,
      catalogoBaseId: base ? base.id : null,
    };
    try {
      await api.submitRequest(payload);
      setSent({ tipo, fecha });
    } catch (x) {
      setErr((current) => ({ ...current, general: x.message || "No pudimos enviar la solicitud." }));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    const t = data.eventTypes.find((x) => x.id === sent.tipo);
    return (
      <div className="wrap narrow success">
        <div className="tick" aria-hidden="true">✓</div>
        <h1 className="page-title">Solicitud enviada</h1>
        <p className="sec-sub center">
          Recibimos tu solicitud de {t ? t.name.toLowerCase() : "evento"} para el {fmtDate(sent.fecha)}. Un administrador la va a revisar y se comunica con vos.
        </p>
        <div className="row center">
          <button className="btn btn-primary" onClick={() => goto("home")}>Volver al inicio</button>
          <button className="btn btn-outline" onClick={() => goto("form")}>Hacer otra solicitud</button>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap narrow">
      <h1 className="page-title">Contanos tu idea</h1>
      <p className="sec-sub">Completá lo que ya tengas pensado. Solo el tipo de evento y la fecha son obligatorios.</p>

      {base && (
        <div className="base-banner">
          <div>
            <strong>Partís del paquete «{base.name}»</strong>
            <span className="muted small block">Presupuesto estimado: {money(base.price)}. Podés cambiar lo que quieras antes de enviar.</span>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => goto("form")}>Empezar de cero</button>
        </div>
      )}

      <section className="fblock" id="campo-tipo">
        <h2>Tipo de evento <span className="req">Obligatorio</span></h2>
        <div className="chips" role="radiogroup" aria-label="Tipo de evento">
          {data.eventTypes.map((t) => (
            <button
              key={t.id} role="radio" aria-checked={tipo === t.id}
              className={`chip${tipo === t.id ? " on" : ""}`}
              onClick={() => { setTipo(t.id); setErr((e) => ({ ...e, tipo: undefined })); }}
            >
              {t.name}
            </button>
          ))}
        </div>
        {err.tipo && <p className="msg-err" role="alert">{err.tipo}</p>}
      </section>

      <section className="fblock">
        <h2>Decoración o temática</h2>
        <p className="hint">Colores, estilo, una película o época que te inspire.</p>
        <textarea className="input textarea" rows={4} value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Ej: Jardín encantado, con luces cálidas y flores blancas." aria-label="Decoración o temática" />
        <p className="hint" style={{ marginTop: "1.2rem" }}>Fotos de referencia (hasta {MAX_FOTOS}, de {MAX_MB} MB como máximo).</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <button className="drop" onClick={() => fileRef.current && fileRef.current.click()}>
          <strong>Adjuntar fotos</strong>
          <span className="muted small">Tocá para elegir imágenes de tu galería</span>
        </button>
        {fotoMsg && <p className="msg-err" role="alert">{fotoMsg}</p>}
        {fotos.length > 0 && (
          <div className="thumbs">
            {fotos.map((f, idx) => (
              <div className="thumb" key={f.url}>
                <img src={f.url} alt={`Referencia ${idx + 1}`} />
                <button onClick={() => removeFoto(idx)} aria-label={`Quitar foto ${idx + 1}`}>×</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="fblock">
        <h2>Cantidad de personas</h2>
        <p className="hint">Indicá aproximadamente cuántas personas asistirán al evento.</p>

        <div className="field">
          <label htmlFor="cantidad-personas">Cantidad de personas</label>
          <input
            id="cantidad-personas"
            className="input"
            type="number"
            min="1"
            placeholder="Ej: 80"
            value={cantidadPersonas}
            onChange={(e) => setCantidadPersonas(e.target.value)}
          />
        </div>
      </section>

      <section className="fblock">
        <h2>Servicios</h2>
        <p className="hint">Elegí uno o más de nuestros proveedores e indicá tus observaciones.</p>
        <div className="svc-list">
          {data.providers.map((p) => {
            const on = !!servicios[p.id];
            return (
              <div key={p.id} className={`svc${on ? " on" : ""}`}>
                <button className="svc-head" onClick={() => toggleServicio(p.id)} aria-pressed={on}>
                  <span className="check" aria-hidden="true">{on ? "✓" : ""}</span>
                  <span>
                    <strong>{p.name}</strong>
                    <span className="muted small block">{p.category}. {p.desc}</span>
                  </span>
                </button>
                {on && (
                  <div className="svc-body">
                    <div className="field">
                      <label htmlFor={`o-${p.id}`}>Observaciones</label>
                      <textarea id={`o-${p.id}`} className="input textarea" rows={3} placeholder={p.obsHint} value={servicios[p.id].obs} onChange={(e) => setCampo(p.id, "obs", e.target.value)} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: "1.2rem" }}>
          <Switch checked={fotografia} onChange={setFotografia} label="Quiero servicio de fotografía" desc="Cubrimos el evento con fotos profesionales." />
        </div>
      </section>

      <section className="fblock" id="campo-fecha">
        <h2>Fecha del evento <span className="req">Obligatorio</span></h2>
        <p className="hint">Los días en gris ya están reservados.</p>
        <Calendar value={fecha} onChange={pickFecha} unavailable={unavailable} minISO={tomorrow} />
        {fecha && <p className="picked">Elegiste el {fmtDate(fecha)}.</p>}
        {err.fecha && <p className="msg-err" role="alert">{err.fecha}</p>}

        <div style={{ marginTop: "1.6rem" }}>
          <Switch checked={usaSalon} onChange={(v) => { setUsaSalon(v); setSalonId(""); setVisita(""); }} label="Quiero usar el salón de Arkenas" desc="Si lo elegís, mostramos únicamente salones disponibles para tu fecha y cantidad." />
        </div>

        {usaSalon ? (
          <div style={{ marginTop: "1rem" }}>
            {!fecha ? <p className="notice">Primero elegí la fecha del evento.</p> : loadingSalones ? <p className="muted">Buscando salones disponibles…</p> : salones.length === 0 ? <p className="notice">No hay salones disponibles para esa fecha/cantidad. Probá otra fecha.</p> : (
              <div className="svc-list">
                {salones.map((s) => (
                  <button key={s.id} type="button" className={`svc-head${String(salonId) === String(s.id) ? "" : ""}`} onClick={() => setSalonId(String(s.id))} aria-pressed={String(salonId) === String(s.id)}>
                    <span className="check" aria-hidden="true">{String(salonId) === String(s.id) ? "✓" : ""}</span>
                    <span><strong>{s.name}</strong><span className="muted small block">{s.address}. Hasta {s.capacity} personas.</span></span>
                  </button>
                ))}
              </div>
            )}
            {err.salonId && <p className="msg-err" role="alert">{err.salonId}</p>}
          </div>
        ) : (
          <div style={{ marginTop: "1rem" }}>
            <div className="field">
              <label htmlFor="direccion-evento">Dirección del evento</label>
              <input id="direccion-evento" className={`input${err.direccionEvento ? " err" : ""}`} value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Ej: Av. Rivadavia 2400, CABA" />
              {err.direccionEvento && <p className="msg-err" role="alert">{err.direccionEvento}</p>}
            </div>
            {!fecha ? (
              <p className="notice" style={{ marginTop: "1rem" }}>Después de elegir la fecha del evento vas a poder coordinar la reunión previa.</p>
            ) : beforeEvent < tomorrow ? (
              <p className="notice" style={{ marginTop: "1rem" }}>Tu evento es muy pronto para agendar una visita previa. Elegí una fecha más lejana o escribinos desde Ayuda.</p>
            ) : (
              <div style={{ marginTop: "1rem" }}>
                <p className="hint">Fecha de reunión previa (antes del {fmtDate(fecha)}).</p>
                <Calendar value={visita} onChange={setVisita} unavailable={unavailable} minISO={tomorrow} maxISO={beforeEvent} />
                {visita && <p className="picked">Reunión el {fmtDate(visita)}.</p>}
                {err.fechaVisitaSalon && <p className="msg-err" role="alert">{err.fechaVisitaSalon}</p>}
              </div>
            )}
          </div>
        )}
      </section>
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}

      <div className="submit-bar">
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button>
      </div>
    </div>
  );
}

/* ============================ PROVEEDORES Y COMENTARIOS ============================ */

function ProvidersPage({ data, user, onAddComment }) {
  const providers = data.providers;
  const comments = data.comments;

  const avgFor = (id) => {
    const vals = comments.map((c) => c.providerRatings && c.providerRatings[id]).filter(Boolean);
    if (!vals.length) return null;
    return { avg: vals.reduce((a, b) => a + b, 0) / vals.length, count: vals.length };
  };
  const serviceAvg = comments.length ? comments.reduce((a, c) => a + c.serviceRating, 0) / comments.length : 0;

  return (
    <div className="wrap">
      <h1 className="page-title">Proveedores y comentarios</h1>
      <p className="sec-sub">Conocé a los proveedores con los que trabajamos y lo que cuentan las familias y empresas que ya organizaron su evento con Arkenas.</p>

      {providers.map((p) => {
        const r = avgFor(p.id);
        return (
          <article className="prov" key={p.id}>
            <header className="prov-head">
              <div>
                <h2>{p.name}</h2>
                <p className="muted">{p.category}. {p.desc}</p>
              </div>
              <div className="prov-score">
                {r ? (<><Stars value={r.avg} /><span>{r.avg.toFixed(1)} ({r.count})</span></>) : <span className="muted">Sin comentarios todavía</span>}
              </div>
            </header>
            {/* Reemplazar los bloques de color por <img src={...}> con las fotos reales que carga cada proveedor */}
            <div className="works">
              {p.works.map((w) => (
                <div
                  className="work"
                  key={w.title}
                  style={{
                    backgroundImage: w.img
                      ? `linear-gradient(rgba(0,0,0,.25), rgba(0,0,0,.25)), url(${w.img})`
                      : `linear-gradient(150deg, ${p.tint}, #1B1030 140%)`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                >
                  <strong>{w.title}</strong>
                  <span>{w.note}</span>
                </div>
              ))}
            </div>
          </article>
        );
      })}

      <section className="rev-section">
        <div className="rev-head">
          <div>
            <h2 className="sec-title">Comentarios de clientes</h2>
            <p className="sec-sub">Opiniones sobre nuestro servicio y sobre los proveedores que ya contrataron.</p>
          </div>
          {comments.length > 0 && (
            <div className="rev-summary">
              <Stars value={serviceAvg} />
              <span>{serviceAvg.toFixed(1)} de nuestro servicio ({comments.length})</span>
            </div>
          )}
        </div>

        {comments.length === 0 && <p className="muted">Todavía no hay comentarios. ¡Sé el primero en contarnos cómo fue tu evento!</p>}
        <ul className="reviews gen">
          {comments.map((c) => (
            <li key={c.id}>
              <div className="rev-top"><strong>{c.user}</strong><Stars value={c.serviceRating} size=".95rem" /></div>
              <p>{c.text}</p>
              {c.providerRatings && Object.keys(c.providerRatings).length > 0 && (
                <div className="rev-chips">
                  {Object.entries(c.providerRatings).map(([pid, val]) => {
                    const pr = providers.find((x) => x.id === pid);
                    if (!pr) return null;
                    return (
                      <span key={pid} className="rev-chip">
                        {pr.name} <Stars value={val} size=".72rem" />
                      </span>
                    );
                  })}
                </div>
              )}
              <span className="muted small">{c.date}</span>
            </li>
          ))}
        </ul>

        <GeneralReviewForm user={user} providers={providers} onPost={onAddComment} />
      </section>
    </div>
  );
}

function GeneralReviewForm({ user, providers, onPost }) {
  const usedProviders = providers.filter((p) => user.contrataciones.includes(p.id));
  const [serviceRating, setServiceRating] = useState(0);
  const [providerRatings, setProviderRatings] = useState({});
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

  const setPR = (id, v) => setProviderRatings((s) => ({ ...s, [id]: v }));

  const send = async () => {
    if (!serviceRating) { setErr("Elegí una puntuación de 1 a 5 estrellas para nuestro servicio."); return; }
    if (text.trim().length < 10) { setErr("Contanos un poco más: escribí al menos 10 caracteres."); return; }
    setErr(""); setBusy(true);
    try {
      const r = await api.postGeneralComment({ serviceRating, providerRatings, text: text.trim() }, user);
      onPost(r);
      setServiceRating(0); setProviderRatings({}); setText(""); setOk(true);
    } catch (x) {
      setErr(x.message || "No pudimos publicar el comentario.");
    } finally { setBusy(false); }
  };

  return (
    <div className="review-box gen">
      <h3 className="sub">Dejá tu comentario</h3>
      <StarPicker label="Nuestro servicio" value={serviceRating} onChange={(n) => { setServiceRating(n); setOk(false); }} />
      {usedProviders.length > 0 && (
        <div className="pr-ratings">
          <p className="hint">Calificá a los proveedores que contrataste (opcional).</p>
          {usedProviders.map((p) => (
            <StarPicker key={p.id} label={p.name} value={providerRatings[p.id] || 0} onChange={(n) => setPR(p.id, n)} />
          ))}
        </div>
      )}
      <textarea className="input textarea" rows={3} value={text} onChange={(e) => { setText(e.target.value); setOk(false); }} placeholder="Contanos cómo fue tu experiencia con Arkenas" aria-label="Tu comentario" />
      {err && <p className="msg-err" role="alert">{err}</p>}
      {ok && <p className="ok-text" role="status">Comentario publicado.</p>}
      <button className="btn btn-primary btn-sm" onClick={send} disabled={busy} style={{ marginTop: ".8rem" }}>{busy ? "Publicando…" : "Publicar comentario"}</button>
    </div>
  );
}

/* ============================ PANEL DE PROVEEDOR ============================ */

function ProviderDashboard({ providerAcc, data, onUpdate }) {
  const provider = data.providers.find((p) => p.id === providerAcc.providerId);
  const [desc, setDesc] = useState(provider.desc);
  const [works, setWorks] = useState(provider.works);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const fileRef = useRef(null);
  const worksRef = useRef([]);
  worksRef.current = works;

  useEffect(() => () => worksRef.current.forEach((w) => w.blob && URL.revokeObjectURL(w.img)), []);

  const addPhotos = (files) => {
    const space = Math.max(0, MAX_FOTOS - works.length);
    const list = Array.from(files).slice(0, space);
    const next = [...works, ...list.map((f) => ({ id: null, title: f.name.replace(/\.[^.]+$/, ""), note: "Nuevo trabajo", img: URL.createObjectURL(f), blob: true, file: f }))];
    setWorks(next);
    setOk(false);
    if (fileRef.current) fileRef.current.value = "";
  };
  const removeWork = (idx) => { setWorks((w) => w.filter((_, i) => i !== idx)); setOk(false); };

  const save = async () => {
    setBusy(true);
    try {
      await api.updateProviderProfile(provider.id, { desc: desc.trim(), works });
      onUpdate(provider.id, { desc: desc.trim(), works });
      setOk(true);
    } catch (x) {
      setOk(false);
      window.alert(x.message || "No pudimos actualizar el perfil.");
    } finally { setBusy(false); }
  };

  return (
    <div className="wrap narrow">
      <h1 className="page-title">Tu perfil, {provider.name}</h1>
      <p className="sec-sub">Actualizá tu descripción y las fotos que ven los clientes en la sección de Proveedores.</p>

      <section className="fblock">
        <h2>Descripción</h2>
        <p className="hint">Contá en pocas líneas qué hacés y qué te distingue.</p>
        <textarea className="input textarea" rows={3} value={desc} onChange={(e) => { setDesc(e.target.value); setOk(false); }} aria-label="Descripción del proveedor" />
      </section>

      <section className="fblock">
        <h2>Fotos de tus trabajos <span className="req">Hasta {MAX_FOTOS}</span></h2>
        <p className="hint">Estas son las fotos que se muestran en tu tarjeta de la página.</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
        <button className="drop" onClick={() => fileRef.current && fileRef.current.click()} disabled={works.length >= MAX_FOTOS}>
          <strong>Agregar fotos</strong>
          <span className="muted small">Mostrale a los clientes tu mejor trabajo</span>
        </button>
        {works.length > 0 && (
          <div className="thumbs">
            {works.map((w, idx) => (
              <div className="thumb" key={w.img + idx}>
                <img src={w.img} alt={w.title} />
                <button onClick={() => removeWork(idx)} aria-label={`Quitar foto ${idx + 1}`}>×</button>
              </div>
            ))}
          </div>
        )}
      </section>

      {ok && <p className="ok-text" role="status">Perfil actualizado.</p>}
      <div className="submit-bar">
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </div>
  );
}

/* ============================ AYUDA / CHAT CON ADMINISTRADORES ============================ */

const SUGGESTIONS = [
  "Quiero organizar un casamiento y no sé por dónde empezar.",
  "Tengo un presupuesto ajustado, ¿qué me recomiendan?",
  "Somos unos 60 invitados, ¿qué salón y servicios conviene?",
];

function HelpPage({ goto }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [idea, setIdea] = useState("");
  const [ideaFiles, setIdeaFiles] = useState([]);
  const [ideaOk, setIdeaOk] = useState(false);
  const [ideaBusy, setIdeaBusy] = useState(false);
  const logRef = useRef(null);

  useEffect(() => {
    api.getChat().then((chat) => setMsgs(chat.messages || [])).catch(() => setMsgs([{ id: 0, from: "sys", text: "No pudimos cargar el chat. Probá nuevamente." }]));
  }, []);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [msgs]);

  const send = async (raw) => {
    const t = (raw ?? text).trim();
    if (!t || busy) return;
    setText(""); setBusy(true);
    try {
      await api.sendConsulta(t);
      setMsgs((m) => [...m, { id: Date.now(), from: "me", text: t }]);
    } catch (x) {
      setMsgs((m) => [...m, { id: Date.now(), from: "sys", text: x.message || "No pudimos enviar el mensaje." }]);
    } finally { setBusy(false); }
  };

  const sendIdea = async () => {
    if (idea.trim().length < 10) return;
    setIdeaBusy(true); setIdeaOk(false);
    try {
      await api.sendSuggestion(idea.trim(), ideaFiles);
      setIdea(""); setIdeaFiles([]); setIdeaOk(true);
    } catch (x) {
      setIdeaOk(false); window.alert(x.message || "No pudimos enviar la idea.");
    } finally { setIdeaBusy(false); }
  };

  return (
    <div className="wrap help">
      <div>
        <h1 className="page-title">¿No tenés una idea? Te ayudamos</h1>
        <p className="sec-sub">Escribile a nuestros administradores. Te orientan con la temática, los servicios y el presupuesto, sin compromiso.</p>
        <p className="hint" style={{ marginTop: "1.6rem" }}>Podés empezar con alguna de estas:</p>
        <div className="chips col">
          {SUGGESTIONS.map((s) => (<button key={s} className="chip" onClick={() => send(s)}>{s}</button>))}
        </div>
        <div className="review-box" style={{ marginTop: "2rem" }}>
          <h3 className="sub">Tengo una idea para sumar a la plataforma</h3>
          <p className="hint">Contanos qué tipo de evento querés que agreguemos y adjuntá referencias.</p>
          <textarea className="input textarea" rows={4} value={idea} onChange={(e) => { setIdea(e.target.value); setIdeaOk(false); }} placeholder="Ej: Me gustaría ver paquetes para una fiesta temática de graduación…" />
          <input type="file" accept="image/*" multiple onChange={(e) => setIdeaFiles(Array.from(e.target.files || []).slice(0, MAX_FOTOS))} style={{ marginTop: ".8rem" }} />
          {ideaOk && <p className="ok-text">Idea recibida exitosamente.</p>}
          <button className="btn btn-primary btn-sm" onClick={sendIdea} disabled={ideaBusy || idea.trim().length < 10} style={{ marginTop: ".8rem" }}>{ideaBusy ? "Enviando…" : "Enviar idea"}</button>
        </div>
        <p className="muted" style={{ marginTop: "1.6rem" }}>
          ¿Preferís mirar opciones primero? <button className="link" onClick={() => goto("catalog")}>Ver el catálogo de eventos</button>
        </p>
      </div>
      <div className="chat">
        <div className="chat-log" ref={logRef} aria-live="polite">
          {msgs.map((m) => (<div key={m.id} className={`b ${m.from}`}>{m.text}</div>))}
        </div>
        <div className="chat-in">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Escribí tu consulta" aria-label="Tu consulta" />
          <button className="btn btn-primary" onClick={() => send()} disabled={busy || !text.trim()}>Enviar</button>
        </div>
        <button className="link" style={{ marginTop: ".8rem" }} onClick={() => api.closeChat().then(() => setMsgs((m) => [...m, { id: Date.now(), from: "sys", text: "Chat finalizado. Podés iniciar una nueva consulta cuando quieras." }])).catch(() => {})}>Finalizar chat</button>
      </div>
    </div>
  );
}

/* ============================ CATÁLOGO ============================ */

function CatalogPage({ data, goto }) {
  const [filter, setFilter] = useState("todos");
  const [open, setOpen] = useState(null);
  const items = data.catalog.filter((c) => filter === "todos" || c.type === filter);
  const typeOf = (id) => data.eventTypes.find((t) => t.id === id);
  const provOf = (id) => data.providers.find((p) => p.id === id);

  return (
    <div className="wrap">
      <h1 className="page-title">Catálogo de eventos</h1>
      <p className="sec-sub">Eventos ya armados con un presupuesto estimado. Elegí uno como punto de partida y ajustalo a tu gusto.</p>
      <div className="chips" style={{ margin: "1.6rem 0" }} role="group" aria-label="Filtrar por tipo de evento">
        <button className={`chip${filter === "todos" ? " on" : ""}`} onClick={() => setFilter("todos")}>Todos</button>
        {data.eventTypes.map((t) => (
          <button key={t.id} className={`chip${filter === t.id ? " on" : ""}`} onClick={() => setFilter(t.id)}>{t.name}</button>
        ))}
      </div>
      {items.length === 0 && <p className="muted">Todavía no hay eventos armados de este tipo. Contanos tu idea desde el formulario.</p>}
      <div className="cat-grid">
        {items.map((c) => {
          const t = typeOf(c.type);
          return (
            <article className="cat-card" key={c.id}>
              <div
                className="cat-vis"
                style={{
                  background: t.grad,
                  backgroundImage: c.img
                    ? `linear-gradient(rgba(0,0,0,.20), rgba(0,0,0,.20)), url("${c.img}")`
                    : t.grad,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                <span className="cat-badge">{t.name}</span>
              </div>
              <div className="cat-body">
                <h2>{c.name}</h2>
                <p className="muted">{c.desc}</p>
                <div className="cat-foot">
                  <div><span className="muted small block">Desde</span><span className="price">{money(c.price)}</span></div>
                  <button className="btn btn-outline btn-sm" onClick={() => setOpen(c)}>Ver detalle</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {open && (
        <Modal onClose={() => setOpen(null)} label={`Detalle de ${open.name}`}>
          <div className="cat-vis tall" style={{ background: typeOf(open.type).grad }}>
            <span className="cat-art"><Art kind={typeOf(open.type).art} /></span>
            <span className="cat-badge">{typeOf(open.type).name}</span>
          </div>
          <div className="modal-body">
            <h2>{open.name}</h2>
            <p className="muted">{open.desc}</p>
            <dl className="detail">
              <div><dt>Temática</dt><dd>{open.theme}</dd></div>
              <div><dt>Invitados</dt><dd>Hasta {open.guests} personas</dd></div>
              <div><dt>Presupuesto estimado</dt><dd className="price">{money(open.price)}</dd></div>
            </dl>
            <h3 className="sub">Servicios incluidos</h3>
            <ul className="incl">
              {open.services.map((id) => { const p = provOf(id); return p ? <li key={id}><strong>{p.category}</strong> con {p.name}</li> : null; })}
            </ul>
            <div className="row">
              <button className="btn btn-primary" onClick={() => goto("form", { base: open })}>Usar como base para mi solicitud</button>
              <button className="btn btn-outline" onClick={() => setOpen(null)}>Cerrar</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ClientEventsPage({ goto, onLogout }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = () => api.getMyEvents().then(setEvents).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const sendReport = async () => {
    if (!report || desc.trim().length < 5 || !file) return;
    setBusy(true); setMsg("");
    try {
      await api.reportProvider(report.eventId, report.provider.cuit, desc.trim(), file);
      setMsg("Reporte enviado exitosamente.");
      setDesc(""); setFile(null); setReport(null);
    } catch (x) { setMsg(x.message || "No pudimos enviar el reporte."); }
    finally { setBusy(false); }
  };

  return (
    <div className="wrap">
      <h1 className="page-title">Mis eventos</h1>
      <p className="sec-sub">Consultá tus solicitudes y reportá a un proveedor que haya participado de un evento.</p>
      {loading ? <div className="loading">Cargando…</div> : events.length === 0 ? <p className="muted">Todavía no tenés eventos registrados.</p> : (
        <div className="paths">
          {events.map((e) => (
            <article className="path" key={e.id}>
              <h3>{e.type} · {fmtDate(e.date)}</h3>
              <p className="muted">{e.address} · {e.guests || "Cantidad por definir"} invitados · Estado: {e.status}</p>
              <p>{e.description}</p>
              {e.providers.length > 0 && <div style={{ marginTop: "1rem" }}><strong>Proveedores</strong>{e.providers.map((p) => (
                <div key={p.cuit} className="row" style={{ justifyContent: "space-between", marginTop: ".5rem" }}>
                  <span>{p.name} <span className="muted small">{p.category}</span></span>
                  <button className="btn btn-outline btn-sm" onClick={() => { setReport({ eventId: e.id, provider: p }); setMsg(""); }}>Reportar proveedor</button>
                </div>
              ))}</div>}
            </article>
          ))}
        </div>
      )}
      {msg && <p className={msg.startsWith("Reporte enviado") ? "ok-text" : "msg-err"} role="status">{msg}</p>}
      {report && <Modal onClose={() => setReport(null)} label="Reportar proveedor">
        <div className="modal-body">
          <h2>Reportar a {report.provider.name}</h2>
          <p className="muted">El reporte necesita una descripción y una foto como prueba.</p>
          <textarea className="input textarea" rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Contá qué ocurrió y por qué lo reportás." />
          <input type="file" accept="image/*" onChange={(e) => setFile((e.target.files || [])[0] || null)} style={{ marginTop: ".8rem" }} />
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="btn btn-primary" onClick={sendReport} disabled={busy || desc.trim().length < 5 || !file}>{busy ? "Enviando…" : "Enviar reporte"}</button>
            <button className="btn btn-outline" onClick={() => setReport(null)}>Cancelar</button>
          </div>
        </div>
      </Modal>}
    </div>
  );
}

function AccountPage({ onDeleted }) {
  const [account, setAccount] = useState(null);
  const [deleteState, setDeleteState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { api.getAccount().then(setAccount).catch((x) => setMsg(x.message || "No pudimos cargar tu cuenta.")); }, []);
  const askDelete = async () => {
    setMsg("");
    try { setDeleteState(await api.canDeleteAccount()); } catch (x) { setMsg(x.message || "No pudimos validar la eliminación."); }
  };
  const confirmDelete = async () => {
    setBusy(true); setMsg("");
    try { await api.deleteAccount(); localStorage.removeItem("arkenas_token"); onDeleted(); }
    catch (x) { setMsg(x.message || "No se pudo eliminar la cuenta."); }
    finally { setBusy(false); }
  };
  return (
    <div className="wrap narrow">
      <h1 className="page-title">Mi cuenta</h1>
      <p className="sec-sub">Estos son los datos con los que te registraste. La contraseña no se muestra.</p>
      {!account ? <div className="loading">Cargando…</div> : (
        <div className="review-box">
          <dl className="detail">
            <div><dt>Nombre</dt><dd>{account.nombre}</dd></div>
            <div><dt>DNI / CUIT</dt><dd>{account.dni}</dd></div>
            <div><dt>Correo</dt><dd>{account.correo}</dd></div>
            <div><dt>Teléfono</dt><dd>{account.telefono || "-"}</dd></div>
            <div><dt>Contraseña</dt><dd>••••••••••</dd></div>
          </dl>
          <button className="btn btn-outline" onClick={askDelete} style={{ marginTop: "1rem" }}>Eliminar cuenta de usuario</button>
        </div>
      )}
      {msg && <p className="msg-err" role="alert">{msg}</p>}
      {deleteState && <Modal onClose={() => setDeleteState(null)} label="Eliminar cuenta">
        <div className="modal-body">
          <h2>{deleteState.canDelete ? "¿Querés eliminar tu cuenta?" : "No se puede eliminar todavía"}</h2>
          <p className="muted">{deleteState.canDelete ? "La eliminación es permanente y perderás tus datos de acceso." : deleteState.reason}</p>
          {deleteState.canDelete && <div className="row"><button className="btn btn-primary" onClick={confirmDelete} disabled={busy}>{busy ? "Eliminando…" : "Sí, quiero eliminar mi cuenta"}</button><button className="btn btn-outline" onClick={() => setDeleteState(null)}>No, quiero mantener mi cuenta</button></div>}
        </div>
      </Modal>}
    </div>
  );
}

/* ============================ APP ============================ */

export default function App() {
  // session: null | { type: "cliente", data: user } | { type: "proveedor", data: providerAcc }
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem("arkenas_session") || "null"); } catch { return null; }
  });
  const [view, setView] = useState("home");
  const [data, setData] = useState(null);
  const [eventTypes, setEventTypes] = useState([]);
  const [seed, setSeed] = useState({ base: null, tipo: "", nonce: 0 });
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (session) localStorage.setItem("arkenas_session", JSON.stringify(session)); else localStorage.removeItem("arkenas_session");
  }, [session]);

  // Los tipos de evento se necesitan incluso antes del login para el hero de acceso.
  useEffect(() => {
    let alive = true;
    api.getEventTypes().then((items) => { if (alive) setEventTypes(Array.isArray(items) ? items : []); }).catch(() => { if (alive) setEventTypes([]); });
    return () => { alive = false; };
  }, []);

  // El resto de datos se carga después de iniciar sesión.
  useEffect(() => {
    if (!session) { setData(null); setLoadError(""); return; }
    setLoadError("");
    let alive = true;
    Promise.all([
      api.getEventTypes(),
      api.getProviders(),
      api.getCatalog(),
      api.getUnavailableDates(),
      api.getGeneralComments(),
    ]).then(([loadedEventTypes, providers, catalog, booked, comments]) => {
      if (alive) {
        setEventTypes(Array.isArray(loadedEventTypes) ? loadedEventTypes : []);
        setData({ eventTypes: loadedEventTypes, providers, catalog, booked, comments });
      }
    }).catch((x) => { if (alive) { setLoadError(x.message || "No pudimos cargar los datos del sistema."); setData(null); } });
    return () => { alive = false; };
  }, [session]);

  const goto = (v, s = {}) => {
    setSeed({ base: s.base || null, tipo: s.tipo || "", nonce: Date.now() });
    setView(v);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const logout = () => { localStorage.removeItem("arkenas_token"); localStorage.removeItem("arkenas_session"); setSession(null); setView("home"); };

  const addComment = (c) => setData((d) => ({ ...d, comments: [c, ...d.comments] }));
  const updateProvider = (id, patch) =>
    setData((d) => ({ ...d, providers: d.providers.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  return (
    <div className="ark">
      <style>{CSS}</style>
      {!session ? (
        <AuthScreen
          eventTypes={eventTypes}
          onLogin={(u) => setSession({ type: "cliente", data: u })}
          onProviderLogin={(acc) => setSession({ type: "proveedor", data: acc })}
        />
      ) : session.type === "proveedor" ? (
        <>
          <nav className="nav" aria-label="Panel de proveedor">
            <div className="nav-in">
              <span className="brand" style={{ cursor: "default" }}><Logo /><span>Arkenas</span></span>
              <div className="nav-user prov-only">
                <span className="avatar" aria-hidden="true">{session.data.name.charAt(0).toUpperCase()}</span>
                <button className="logout" onClick={logout}>Cerrar sesión</button>
              </div>
            </div>
          </nav>
          <main>
            {!data ? (
              <div className="loading">{loadError || "Cargando…"}</div>
            ) : (
              <ProviderDashboard providerAcc={session.data} data={data} onUpdate={updateProvider} />
            )}
          </main>
          <footer className="foot">Arkenas · Panel de proveedores</footer>
        </>
      ) : (
        <>
          <Navbar view={view} goto={goto} user={session.data} onLogout={logout} />
          <main>
            {!data ? (
              <div className="loading">{loadError || "Cargando…"}</div>
            ) : view === "home" ? (
              <Home data={data} goto={goto} />
            ) : view === "form" ? (
              <RequestForm key={seed.nonce} data={data} seed={seed} goto={goto} />
            ) : view === "events" ? (
              <ClientEventsPage goto={goto} onLogout={logout} />
            ) : view === "providers" ? (
              <ProvidersPage data={data} user={session.data} onAddComment={addComment} />
            ) : view === "catalog" ? (
              <CatalogPage data={data} goto={goto} />
            ) : view === "account" ? (
              <AccountPage onDeleted={logout} />
            ) : (
              <HelpPage goto={goto} />
            )}
          </main>
          <footer className="foot">Arkenas. Organizamos tu evento de la idea al brindis.</footer>
        </>
      )}
    </div>
  );
}

/* ============================ ESTILOS ============================ */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Figtree:wght@400;500;600;700&display=swap');

.ark{
  --noche:#1B1030; --ciruela:#3A2266; --uva:#5B37A0; --peonia:#D12E68; --rosa:#F0578A;
  --champagne:#F1CF8A; --lila:#F3EDFA; --papel:#FBF9FD; --texto:#241A38; --suave:#6A5E80;
  --linea:#E3D9F0; --ok:#1E8E5A; --error:#C7283F; --gris:#DAD5E0;
  font-family:'Figtree',system-ui,-apple-system,'Segoe UI',sans-serif;
  color:var(--texto); background:var(--papel); min-height:100vh; line-height:1.55;
  -webkit-font-smoothing:antialiased;
}
.ark *,.ark *::before,.ark *::after{box-sizing:border-box}
.ark h1,.ark h2,.ark h3{font-family:'Fraunces',Georgia,'Times New Roman',serif;font-weight:700;line-height:1.1;margin:0;letter-spacing:-.01em}
.ark p{margin:0}
.ark button{font:inherit;cursor:pointer}
.ark button:disabled{cursor:not-allowed}
.ark :focus-visible{outline:3px solid #7A5AF8;outline-offset:2px}
.ark .muted{color:var(--suave)}
.ark .small{font-size:.88rem}
.ark .block{display:block}
.ark .center{text-align:center;justify-content:center;margin-left:auto;margin-right:auto}
.ark .row{display:flex;gap:.8rem;flex-wrap:wrap;margin-top:1.6rem}

/* Botones */
.ark .btn{border:2px solid transparent;border-radius:999px;padding:.8rem 1.5rem;font-weight:600;transition:background .2s,color .2s,transform .1s}
.ark .btn:active:not(:disabled){transform:translateY(1px)}
.ark .btn-primary{background:var(--peonia);color:#fff}
.ark .btn-primary:hover:not(:disabled){background:#B8235A}
.ark .btn-primary:disabled{opacity:.6}
.ark .btn-gold{background:var(--champagne);color:var(--noche)}
.ark .btn-gold:hover{background:#F8DDA5}
.ark .btn-outline{background:transparent;border-color:var(--ciruela);color:var(--ciruela)}
.ark .btn-outline:hover{background:var(--ciruela);color:#fff}
.ark .btn-sm{padding:.55rem 1.1rem;font-size:.92rem}
.ark .block-btn{width:100%;margin-top:.6rem}
.ark .link{background:none;border:0;padding:0;color:var(--peonia);font-weight:600;text-decoration:underline}
.ark .icon-btn{width:38px;height:38px;border-radius:50%;border:0;background:var(--lila);font-size:1.3rem;line-height:1;color:var(--ciruela)}
.ark .icon-btn:disabled{opacity:.35}

/* Barra de navegación */
.ark .nav{position:sticky;top:0;z-index:50;background:rgba(27,16,48,.94);backdrop-filter:blur(10px);color:#fff}
.ark .nav-in{max-width:1200px;margin:0 auto;padding:.75rem 1.5rem;display:flex;align-items:center;gap:1.5rem}
.ark .brand{display:flex;align-items:center;gap:.6rem;background:none;border:0;color:#fff;font-family:'Fraunces',Georgia,serif;font-size:1.55rem;font-weight:700;padding:0}
.ark .nav-links{display:flex;align-items:center;gap:.2rem;margin-left:auto}
.ark .nav-links>button{background:none;border:0;color:rgba(255,255,255,.8);padding:.55rem .95rem;border-radius:999px;font-weight:500}
.ark .nav-links>button:hover{color:#fff}
.ark .nav-links>button.on{background:rgba(255,255,255,.15);color:#fff}
.ark .nav-user{display:flex;align-items:center;gap:.6rem;margin-left:.8rem;padding-left:1rem;border-left:1px solid rgba(255,255,255,.2)}
.ark .nav-user.prov-only{margin-left:auto;border-left:0;padding-left:0}
.ark .avatar{width:34px;height:34px;border-radius:50%;background:var(--champagne);color:var(--noche);display:grid;place-items:center;font-weight:700}
.ark .logout{background:none;border:0;color:rgba(255,255,255,.75);text-decoration:underline;padding:0}
.ark .burger{display:none;margin-left:auto;background:none;border:0;padding:.5rem;flex-direction:column;gap:5px}
.ark .burger span{display:block;width:24px;height:2.5px;background:#fff;border-radius:2px}

/* Hero / carrusel */
.ark .hero{position:relative;overflow:hidden;color:#fff;background:var(--noche);min-height:min(88vh,780px);display:flex}
.ark .hero.backdrop{position:absolute;inset:0;min-height:0}
.ark .slide{position:absolute;inset:0;opacity:0;transition:opacity 1.2s ease}
.ark .slide.on{opacity:1}
.ark .slide-bg{position:absolute;inset:-4%;background-size:cover;background-position:center}
.ark .slide.on .slide-bg{animation:ark-zoom 10s ease-out forwards}
.ark .slide-art{position:absolute;right:5%;top:46%;transform:translateY(-50%);width:min(44vw,500px);opacity:.92}
.ark .hero-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,10,40,.74) 0%,rgba(20,10,40,.28) 55%,rgba(20,10,40,0) 100%)}
.ark .hero-inner{position:relative;z-index:2;width:100%;max-width:1200px;margin:0 auto;padding:6rem 1.5rem 7rem;display:flex;flex-direction:column;justify-content:center}
.ark .hero-text{max-width:560px;animation:ark-rise .9s ease both}
.ark .hero-title{font-size:clamp(2.7rem,7.5vw,5.6rem);letter-spacing:-.02em}
.ark .hero-text p{font-size:clamp(1.05rem,2.2vw,1.3rem);margin:1.1rem 0 2rem;color:rgba(255,255,255,.9);max-width:32ch}
.ark .hero-nav{position:absolute;z-index:3;left:0;right:0;bottom:1rem;max-width:1200px;margin:0 auto;padding:0 1.5rem;display:flex;gap:.7rem;align-items:flex-end}
.ark .hero-tab{flex:1;min-width:0;background:none;border:0;color:rgba(255,255,255,.7);text-align:left;padding:.9rem 0 .2rem;font-size:.86rem}
.ark .hero-tab.on{color:#fff}
.ark .hero-tab .bar{display:block;height:3px;background:rgba(255,255,255,.3);border-radius:2px;overflow:hidden;margin-bottom:.5rem}
.ark .hero-tab .bar i{display:block;height:100%;width:0;background:var(--champagne);animation:ark-fill var(--dur) linear forwards}
.ark .hero:not(.playing) .hero-tab .bar i{animation:none;width:100%}
.ark .hero-tab .lbl{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ark .hero-pause{flex:none;width:36px;height:36px;border-radius:50%;border:1.5px solid rgba(255,255,255,.5);background:rgba(20,10,40,.35);color:#fff;font-size:.7rem}
@keyframes ark-zoom{from{transform:scale(1)}to{transform:scale(1.08)}}
@keyframes ark-fill{from{width:0}to{width:100%}}
@keyframes ark-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}

/* Pantalla de acceso */
.ark .auth{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:flex-end;padding:5rem 6vw 3rem;overflow:hidden;background:var(--noche)}
.ark .auth-brand{position:absolute;z-index:6;top:1.4rem;left:6vw;display:flex;align-items:center;gap:.6rem;color:#fff;font-family:'Fraunces',Georgia,serif;font-size:1.7rem;font-weight:700}
.ark .auth-card{position:relative;z-index:6;width:min(440px,100%);background:rgba(255,255,255,.97);border-radius:26px;padding:1.6rem;box-shadow:0 30px 80px rgba(10,5,25,.5)}
.ark .auth-title{font-size:1.9rem;margin-bottom:.3rem}
.ark .seg{display:grid;grid-template-columns:1fr 1fr;background:var(--lila);border-radius:999px;padding:4px;margin-bottom:1.4rem}
.ark .seg button{border:0;background:none;padding:.6rem;border-radius:999px;font-weight:600;color:var(--suave)}
.ark .seg button.on{background:#fff;color:var(--ciruela);box-shadow:0 1px 6px rgba(58,34,102,.18)}
.ark .demo{margin-top:1rem;font-size:.85rem;color:var(--suave);background:var(--lila);border-radius:10px;padding:.6rem .8rem}
.ark .prov-switch{text-align:center;margin-top:1.2rem;font-size:.92rem;color:var(--suave)}
.ark .back-link{display:block;margin-top:1.2rem;text-align:center;width:100%}
.ark .hero.backdrop .slide-art{right:auto;left:6%;top:30%;width:min(28vw,340px)}
.ark .hero.backdrop .hero-inner{justify-content:flex-end;padding-bottom:6.5rem}
.ark .hero.backdrop .hero-text{max-width:460px}
.ark .hero.backdrop .hero-title{font-size:clamp(2.4rem,5vw,4rem)}
.ark .hero.backdrop .hero-text p{margin-bottom:0}

/* Formularios */
.ark .field{margin-top:1rem}
.ark .field label{display:block;font-weight:600;margin-bottom:.35rem}
.ark .input-wrap{position:relative}
.ark .input{width:100%;padding:.8rem 1rem;border:1.5px solid var(--linea);border-radius:12px;background:#fff;font:inherit;color:inherit}
.ark .input:focus{border-color:var(--uva);outline:none;box-shadow:0 0 0 3px rgba(91,55,160,.2)}
.ark .input.err{border-color:var(--error)}
.ark .textarea{resize:vertical;min-height:90px}
.ark .show-btn{position:absolute;right:.6rem;top:50%;transform:translateY(-50%);background:none;border:0;color:var(--uva);font-weight:600;font-size:.88rem}
.ark .msg-err{color:var(--error);font-size:.9rem;margin-top:.4rem}
.ark .ok-text{color:var(--ok);font-size:.9rem;margin-top:.4rem;font-weight:600}
.ark .notice{background:var(--lila);border-left:4px solid var(--uva);border-radius:8px;padding:.8rem 1rem;color:var(--texto)}
.ark .ok-notice{border-left-color:var(--ok);margin-top:1rem}

/* Secciones */
.ark .wrap{max-width:1200px;margin:0 auto;padding:4rem 1.5rem}
.ark .narrow{max-width:820px}
.ark .page-title{font-size:clamp(2.1rem,5vw,3.3rem)}
.ark .sec-title{font-size:clamp(1.8rem,4vw,2.7rem)}
.ark .sec-sub{color:var(--suave);max-width:58ch;margin-top:.8rem;font-size:1.05rem}
.ark .sub{font-size:1.25rem;margin:1.6rem 0 .8rem}
.ark .loading{padding:6rem 1rem;text-align:center;color:var(--suave)}
.ark .foot{background:var(--noche);color:rgba(255,255,255,.72);padding:2rem 1.5rem;text-align:center;font-size:.92rem}

/* Inicio */
.ark .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:1rem;margin-top:2rem}
.ark .tile{position:relative;overflow:hidden;border:0;border-radius:24px 24px 24px 6px;min-height:200px;color:#fff;text-align:left;padding:1.3rem;display:flex;flex-direction:column;justify-content:flex-end;gap:.3rem}
.ark .tile-art{position:absolute;right:-4%;top:-14%;width:50%;opacity:.55;transition:transform .5s ease}
.ark .tile:hover .tile-art{transform:rotate(-6deg) scale(1.05)}
.ark .tile-name{position:relative;font-family:'Fraunces',Georgia,serif;font-size:1.5rem;font-weight:700}
.ark .tile-tag{position:relative;font-size:.92rem;color:rgba(255,255,255,.88)}
.ark .paths-wrap{padding-top:1rem}
.ark .paths{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));margin-top:2rem;border-top:2px solid var(--noche)}
.ark .path{padding:1.8rem 2rem 1rem 0;display:flex;flex-direction:column;align-items:flex-start;gap:.8rem}
.ark .path+.path{padding-left:2rem;border-left:1px solid var(--linea)}
.ark .path h3{font-size:1.4rem}
.ark .path p{color:var(--suave);flex:1}

/* Formulario de solicitud */
.ark .fblock{padding:2rem 0;border-top:1px solid var(--linea)}
.ark .fblock:first-of-type{margin-top:1.5rem}
.ark .fblock h2{font-size:1.55rem;display:flex;align-items:center;gap:.7rem;flex-wrap:wrap}
.ark .fblock .hint,.ark .hint{color:var(--suave);margin:.3rem 0 1rem}
.ark .req{font-family:'Figtree',system-ui,sans-serif;font-size:.78rem;font-weight:600;background:var(--lila);color:var(--ciruela);padding:.2rem .6rem;border-radius:999px}
.ark .chips{display:flex;flex-wrap:wrap;gap:.5rem}
.ark .chips.col{flex-direction:column;align-items:flex-start}
.ark .chips.col .chip{border-radius:18px}
.ark .fblock .chips{margin-top:.9rem}
.ark .chip{padding:.6rem 1.1rem;border-radius:999px;border:1.5px solid var(--linea);background:#fff;font-weight:600;color:var(--texto);text-align:left}
.ark .chip:hover{border-color:var(--uva)}
.ark .chip.on{background:var(--noche);border-color:var(--noche);color:#fff}
.ark .drop{width:100%;display:flex;flex-direction:column;gap:.2rem;align-items:center;padding:1.6rem 1rem;border:2px dashed #C7B7E0;border-radius:16px;background:#fff;color:var(--ciruela)}
.ark .drop:hover:not(:disabled){background:var(--lila)}
.ark .drop:disabled{opacity:.5;cursor:not-allowed}
.ark .thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:.6rem;margin-top:1rem}
.ark .thumb{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--lila)}
.ark .thumb img{width:100%;height:100%;object-fit:cover;display:block}
.ark .thumb button{position:absolute;top:5px;right:5px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(27,16,48,.8);color:#fff;font-size:1rem;line-height:1}
.ark .svc-list{display:flex;flex-direction:column;gap:.7rem}
.ark .svc{border:1.5px solid var(--linea);border-radius:16px;background:#fff;overflow:hidden}
.ark .svc.on{border-color:var(--uva)}
.ark .svc-head{display:flex;gap:1rem;align-items:center;width:100%;padding:1rem 1.2rem;background:none;border:0;text-align:left;color:inherit}
.ark .check{width:26px;height:26px;border-radius:8px;border:2px solid #C7B7E0;display:grid;place-items:center;flex:none;font-weight:700;font-size:.9rem}
.ark .svc.on .check{background:var(--uva);border-color:var(--uva);color:#fff}
.ark .svc-body{padding:0 1.2rem 1.2rem;display:grid;grid-template-columns:200px 1fr;gap:1rem}
.ark .svc-body .field{margin-top:0}
.ark .switch-row{display:flex;gap:1rem;align-items:center;background:none;border:0;padding:0;text-align:left;color:inherit}
.ark .switch{position:relative;width:48px;height:28px;border-radius:999px;background:#C9C1D6;flex:none;transition:background .2s}
.ark .switch i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.ark .switch.on{background:var(--uva)}
.ark .switch.on i{transform:translateX(20px)}
.ark .base-banner{margin-top:1.6rem;display:flex;gap:1rem;align-items:center;justify-content:space-between;flex-wrap:wrap;background:var(--lila);border-radius:16px;padding:1rem 1.3rem}
.ark .picked{margin-top:.8rem;font-weight:600;color:var(--ciruela)}
.ark .submit-bar{position:sticky;bottom:0;padding:1rem 0;background:linear-gradient(to top,var(--papel) 70%,transparent);border-top:0}
.ark .submit-bar .btn{width:100%;padding:1rem}
.ark .success{padding-top:6rem;text-align:center}
.ark .tick{width:76px;height:76px;border-radius:50%;background:var(--ok);color:#fff;font-size:2.4rem;display:grid;place-items:center;margin:0 auto 1.4rem}

/* Calendario */
.ark .cal{background:#fff;border:1.5px solid var(--linea);border-radius:18px;padding:1rem;max-width:390px}
.ark .cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:.7rem}
.ark .cal-head strong{font-family:'Fraunces',Georgia,serif;font-size:1.15rem}
.ark .cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.ark .cal-dow{text-align:center;font-size:.78rem;color:var(--suave);padding:.2rem 0;font-weight:600}
.ark .cal-day{aspect-ratio:1;border:0;border-radius:10px;background:var(--lila);color:var(--texto);font-weight:600;padding:0}
.ark .cal-day:hover:not(:disabled){background:var(--uva);color:#fff}
.ark .cal-day.sel{background:var(--peonia);color:#fff}
.ark .cal-day.booked{background:var(--gris);color:#7C7689;text-decoration:line-through}
.ark .cal-day.past{background:transparent;color:#B5AEC3}
.ark .cal-legend{display:flex;gap:1rem;flex-wrap:wrap;margin-top:.9rem;font-size:.82rem;color:var(--suave)}
.ark .cal-legend span{display:flex;align-items:center;gap:.4rem}
.ark .sw{display:inline-block;width:14px;height:14px;border-radius:4px}
.ark .sw.free{background:var(--lila);border:1px solid var(--linea)}
.ark .sw.booked{background:var(--gris)}
.ark .sw.sel{background:var(--peonia)}

/* Proveedores */
.ark .prov{padding:2.4rem 0;border-top:1px solid var(--linea)}
.ark .prov:first-of-type{margin-top:2rem;border-top:2px solid var(--noche)}
.ark .prov-head{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:flex-end;margin-bottom:1.2rem}
.ark .prov-head h2{font-size:1.9rem;margin-bottom:.3rem}
.ark .prov-score{display:flex;align-items:center;gap:.6rem;font-weight:600}
.ark .stars .f{color:#E0A100}
.ark .stars .e{color:#D8D0E4}
.ark .works{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.8rem}
.ark .work{aspect-ratio:4/3;border-radius:16px 16px 16px 4px;color:#fff;display:flex;flex-direction:column;justify-content:flex-end;padding:.9rem 1rem}
.ark .work span{font-size:.86rem;color:rgba(255,255,255,.85)}

/* Comentarios de clientes */
.ark .rev-section{padding-top:.5rem;margin-top:1rem;border-top:2px solid var(--noche)}
.ark .rev-head{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:flex-end;margin:2rem 0 1.4rem}
.ark .rev-summary{display:flex;align-items:center;gap:.6rem;font-weight:600;color:var(--ciruela)}
.ark .reviews{list-style:none;margin:0 0 1.6rem;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1rem}
.ark .reviews li{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:1rem 1.1rem}
.ark .rev-top{display:flex;justify-content:space-between;gap:.6rem;margin-bottom:.4rem}
.ark .rev-chips{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0}
.ark .rev-chip{display:flex;align-items:center;gap:.3rem;background:var(--lila);border-radius:999px;padding:.2rem .6rem;font-size:.8rem;color:var(--ciruela);font-weight:600}
.ark .review-box{margin-top:1.4rem;max-width:560px}
.ark .review-box .sub{margin-top:0}
.ark .star-input{display:flex;gap:.2rem}
.ark .star-input button{background:none;border:0;font-size:1.9rem;line-height:1;padding:0 .1rem}
.ark .star-input .f{color:#E0A100}
.ark .star-input .e{color:#CFC6DD}
.ark .star-picker-row{display:flex;align-items:center;gap:.8rem;margin:.6rem 0;flex-wrap:wrap}
.ark .spr-label{min-width:150px;font-weight:600;font-size:.92rem}
.ark .pr-ratings{background:var(--lila);border-radius:14px;padding:1rem 1.1rem;margin:1rem 0}

/* Ayuda / chat */
.ark .help{display:grid;grid-template-columns:1fr 1fr;gap:3rem;align-items:start}
.ark .chat{border:1.5px solid var(--linea);border-radius:22px;background:#fff;display:flex;flex-direction:column;height:min(580px,72vh);overflow:hidden}
.ark .chat-log{flex:1;overflow-y:auto;padding:1.2rem;display:flex;flex-direction:column;gap:.7rem}
.ark .b{max-width:82%;padding:.7rem 1rem;border-radius:16px}
.ark .b.admin{background:var(--lila);align-self:flex-start;border-bottom-left-radius:4px}
.ark .b.me{background:var(--ciruela);color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
.ark .b.sys{align-self:center;font-size:.86rem;color:var(--suave);text-align:center;padding:.2rem}
.ark .chat-in{display:flex;gap:.6rem;padding:.8rem;border-top:1px solid var(--linea)}

/* Catálogo */
.ark .cat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:1.4rem}
.ark .cat-card{background:#fff;border-radius:22px;overflow:hidden;border:1px solid var(--linea);display:flex;flex-direction:column}
.ark .cat-vis{position:relative;height:150px;overflow:hidden;color:#fff}
.ark .cat-vis.tall{height:190px}
.ark .cat-art{position:absolute;right:-2%;top:-14%;width:58%;opacity:.6}
.ark .cat-badge{position:absolute;left:1rem;bottom:.9rem;background:rgba(20,10,40,.55);backdrop-filter:blur(6px);padding:.25rem .8rem;border-radius:999px;font-size:.84rem;font-weight:600}
.ark .cat-body{padding:1.3rem;display:flex;flex-direction:column;gap:.6rem;flex:1}
.ark .cat-body h2{font-size:1.4rem}
.ark .cat-body p{flex:1}
.ark .cat-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;margin-top:.6rem}
.ark .price{font-family:'Fraunces',Georgia,serif;font-size:1.5rem;font-weight:700;color:var(--ciruela)}
.ark .modal-back{position:fixed;inset:0;background:rgba(20,10,40,.62);display:grid;place-items:center;padding:1rem;z-index:100}
.ark .modal{background:#fff;border-radius:26px;max-width:580px;width:100%;max-height:92vh;overflow:auto}
.ark .modal-body{padding:1.6rem}
.ark .modal-body h2{font-size:1.9rem;margin-bottom:.5rem}
.ark .detail{margin:1.2rem 0 0;display:grid;gap:.6rem}
.ark .detail div{display:flex;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--linea);padding-bottom:.6rem}
.ark .detail dt{color:var(--suave)}
.ark .detail dd{margin:0;font-weight:600;text-align:right}
.ark .incl{margin:0;padding-left:1.2rem;display:grid;gap:.3rem}

/* Responsive */
@media (max-width:980px){
  .ark .hero.backdrop .hero-inner,.ark .hero.backdrop .hero-nav{display:none}
  .ark .auth{justify-content:center}
  .ark .auth-brand{left:1.5rem}
  .ark .help{grid-template-columns:1fr;gap:2rem}
}
@media (max-width:860px){
  .ark .burger{display:flex}
  .ark .nav-links{display:none;position:absolute;top:100%;left:0;right:0;flex-direction:column;align-items:stretch;background:var(--noche);padding:.5rem 1rem 1.2rem;margin:0}
  .ark .nav-links.open{display:flex}
  .ark .nav-links>button{text-align:left;padding:.8rem 1rem}
  .ark .nav-user{margin:.6rem 0 0;padding:.8rem 1rem 0;border-left:0;border-top:1px solid rgba(255,255,255,.2)}
  .ark .paths{grid-template-columns:1fr}
  .ark .path{padding:1.6rem 0}
  .ark .path+.path{padding-left:0;border-left:0;border-top:1px solid var(--linea)}
}
@media (max-width:640px){
  .ark .wrap{padding:3rem 1.2rem}
  .ark .hero-tab .lbl{display:none}
  .ark .slide-art{width:70vw;right:-14%;top:34%;opacity:.55}
  .ark .hero-inner{padding:4rem 1.2rem 6.5rem;justify-content:flex-end}
  .ark .svc-body{grid-template-columns:1fr}
  .ark .auth{padding:4.6rem 1rem 2rem}
  .ark .spr-label{min-width:100%}
}
@media (prefers-reduced-motion:reduce){
  .ark .slide{transition:none}
  .ark .slide.on .slide-bg,.ark .hero-text{animation:none}
  .ark .tile-art{transition:none}
}
`;

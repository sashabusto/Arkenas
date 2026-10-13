import React, { useState, useEffect, useMemo, useRef } from "react";

/* =====================================================================
   ARKENAS · Organizador de eventos
   Front-end en React + Vite conectado al gateway Node/Express y a la
   API Python/FastAPI con MySQL.

   CAPA DE DATOS
   ---------------------------------------------------------------------
   La interfaz usa endpoints reales para autenticación, eventos, catálogo,
   proveedores, sugerencias, chat privado con soporte, comentarios,
   reportes, pagos de seña y gestión de cuenta. El frontend solo presenta
   estas reglas; las validaciones de permisos se repiten en backend.

   FUNCIONES PRINCIPALES
   - Clientes: registro/login por correo o DNI/CUIT, creación y modificación
     de eventos, cancelación con anticipación mínima, seña, proveedores,
     sugerencias, chat, comentarios, reportes y eliminación de cuenta.
   - Proveedores: login creado por administrador, edición de perfil y galería.
   - Administrador: reportes, evaluaciones, altas/bajas de proveedores y
     clientes, orden del catálogo y atención del chat de soporte.

   FOTOS
   Las imágenes se validan en frontend y backend. Los nuevos archivos se
   guardan en /uploads y las galerías existentes pueden conservar rutas
   locales /Imagenes además de las rutas persistentes /uploads.
   ===================================================================== */

/* ============================ DATOS DE EJEMPLO ============================ */

const EVENT_TYPES = [
  {
    id: "casamiento",
    name: "Casamientos",
    tagline: "El día que soñaron, con cada detalle resuelto.",
    art: "rings",
    grad: "linear-gradient(135deg,#2A1650 0%,#6B2C8F 55%,#E8457C 130%)",
    img: "/Imagenes/Casamiento/casamiento.jpg",
  },
  {
    id: "xv",
    name: "Fiestas de XV",
    tagline: "Una entrada inolvidable para los quince.",
    art: "stars",
    grad: "linear-gradient(135deg,#3D1467 0%,#B62F86 55%,#FF8A6B 130%)",
    img: "/Imagenes/XV/Quince.jpg",
  },
  {
    id: "cumple",
    name: "Cumpleaños",
    tagline: "Globos, música y todos tus invitados sonriendo.",
    art: "balloons",
    grad: "linear-gradient(135deg,#1B2568 0%,#5B37A0 55%,#FFAE5E 135%)",
    img: "/Imagenes/Cumple/cumplee.jpg",
  },
  {
    id: "corporativo",
    name: "Eventos corporativos",
    tagline: "Lanzamientos, cócteles y cierres de año con oficio.",
    art: "squares",
    grad: "linear-gradient(135deg,#0F1B33 0%,#1F4F6B 55%,#3FB6A8 135%)",
    img: "/Imagenes/Corporativo/corp.jpg",
  },
  {
    id: "babyshower",
    name: "Baby shower",
    tagline: "Una bienvenida tierna para el bebé que viene.",
    art: "moon",
    grad: "linear-gradient(135deg,#2E4585 0%,#6F86D6 55%,#E9A6C0 135%)",
    img: "/Imagenes/BabyShower/bs.jpg",
  },
  {
    id: "egresados",
    name: "Egresados",
    tagline: "El último baile juntos, a lo grande.",
    art: "cap",
    grad: "linear-gradient(135deg,#1B1244 0%,#7A2FE0 55%,#F0479A 135%)",
    img: "/Imagenes/Egresados/prom.jpg",
  },
];

// Los "works" de cada proveedor son su propia galería (= tabla FotosProveedor).
// Los proveedores la editan desde su panel (ver ProviderDashboard más abajo).
const PROVIDERS = [
  {
    id: "catering",
    name: "Sabores del Plata",
    category: "Catering",
    desc: "Menús de autor, finger food y barra de tragos.",
    tint: "#D12E68",
    obsHint:
      "Restricciones alimentarias (celiaquía, intolerancias, alergias) y preferencias de menú.",
    works: [
      { title: "Casamiento en quinta", note: "120 invitados", img: "/Imagenes/Casamiento/quinta.jpg" },
      { title: "Cóctel de lanzamiento", note: "Finger food y barra", img: "/Imagenes/Corporativo/coctel.jpg" },
      { title: "XV temática mar", note: "Menú de cinco pasos", img: "/Imagenes/Catering/agua.jpg" },
    ],
  },
  {
    id: "floreria",
    name: "Florería Pétalo",
    category: "Florería",
    desc: "Centros de mesa, arcos florales y ramos de novia.",
    tint: "#7A3FB8",
    obsHint: "Flores y colores preferidos, y si alguien en el evento es alérgico a alguna.",
    works: [
      { title: "Arco de peonías", note: "Ceremonia al aire libre", img: "/Imagenes/Decoracion/arcopeonias.jpg" },
      { title: "Centros de mesa bajos", note: "Flores de estación", img: "/Imagenes/Decoracion/centromesa.jpg" },
      { title: "Ramo y boutonnière", note: "Paleta rosa y marfil", img: "/Imagenes/Decoracion/ramo.jpg" },
    ],
  },
  {
    id: "decoracion",
    name: "Atelier Deco",
    category: "Decoración y ambientación",
    desc: "Ambientación completa, mobiliario y estilismo por temática.",
    tint: "#2E7D9A",
    obsHint: "Colores, estilo, objetos que quieras incluir o evitar.",
    works: [
      { title: "Boho chic", note: "Macramé y madera clara", img: "/Imagenes/Decoracion/boho.jpg" },
      { title: "Noche dorada", note: "Iluminación cálida", img: "/Imagenes/Decoracion/dorado.jpg" },
      { title: "Fiesta neón", note: "Egresados", img: "/Imagenes/Decoracion/neonfiesta.jpg" },
    ],
  },
  {
    id: "sonido",
    name: "Onda Sonido y Luces",
    category: "DJ, sonido e iluminación",
    desc: "DJ, sonido profesional, pista iluminada y pantallas.",
    tint: "#3A2266",
    obsHint: "Géneros musicales, momentos clave (vals, cotillón) y canciones que no pueden faltar.",
    works: [
      { title: "Pista de baile LED", note: "Fiesta de 15", img: "/Imagenes/Decoracion/led.jpg" },
      { title: "Sonido para ceremonia", note: "Micrófonos inalámbricos", img: "/Imagenes/Decoracion/microfono.jpg" },
      { title: "Show de luces", note: "Cierre de año corporativo", img: "/Imagenes/Decoracion/luces.jpg" },
    ],
  },
  {
    id: "dulces",
    name: "Dulce Mesa",
    category: "Tortas y candy bar",
    desc: "Tortas personalizadas, mesas dulces y candy bars.",
    tint: "#C9622F",
    obsHint: "Sabores, diseño de la torta y restricciones (sin TACC, sin lactosa, etc.).",
    works: [
      { title: "Torta de tres pisos", note: "Casamiento", img: "/Imagenes/Catering/torta.jpg" },
      { title: "Candy bar infantil", note: "Tema safari", img: "/Imagenes/Catering/candybar.jpg" },
      { title: "Mesa dulce rosa", note: "XV", img: "/Imagenes/Catering/Mesadulcerosa.jpg" },
    ],
  },
  {
    id: "entretenimiento",
    name: "Diversión Eventos",
    category: "Entretenimiento y animación",
    desc: "Animación, shows, juegos y propuestas interactivas para todo tipo de eventos.",
    tint: "#E85D75",
    obsHint: "Indicá qué tipo de entretenimiento querés, edades, temática o actividades.",
    works: [
      { title: "Animación para XV", note: "Juegos y coreografías", img: "/Imagenes/Decoracion/entretenimiento.jpg" },
      { title: "Show infantil", note: "Animación temática", img: "/Imagenes/Decoracion/entretenimientonenes.jpg" },
      { title: "Cabina 360", note: "Eventos sociales", img: "/Imagenes/Decoracion/foto.jpg" },
    ],
  },
];

// Los precios son de ejemplo: los reemplaza la base de datos.
const CATALOG = [
  { id: "cat1", name: "Casamiento íntimo en jardín", type: "casamiento", theme: "Bohemio con flores silvestres", img: "/Imagenes/Casamiento/jardin.jpg", guests: 80, price: 3200000, services: ["catering", "floreria", "decoracion", "sonido"], desc: "Ceremonia y fiesta al aire libre para 80 personas, con menú de cuatro pasos y decoración floral." },
  { id: "cat2", name: "XV Glam rosa y dorado", type: "xv", theme: "Glamour rosa y dorado", img: "/Imagenes/XVrosa/QuinceRosa.jpg", guests: 120, price: 2400000, services: ["catering", "decoracion", "sonido", "dulces"], desc: "Ambientación completa, pista iluminada, vals coreografiado y mesa dulce a tono." },
  { id: "cat3", name: "Cumple infantil aventura", type: "cumple", theme: "Exploradores y safari", img: "/Imagenes/Cumplenene/infantil.jpg", guests: 40, price: 650000, services: ["decoracion", "dulces", "sonido"], desc: "Candy bar temático, decoración con globos y animación musical para chicos." },
  { id: "cat4", name: "Cóctel corporativo", type: "corporativo", theme: "Minimalista y elegante", img: "/Imagenes/Corporativo/cocorpo.jpg", guests: 100, price: 1450000, services: ["catering", "sonido", "decoracion"], desc: "Recepción de dos horas con finger food, barra de tragos y ambientación sobria." },
  { id: "cat5", name: "Baby shower nubes", type: "babyshower", theme: "Nubes y luna en tonos pastel", img: "/Imagenes/BabyShowerNube/Nube.jpg", guests: 30, price: 480000, services: ["decoracion", "dulces", "floreria"], desc: "Ambientación suave, torta personalizada y centros de mesa florales." },
  { id: "cat6", name: "Fiesta de egresados neón", type: "egresados", theme: "Neón y pista de baile", img: "/Imagenes/Neon/egreneon.jpg", guests: 150, price: 1750000, services: ["catering", "sonido", "decoracion"], desc: "Pista LED, DJ hasta el amanecer y cena informal para toda la promoción." },
];

// Las credenciales reales viven en MySQL/TiDB y se validan en el backend.
// No se almacenan contraseñas en el bundle de React.

/* ============================ UTILIDADES ============================ */

const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const fmtDate = (s) => fromISO(s).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const money = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
const wait = (ms = 450) => new Promise((r) => setTimeout(r, ms));

const BOOKED_DATES = [12, 13, 19, 26, 27, 33, 40, 41, 47, 54].map((n) => toISO(addDays(n)));

// Comentarios generales de ejemplo. providerRatings guarda la puntuación que
// ese cliente le puso a cada proveedor que contrató (ver ComentarioProveedor
// sugerida arriba). serviceRating es la puntuación general a Arkenas.
const GENERAL_COMMENTS = [
  {
    id: 1,
    user: "Lucía M.",
    serviceRating: 5,
    providerRatings: { catering: 5, decoracion: 4 },
    text: "Nos ayudaron a armar todo el casamiento en un mes. El equipo de Arkenas estuvo encima de cada detalle y el catering fue un lujo.",
    date: "marzo de 2026",
  },
  {
    id: 2,
    user: "Martín G.",
    serviceRating: 4,
    providerRatings: { sonido: 5 },
    text: "Muy buena organización general. La comunicación fue clave para resolver algunos cambios de último momento.",
    date: "enero de 2026",
  },
  {
    id: 3,
    user: "Valentina C.",
    serviceRating: 5,
    providerRatings: {},
    text: "Todavía no contraté ningún proveedor, pero el acompañamiento para armar el presupuesto fue excelente.",
    date: "abril de 2026",
  },
];

/* ============================ CAPA DE DATOS (backend real) ============================ */

const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = typeof window !== "undefined" ? localStorage.getItem("arkenas_token") : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const isForm = options.body instanceof FormData;
  if (options.body !== undefined && !isForm && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw {
      field: "general",
      message: "No pudimos comunicarnos con Arkenas. Revisá tu conexión.",
    };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw data?.error || data?.detail || {
      field: "general",
      message: "Ocurrió un error al comunicarse con el servidor.",
    };
  }
  return data;
}

/*
 * El diseño original usa ids amigables ("catering", "sonido", etc.).
 * La BD usa CUIT. Conservamos los ids originales para no romper la UI
 * y guardamos el CUIT en `cuit` para las llamadas reales al backend.
 */
const PROVIDER_CUITS = {
  catering: 20111111116,
  sonido: 20222222223,
  decoracion: 20333333334,
  dulces: 20444444445,
};

const providerUiIdFromCuit = (cuit) => {
  const entry = Object.entries(PROVIDER_CUITS).find(([, value]) => Number(value) === Number(cuit));
  return entry ? entry[0] : String(cuit);
};

const providerServiceDetail = (provider, guestCount, current = {}) => {
  const category = String(provider?.category || "").toLowerCase();
  const guests = Math.max(1, Number(guestCount) || 1);
  if (category.includes("catering")) return { mainLabel: "Mozos", mainQty: current.mainQty ?? Math.max(1, Math.ceil(guests / 20)), extraLabel: "Comidas especiales", extraQty: current.extraQty ?? 0 };
  if (category.includes("entreten") || category.includes("anim")) return { mainLabel: "Animadores", mainQty: current.mainQty ?? Math.max(1, Math.ceil(guests / 40)), extraLabel: "Personajes / shows", extraQty: current.extraQty ?? 0 };
  if (category.includes("sonido") || category.includes("dj") || category.includes("ilumin")) return { mainLabel: "Técnicos / DJ", mainQty: current.mainQty ?? 1, extraLabel: "Equipos extra", extraQty: current.extraQty ?? 0 };
  if (category.includes("dulce") || category.includes("torta") || category.includes("candy")) return { mainLabel: "Porciones", mainQty: current.mainQty ?? guests, extraLabel: "Diseños / productos especiales", extraQty: current.extraQty ?? 0 };
  if (category.includes("flor")) return { mainLabel: "Centros / arreglos", mainQty: current.mainQty ?? Math.max(1, Math.ceil(guests / 10)), extraLabel: "Arreglos especiales", extraQty: current.extraQty ?? 0 };
  if (category.includes("decor")) return { mainLabel: "Equipo de montaje", mainQty: current.mainQty ?? Math.max(1, Math.ceil(guests / 60)), extraLabel: "Ítems especiales", extraQty: current.extraQty ?? 0 };
  return { mainLabel: "Personal / unidades", mainQty: current.mainQty ?? 1, extraLabel: "Extras", extraQty: current.extraQty ?? 0 };
};

function calculateProviderPrice(provider, detail = {}) {
  const category = String(provider.category || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const extras = [];

  // Si el proveedor ya tiene un precio cargado,
  // lo usamos como base. Si no, usamos uno por categoría.
  let base = Number(
    provider.price ??
    provider.precio ??
    provider.precioBase ??
    provider.precio_base ??
    0
  );

  // =========================
  // CATERING
  // =========================
  if (category.includes("catering")) {
    if (!base) base = 120000;

    const mozos = Number(
      detail.mozos ??
      detail.mainQty ??
      0
    );

    const comidasEspeciales = Number(
      detail.comidasEspeciales ??
      detail.extraQty ??
      0
    );

    if (mozos > 0) {
      const unitPrice = 25000;
      const subtotal = mozos * unitPrice;

      extras.push({
        label: `${mozos} mozos`,
        unitPrice,
        subtotal,
      });
    }

    if (comidasEspeciales > 0) {
      const unitPrice = 12000;
      const subtotal = comidasEspeciales * unitPrice;

      extras.push({
        label: `${comidasEspeciales} comidas especiales`,
        unitPrice,
        subtotal,
      });
    }
  }

  // =========================
  // DJ / SONIDO / ILUMINACIÓN
  // =========================
  else if (
    category.includes("dj") ||
    category.includes("sonido") ||
    category.includes("iluminacion")
  ) {
    if (!base) base = 90000;

    const tecnicos = Number(
      detail.tecnicos ??
      detail.mainQty ??
      0
    );

    const equipos = Number(
      detail.equipos ??
      detail.extraQty ??
      0
    );

    if (tecnicos > 0) {
      const unitPrice = 30000;
      const subtotal = tecnicos * unitPrice;

      extras.push({
        label: `${tecnicos} técnicos / DJ`,
        unitPrice,
        subtotal,
      });
    }

    if (equipos > 0) {
      const unitPrice = 45000;
      const subtotal = equipos * unitPrice;

      extras.push({
        label: `${equipos} equipos extra`,
        unitPrice,
        subtotal,
      });
    }
  }

  // =========================
  // TORTAS / CANDY BAR
  // =========================
  else if (
    category.includes("torta") ||
    category.includes("candy")
  ) {
    if (!base) base = 80000;

    const porciones = Number(
      detail.porciones ??
      detail.mainQty ??
      0
    );

    const especiales = Number(
      detail.productosEspeciales ??
      detail.extraQty ??
      0
    );

    if (porciones > 0) {
      const unitPrice = 3500;
      const subtotal = porciones * unitPrice;

      extras.push({
        label: `${porciones} porciones`,
        unitPrice,
        subtotal,
      });
    }

    if (especiales > 0) {
      const unitPrice = 15000;
      const subtotal = especiales * unitPrice;

      extras.push({
        label: `${especiales} diseños / productos especiales`,
        unitPrice,
        subtotal,
      });
    }
  }

  // =========================
  // ENTRETENIMIENTO
  // =========================
  else if (
    category.includes("entretenimiento") ||
    category.includes("animacion") ||
    category.includes("animador")
  ) {
    if (!base) base = 100000;

    const animadores = Number(
      detail.animadores ??
      detail.mainQty ??
      0
    );

    const personajes = Number(
      detail.personajes ??
      detail.extraQty ??
      0
    );

    if (animadores > 0) {
      const unitPrice = 30000;
      const subtotal = animadores * unitPrice;

      extras.push({
        label: `${animadores} animadores`,
        unitPrice,
        subtotal,
      });
    }

    if (personajes > 0) {
      const unitPrice = 40000;
      const subtotal = personajes * unitPrice;

      extras.push({
        label: `${personajes} personajes`,
        unitPrice,
        subtotal,
      });
    }
  }

  // =========================
  // DECORACIÓN
  // =========================
  else if (category.includes("decor")) {
    if (!base) base = 110000;

    const montaje = Number(
      detail.montaje ??
      detail.equipoMontaje ??
      detail.mainQty ??
      0
    );

    const adicionales = Number(
      detail.extras ??
      detail.extraQty ??
      0
    );

    if (montaje > 0) {
      const unitPrice = 28000;
      const subtotal = montaje * unitPrice;

      extras.push({
        label: `${montaje} personal de montaje`,
        unitPrice,
        subtotal,
      });
    }

    if (adicionales > 0) {
      const unitPrice = 20000;
      const subtotal = adicionales * unitPrice;

      extras.push({
        label: `${adicionales} extras`,
        unitPrice,
        subtotal,
      });
    }
  }

  // =========================
  // OTROS / SERVICIO DE PRUEBA
  // =========================
  else {
    if (!base) base = 50000;

    const cantidad = Number(
      detail.mainQty ??
      detail.cantidad ??
      1
    );

    const extrasCantidad = Number(
      detail.extraQty ??
      detail.extras ??
      0
    );

    if (cantidad > 1) {
      const unitPrice = 20000;
      const subtotal = (cantidad - 1) * unitPrice;

      extras.push({
        label: `${cantidad - 1} unidades adicionales`,
        unitPrice,
        subtotal,
      });
    }

    if (extrasCantidad > 0) {
      const unitPrice = 15000;
      const subtotal = extrasCantidad * unitPrice;

      extras.push({
        label: `${extrasCantidad} extras`,
        unitPrice,
        subtotal,
      });
    }
  }

  const extrasTotal = extras.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  return {
    base,
    extras,
    total: base + extrasTotal,
  };
}

const formatPrice = (value) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const providerCuitFromUiId = (id) => {
  if (Object.prototype.hasOwnProperty.call(PROVIDER_CUITS, id)) return PROVIDER_CUITS[id];
  const n = Number(id);
  return Number.isFinite(n) ? n : null;
};

const catalogUiIdFromDbId = (id) => `cat${id}`;
const catalogDbIdFromUiId = (id) => {
  if (id === null || id === undefined || id === "") return null;
  const m = String(id).match(/^cat(\d+)$/);
  const n = m ? Number(m[1]) : Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const manualProviderFor = (id, name) =>
  PROVIDERS.find((p) => p.id === id) ||
  PROVIDERS.find((p) => p.name.toLowerCase() === String(name || "").toLowerCase());

const manualCatalogFor = (dbId, name) =>
  CATALOG.find((c) => c.id === catalogUiIdFromDbId(dbId)) ||
  CATALOG.find((c) => c.name.toLowerCase() === String(name || "").toLowerCase());

const api = {
  // POST /api/auth/login
  async login({ usuario, password, dni }) {
    const rawUser = usuario.trim();
    const rawDni = dni.trim();

    // El backend real autentica por correo o DNI/CUIT.
    // Conservamos los dos campos del diseño original: si "Usuario"
    // contiene un correo usamos ese valor; de lo contrario usamos el DNI.
    const identificador = rawUser.includes("@") ? rawUser : rawDni;

    if (!identificador) {
      throw { field: "usuario", message: "Ingresá tu correo o DNI." };
    }

    const u = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identificador, password }),
    });

    const contrataciones = (u.contrataciones || []).map((cuit) => providerUiIdFromCuit(cuit));
    localStorage.setItem("arkenas_token", u.token);

    return {
      ...u,
      usuario: u.usuario || u.correo,
      correo: u.correo || u.usuario,
      dni: String(u.dni ?? u.id ?? ""),
      contrataciones,
      contratacionesCalificables: (u.contratacionesCalificables || []).map((cuit) => providerUiIdFromCuit(cuit)),
    };
  },

  // POST /api/auth/registro
  async register({ nombre, telefono, dni, usuario, password, repetirPassword, mayorEdad, tipoCuenta, codigoAdmin }) {
    return request("/api/auth/registro", {
      method: "POST",
      body: JSON.stringify({
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        dni: dni.trim(),
        correo: usuario.trim(),
        password,
        repetirPassword: repetirPassword ?? password,
        mayorEdad: !!mayorEdad,
        tipoCuenta: tipoCuenta || "cliente",
        codigoAdmin: tipoCuenta === "admin" ? String(codigoAdmin || "").trim() : null,
      }),
    });
  },

  // POST /api/proveedores/login
  async providerLogin({ usuario, password }) {
    const acc = await request("/api/proveedores/login", {
      method: "POST",
      body: JSON.stringify({ usuario: usuario.trim(), password }),
    });

    const providerId = providerUiIdFromCuit(acc.cuit);
    localStorage.setItem("arkenas_token", acc.token);
    return {
      ...acc,
      providerId,
      cuit: Number(acc.cuit),
      name: acc.name,
    };
  },

  // GET /api/tipos-evento
  async getEventTypes() {
    const rows = await request("/api/tipos-evento");
    return rows.map((row) => {
      const manual = EVENT_TYPES.find((t) => t.id === row.id);
      return {
        ...manual,
        ...row,
        // La BD manda el contenido; el diseño conserva la foto local
        // cuando todavía no hay Imagen almacenada.
        img: row.img || manual?.img || "",
      };
    });
  },

  // GET /api/proveedores
  async getProviders() {
    const rows = await request("/api/proveedores");

    const dbProviders = rows.map((row) => {
      const uiId = providerUiIdFromCuit(row.cuit);
      const manual = manualProviderFor(uiId, row.name);
      return {
        ...manual,
        ...row,
        id: uiId,
        cuit: Number(row.cuit),
        works: (() => {
          const sourceWorks = row.works && row.works.length ? row.works : manual?.works || [];
          const seen = new Set();
          return sourceWorks
            .map((w, idx) => ({
              ...w,
              id: w.id ?? `${uiId}-${idx + 1}`,
              img: w.img || manual?.works?.[idx]?.img || "",
            }))
            .filter((w) => {
              const key = String(w.img || `${w.title}|${w.note}`).trim().toLowerCase();
              if (!key || seen.has(key)) return false;
              seen.add(key);
              return true;
            })
            .slice(0, 3);
        })(),
        tint: row.tint || manual?.tint || "#3A2266",
        obsHint: row.obsHint || manual?.obsHint || "Indicá tus preferencias.",
      };
    });

    // Conservamos en la página pública los proveedores que diseñaste
    // pero que todavía no existen en la BD; no se ofrecen como servicio
    // contratable hasta que un administrador los cree en la BD.
    const existing = new Set(dbProviders.map((p) => p.id));
    const manualOnly = PROVIDERS
      .filter((p) => !existing.has(p.id))
      .map((p) => ({ ...p, cuit: null, dbBacked: false }));

    return [...dbProviders.map((p) => ({ ...p, dbBacked: true })), ...manualOnly];
  },

  // GET /api/catalogo
  async getCatalog() {
    const rows = await request("/api/catalogo");

    return rows.map((row) => {
      const manual = manualCatalogFor(row.id, row.name);
      return {
        ...manual,
        ...row,
        id: catalogUiIdFromDbId(row.id),
        img: row.img || manual?.img || "",
        services: (row.services || []).map((cuit) => providerUiIdFromCuit(cuit)),
      };
    });
  },

  // GET /api/fechas-no-disponibles
  async getUnavailableDates() {
    return request("/api/fechas-no-disponibles");
  },

  async getProviderAvailability(fecha, providerIds = []) {
    const cuits = providerIds.map((id) => providerCuitFromUiId(id) ?? id).filter(Boolean).join(",");
    if (!cuits) return { date: fecha || null, providers: {}, unavailableDates: {} };
    const params = new URLSearchParams({ cuits });
    if (fecha) params.set("fecha", fecha);
    return request(`/api/disponibilidad-proveedores?${params.toString()}`);
  },

  async getProviderCalendar(providerId) {
    const cuit = providerCuitFromUiId(providerId);
    return request(`/api/proveedores/${cuit}/calendario`);
  },

  async saveProviderCalendar(providerId, fechasNoDisponibles) {
    const cuit = providerCuitFromUiId(providerId);
    return request(`/api/proveedores/${cuit}/calendario`, { method: "PUT", body: JSON.stringify({ fechasNoDisponibles }) });
  },

  // GET /api/salones
  async getSalons(fecha, cantidad = 1, excludeEventId = null) {
    const params = new URLSearchParams({
      fecha,
      cantidad: String(Math.max(1, Number(cantidad) || 1)),
    });

    if (excludeEventId) {
      params.set("excludeEventId", String(excludeEventId));
    }

    return request(`/api/salones?${params.toString()}`);
  },

  // GET /api/comentarios
  async getGeneralComments() {
    const rows = await request("/api/comentarios");

    return rows.map((row) => {
      const providerRatings = {};
      Object.entries(row.providerRatings || {}).forEach(([cuit, value]) => {
        providerRatings[providerUiIdFromCuit(cuit)] = Number(value);
      });

      return {
        ...row,
        user: row.user || "Cliente",
        serviceRating: Number(row.serviceRating),
        providerRatings,
      };
    });
  },

  // GET /api/soporte/chat
  async getSupportChat() {
    return request("/api/soporte/chat");
  },

  // POST /api/solicitudes (multipart)
  async submitRequest(payload) {
    const fd = new FormData();
    fd.append("tipoEvento", payload.tipoEvento);
    if (payload.cantidadPersonas !== null && payload.cantidadPersonas !== undefined && payload.cantidadPersonas !== "") {
      fd.append("cantidadPersonas", String(payload.cantidadPersonas));
    }
    fd.append("tematica", payload.tematica || "");

    const servicios = (payload.servicios || []).map((item) => ({
      proveedorId: String(providerCuitFromUiId(item.proveedorId) ?? item.proveedorId),
      observaciones: item.observaciones || "",
      detalle: item.detalle || {},
    }));
    fd.append("servicios", JSON.stringify(servicios));

    fd.append("quiereFotografia", payload.quiereFotografia ? "true" : "false");
    fd.append("fechaEvento", payload.fechaEvento);
    fd.append("usaSalonArkenas", payload.usaSalonArkenas ? "true" : "false");

    if (payload.fechaVisitaSalon) fd.append("fechaVisitaSalon", payload.fechaVisitaSalon);
    if (payload.direccionEvento) fd.append("direccionEvento", payload.direccionEvento);
    if (payload.salonId) fd.append("salonId", String(payload.salonId));

    const catalogoBaseId = catalogDbIdFromUiId(payload.catalogoBaseId);
    if (catalogoBaseId) fd.append("catalogoBaseId", String(catalogoBaseId));
    fd.append("montoSena", String(payload.montoSena));
    fd.append("metodoPago", payload.metodoPago);

    for (const file of payload.fotosReferencia || []) {
      fd.append("fotosReferencia", file);
    }

    return request("/api/solicitudes", { method: "POST", body: fd });
  },

  // POST /api/consultas
  async sendConsulta(mensaje) {
    return request("/api/consultas", {
      method: "POST",
      body: JSON.stringify({ mensaje: String(mensaje || "").trim() }),
    });
  },

  // GET /api/mis-eventos
  async getMyEvents() {
    return request("/api/mis-eventos");
  },

  // PUT /api/mis-eventos/:id
  async updateEvent(eventId, payload) {
    const sourceServices = Array.isArray(payload.servicios) ? payload.servicios : Object.entries(payload.servicios || {}).map(([proveedorId, v]) => ({ proveedorId, observaciones: v.obs || "", detalle: v.detail || {} }));
    const services = sourceServices.map((item) => ({
      proveedorId: String(providerCuitFromUiId(item.proveedorId) ?? item.proveedorId),
      observaciones: String(item.observaciones || "").trim(),
      detalle: item.detalle || {},
    }));
    return request(`/api/mis-eventos/${eventId}`, {
      method: "PUT",
      body: JSON.stringify({
        fechaEvento: payload.fechaEvento,
        usaSalonArkenas: !!payload.usaSalonArkenas,
        salonId: payload.usaSalonArkenas ? Number(payload.salonId) : null,
        direccionEvento: payload.usaSalonArkenas ? null : String(payload.direccionEvento || "").trim(),
        fechaVisitaSalon: payload.usaSalonArkenas ? null : payload.fechaVisitaSalon || null,
        servicios: services,
      }),
    });
  },

  // POST /api/mis-eventos/:id/cancelar
  async cancelEvent(eventId) {
    return request(`/api/mis-eventos/${eventId}/cancelar`, { method: "POST" });
  },

  // POST /api/mis-eventos/:id/sena
  async payDeposit(eventId, { monto, metodo }) {
    return request(`/api/mis-eventos/${eventId}/sena`, {
      method: "POST",
      body: JSON.stringify({ monto: Number(monto), metodo }),
    });
  },

  // POST /api/mis-eventos/:id/reportes (multipart)
  async reportProvider(eventId, { proveedor, descripcion, foto }) {
    const fd = new FormData();
    fd.append("proveedor", String(providerCuitFromUiId(proveedor) ?? proveedor));
    fd.append("descripcion", String(descripcion || "").trim());
    fd.append("foto", foto);
    return request(`/api/mis-eventos/${eventId}/reportes`, { method: "POST", body: fd });
  },

  // POST /api/sugerencias (multipart)
  async submitSuggestion({ descripcion, fotos }) {
    const fd = new FormData();
    fd.append("descripcion", String(descripcion || "").trim());
    for (const file of fotos || []) fd.append("fotos", file);
    return request("/api/sugerencias", { method: "POST", body: fd });
  },

  // GET /api/cuenta
  async getAccount() {
    return request("/api/cuenta");
  },

  // PUT /api/cuenta
  async updateAccount(payload) {
    return request("/api/cuenta", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  // GET /api/cuenta/puede-eliminar
  async canDeleteAccount() {
    return request("/api/cuenta/puede-eliminar");
  },

  // DELETE /api/cuenta
  async deleteAccount() {
    return request("/api/cuenta", { method: "DELETE" });
  },

  // POST /api/comentarios
  async postGeneralComment({ serviceRating, providerRatings, text }, user) {
    const mappedRatings = {};
    Object.entries(providerRatings || {}).forEach(([uiId, value]) => {
      const cuit = providerCuitFromUiId(uiId);
      if (cuit) mappedRatings[String(cuit)] = Number(value);
    });

    const row = await request("/api/comentarios", {
      method: "POST",
      body: JSON.stringify({
        serviceRating: Number(serviceRating),
        providerRatings: mappedRatings,
        text: String(text || "").trim(),
      }),
    });

    const normalizedRatings = {};
    Object.entries(row.providerRatings || mappedRatings).forEach(([cuit, value]) => {
      normalizedRatings[providerUiIdFromCuit(cuit)] = Number(value);
    });

    return {
      ...row,
      user: row.user || user?.nombre || "Vos",
      serviceRating: Number(row.serviceRating ?? serviceRating),
      providerRatings: normalizedRatings,
      text: row.text || String(text || "").trim(),
      date: row.date || new Date().toLocaleDateString("es-AR", { month: "long", year: "numeric" }),
    };
  },

  // PUT /api/proveedores/:cuit
  async updateProviderProfile(providerId, patch) {
    const cuit = providerCuitFromUiId(providerId);
    if (!cuit) throw { field: "general", message: "No encontramos el CUIT del proveedor." };

    const fd = new FormData();
    fd.append("nombre", String(patch.name || "").trim());
    fd.append("categoria", String(patch.category || "").trim());
    fd.append("correo", String(patch.correo || "").trim());
    fd.append("stockInicial", String(Number(patch.stockInicial) || 0));
    fd.append("desc", String(patch.desc || "").trim());

    const metadata = [];
    const newFiles = [];

    for (const work of patch.works || []) {
      if (work?.blob && work.file instanceof File) {
        newFiles.push(work.file);
      } else if (work?.img) {
        metadata.push({
          img: work.img,
          title: work.title || "Trabajo",
          note: work.note || "",
        });
      }
    }

    fd.append("works", JSON.stringify(metadata));
    newFiles.forEach((file) => fd.append("fotos", file));

    return request(`/api/proveedores/${cuit}`, {
      method: "PUT",
      body: fd,
    });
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

function Hero({ slides, variant = "full", cta, onCta }) {
  const reduce = useMemo(
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setI((n) => (n + 1) % slides.length), INTERVAL);
    return () => clearTimeout(t);
  }, [i, playing, run, slides.length]);

  const cur = slides[i];
  const Title = variant === "full" ? "h1" : "div";

  return (
    <section
      className={`hero ${variant}${playing ? " playing" : ""}`}
      aria-roledescription="carousel"
      aria-label="Tipos de eventos"
      style={{ "--dur": `${INTERVAL}ms` }}
    >
      {slides.map((s, idx) => (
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
        {slides.map((s, idx) => (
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

function Calendar({ value, onChange, unavailable, minISO, maxISO, warnings = new Set() }) {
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
          const warning = warnings.has(iso);
          const cls = `cal-day${sel ? " sel" : ""}${booked ? " booked" : ""}${warning && !booked ? " warning" : ""}${out && !booked ? " past" : ""}`;
          return (
            <button
              key={iso}
              className={cls}
              disabled={booked || out}
              aria-pressed={sel}
              aria-label={`${fmtDate(iso)}${booked ? ", no disponible" : warning ? ", un proveedor seleccionado no está disponible" : ""}`}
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
        {warnings.size > 0 && <span><i className="sw warning" /> Proveedor ocupado</span>}
      </div>
    </div>
  );
}

/* ============================ ACCESO (LOGIN / REGISTRO / PROVEEDORES) ============================ */

function LoginForm({ onLogin, notice }) {
  const [f, setF] = useState({ usuario: "", password: "", dni: "" });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async () => {
    const e = {};
    const usuario = f.usuario.trim();
    const dni = f.dni.trim();
    if (!usuario && !dni) e.usuario = "Ingresá tu correo o DNI.";
    if (!f.password) e.password = "Ingresá tu contraseña.";
    if (usuario.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuario)) {
      e.usuario = "Ingresá un correo electrónico válido.";
    }
    if (!usuario.includes("@") && dni && !/^\d{7,11}$/.test(dni)) {
      e.dni = "Ingresá un DNI/CUIT válido, solo números.";
    }
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await api.login(f);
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
      <TextField label="Usuario / correo" id="l-usuario" value={f.usuario} onChange={set("usuario")} error={err.usuario} onEnter={submit} autoComplete="username" />
      <TextField
        label="Contraseña" id="l-password" type={show ? "text" : "password"} value={f.password} onChange={set("password")}
        error={err.password} onEnter={submit} autoComplete="current-password"
        right={<button className="show-btn" onClick={() => setShow((s) => !s)} type="button">{show ? "Ocultar" : "Mostrar"}</button>}
      />
      <TextField label="DNI" id="l-dni" value={f.dni} onChange={set("dni")} error={err.dni} onEnter={submit} inputMode="numeric" autoComplete="off" placeholder="Sin puntos" />
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Verificando…" : "Iniciar sesión"}</button>
      <p className="demo">Cliente demo: correo <b>cliente.demo@arkenas.local</b>, contraseña <b>ClienteArkenas123!</b> o DNI <b>40999999</b>.</p>
    </div>
  );
}

function RegisterForm({ onDone }) {
  const [f, setF] = useState({
    nombre: "",
    telefono: "",
    dni: "",
    usuario: "",
    password: "",
    repetirPassword: "",
    mayorEdad: false,
    tipoCuenta: "cliente",
    codigoAdmin: "",
  });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const changeType = (tipoCuenta) => {
    setF((v) => ({ ...v, tipoCuenta, codigoAdmin: tipoCuenta === "admin" ? v.codigoAdmin : "" }));
    setErr((v) => ({ ...v, tipoCuenta: undefined, codigoAdmin: undefined }));
  };

  const submit = async () => {
    const e = {};
    if (f.nombre.trim().length < 3) e.nombre = "Ingresá tu nombre y apellido.";
    if (!/^[\d\s+()-]{8,}$/.test(f.telefono.trim())) e.telefono = "Ingresá un teléfono válido, con código de área.";
    if (!/^\d{7,11}$/.test(f.dni.trim())) e.dni = "Ingresá tu DNI/CUIT, solo números.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.usuario.trim())) e.usuario = "Ingresá un correo electrónico válido.";
    if (f.password.length < 8) e.password = "La contraseña debe tener al menos 8 caracteres.";
    if (f.password !== f.repetirPassword) e.repetirPassword = "Las contraseñas no coinciden.";
    if (f.tipoCuenta === "admin" && !f.codigoAdmin.trim()) e.codigoAdmin = "Ingresá el código de alta de administradores.";
    if (!f.mayorEdad) e.mayorEdad = "Debés confirmar que sos mayor de edad para crear la cuenta.";
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const result = await api.register(f);
      if (result.role === "admin") {
        // La creación de la cuenta no debe iniciar sesión en el panel.
        localStorage.removeItem("arkenas_admin_token");
        localStorage.removeItem("arkenas_admin_session");
      }
      onDone(result.role);
    } catch (x) {
      setErr({ [x.field || "general"]: x.message || "No pudimos crear la cuenta. Probá de nuevo." });
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="auth-title">Creá tu cuenta</h1>
      <p className="muted">Usá la misma ficha para registrarte como cliente o, si tenés autorización, como administrador.</p>

      <div className="field">
        <label>Tipo de cuenta</label>
        <div className="seg" role="tablist" aria-label="Tipo de cuenta">
          <button type="button" role="tab" aria-selected={f.tipoCuenta === "cliente"} className={f.tipoCuenta === "cliente" ? "on" : ""} onClick={() => changeType("cliente")}>Cliente</button>
          <button type="button" role="tab" aria-selected={f.tipoCuenta === "admin"} className={f.tipoCuenta === "admin" ? "on" : ""} onClick={() => changeType("admin")}>Administrador</button>
        </div>
        {f.tipoCuenta === "admin" && <p className="hint">La creación de administradores requiere el código privado configurado por Arkenas.</p>}
      </div>

      <TextField label="Nombre y apellido" id="r-nombre" value={f.nombre} onChange={set("nombre")} error={err.nombre} autoComplete="name" />
      <TextField label="Número de teléfono" id="r-tel" value={f.telefono} onChange={set("telefono")} error={err.telefono} inputMode="tel" autoComplete="tel" />
      <TextField label="DNI" id="r-dni" value={f.dni} onChange={set("dni")} error={err.dni} inputMode="numeric" autoComplete="off" />
      <TextField label="Correo electrónico" id="r-usuario" value={f.usuario} onChange={set("usuario")} error={err.usuario} autoComplete="email" />
      <TextField label="Contraseña" id="r-pass" type="password" value={f.password} onChange={set("password")} error={err.password} onEnter={submit} autoComplete="new-password" />
      <TextField label="Repetir contraseña" id="r-pass2" type="password" value={f.repetirPassword} onChange={set("repetirPassword")} error={err.repetirPassword} onEnter={submit} autoComplete="new-password" />
      {f.tipoCuenta === "admin" && (
        <TextField label="Código de administrador" id="r-admin-code" type="password" value={f.codigoAdmin} onChange={set("codigoAdmin")} error={err.codigoAdmin} onEnter={submit} autoComplete="off" placeholder="Código privado de Arkenas" />
      )}
      <label className="check-row">
        <input type="checkbox" checked={f.mayorEdad} onChange={(e) => { setF((v) => ({ ...v, mayorEdad: e.target.checked })); setErr((v) => ({ ...v, mayorEdad: undefined })); }} />
        <span>Declaro que soy mayor de edad y acepto las políticas de uso de Arkenas.</span>
      </label>
      {err.mayorEdad && <p className="msg-err" role="alert">{err.mayorEdad}</p>}
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Creando cuenta…" : f.tipoCuenta === "admin" ? "Crear cuenta de administrador" : "Crear cuenta"}</button>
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
      <TextField label="Usuario" id="p-usuario" value={f.usuario} onChange={set("usuario")} error={err.usuario} onEnter={submit} autoComplete="username" />
      <TextField
        label="Contraseña" id="p-password" type={show ? "text" : "password"} value={f.password} onChange={set("password")}
        error={err.password} onEnter={submit} autoComplete="current-password"
        right={<button className="show-btn" onClick={() => setShow((s) => !s)} type="button">{show ? "Ocultar" : "Mostrar"}</button>}
      />
      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <button className="btn btn-primary block-btn" onClick={submit} disabled={busy}>{busy ? "Verificando…" : "Ingresar como proveedor"}</button>
      <p className="demo">Proveedor demo: usuario <b>proveedor_demo</b>, contraseña <b>ProveedorArkenas123!</b>.</p>
      <button className="link back-link" onClick={onBack}>Volver al acceso de clientes</button>
    </div>
  );
}

function AuthScreen({ onLogin, onProviderLogin }) {
  const [mode, setMode] = useState("login"); // login | register | provider
  const [notice, setNotice] = useState("");
  const isProvider = mode === "provider";
  return (
    <div className="auth">
      <Hero slides={EVENT_TYPES} variant="backdrop" />
      <div className="auth-brand"><Logo size={34} /><span>Arkenas</span></div>
      <div className="auth-card">
        {!isProvider && (
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Iniciar sesión</button>
            <button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "on" : ""} onClick={() => { setMode("register"); setNotice(""); }}>Registrarme</button>
          </div>
        )}
        {mode === "admin-success" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: ".8rem" }}>
            <h1 className="auth-title">Cuenta creada correctamente</h1>
            <p className="muted">Tu cuenta de administrador ya está registrada. Ahora iniciá sesión con el correo y la contraseña que elegiste.</p>
            <a className="btn btn-primary block-btn" style={{ display: "block", textAlign: "center", textDecoration: "none", marginTop: 0 }} href="/admin">Ir al inicio de sesión de administrador</a>
          </div>
        ) : mode === "login" ? (
          <LoginForm onLogin={onLogin} notice={notice} />
        ) : mode === "register" ? (
          <RegisterForm onDone={(role) => {
            if (role === "admin") {
              setNotice("");
              setMode("admin-success");
            } else {
              setNotice("Cuenta creada. Ya podés iniciar sesión.");
              setMode("login");
            }
          }} />
        ) : (
          <ProviderLoginForm onLogin={onProviderLogin} onBack={() => setMode("login")} />
        )}
        {!isProvider && (
          <>
            <p className="prov-switch">
              ¿Sos uno de nuestros proveedores?{" "}
              <button className="link" onClick={() => setMode("provider")}>Ingresá acá</button>
            </p>
            <p className="prov-switch"><a className="link" href="/admin">Panel de administrador</a>{" · "}<a className="link" href="/support">Panel de soporte</a></p>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================ NAVEGACIÓN ============================ */

const NAV = [
  ["home", "Inicio"],
  ["form", "Solicitar evento"],
  ["providers", "Proveedores y comentarios"],
  ["catalog", "Catálogo"],
  ["events", "Mis eventos"],
  ["suggestions", "Tengo una idea"],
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
      <Hero slides={data.eventTypes.length ? data.eventTypes : EVENT_TYPES} cta="Quiero organizar este evento" onCta={(t) => goto("form", { tipo: t.id })} />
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
            <p>Escribile al equipo de soporte y te ayudamos a definir tu evento paso a paso.</p>
            <button className="btn btn-outline" onClick={() => goto("help")}>Hablar con soporte</button>
          </div>
          <div className="path">
            <h3>Tengo una idea para Arkenas</h3>
            <p>Mandanos propuestas de eventos o servicios que te gustaría encontrar en la plataforma.</p>
            <button className="btn btn-outline" onClick={() => goto("suggestions")}>Enviar sugerencia</button>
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
  const [cantidadPersonas, setCantidadPersonas] = useState(base?.guests ? String(base.guests) : "");
  const [servicios, setServicios] = useState(() =>
    base ? Object.fromEntries(base.services.map((id) => [id, { obs: "", detail: {} }])) : {}
  );
  const [fotos, setFotos] = useState([]);
  const [fotoMsg, setFotoMsg] = useState("");
  const [fotografia, setFotografia] = useState(false);
  const [fecha, setFecha] = useState("");
  const [usaSalon, setUsaSalon] = useState(false);
  const [direccionEvento, setDireccionEvento] = useState("");
  const [visita, setVisita] = useState("");
  const [salonId, setSalonId] = useState("");
  const [montoSena, setMontoSena] = useState("");
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [tarjeta, setTarjeta] = useState({ numero: "", vencimiento: "", codigo: "", titular: "", dni: "", residencia: "" });
  const [salones, setSalones] = useState([]);
  const [salonesBusy, setSalonesBusy] = useState(false);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);
  const [providerAvailability, setProviderAvailability] = useState({});
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("Todos");
  const [serviceSearch, setServiceSearch] = useState("");
  const fileRef = useRef(null);
  const fotosRef = useRef([]);
  fotosRef.current = fotos;

  const estimatedTotal = useMemo(() => {
    if (base?.price) return Number(base.price);
    const qty = Number(cantidadPersonas);
    if (!tipo || !Number.isFinite(qty) || qty <= 0) return 0;
    const all = (data.catalog || []).filter((c) => Number(c.price) > 0 && Number(c.guests) > 0);
    const sameType = all.filter((c) => c.type === tipo);
    const pool = sameType.length ? sameType : all;
    if (!pool.length) return 0;
    const avgPerGuest = pool.reduce((sum, c) => sum + Number(c.price) / Number(c.guests), 0) / pool.length;
    return Math.round(avgPerGuest * qty);
  }, [base, cantidadPersonas, tipo, data.catalog]);
  const minimumDeposit = estimatedTotal > 0 ? Math.ceil(estimatedTotal * 0.20) : 0;

  useEffect(() => {
    if (minimumDeposit > 0) {
      setMontoSena((current) => (!current || Number(current) < minimumDeposit ? String(minimumDeposit) : current));
    }
  }, [minimumDeposit]);

  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const contractableProviders = useMemo(() => data.providers.filter((p) => p.cuit), [data.providers]);
  const serviceCategories = useMemo(() => ["Todos", ...Array.from(new Set(contractableProviders.map((p) => p.category).filter(Boolean))).sort()], [contractableProviders]);
  const visibleServiceProviders = useMemo(() => {
    const query = serviceSearch.trim().toLowerCase();
    return contractableProviders.filter((p) => {
      const byCategory = serviceCategoryFilter === "Todos" || p.category === serviceCategoryFilter;
      const bySearch = !query || `${p.name} ${p.category} ${p.desc || ""}`.toLowerCase().includes(query);
      return byCategory && bySearch;
    });
  }, [contractableProviders, serviceCategoryFilter, serviceSearch]);
  const unavailable = useMemo(() => new Set(data.booked), [data.booked]);
  const providerDates = providerAvailability.__dates || {};

  const providerPaymentDetails = useMemo(() => {
    return Object.keys(servicios)
      .map((id) => {
        const provider = data.providers.find((p) => p.id === id);

        if (!provider) return null;

        // Primero obtenemos las cantidades REALES que ya usa el formulario:
        // mozos, técnicos, porciones, animadores, etc.
        const detail = providerServiceDetail(
          provider,
          cantidadPersonas,
          servicios[id]?.detail || {}
        );

        // Después calculamos el precio usando esas cantidades
        const pricing = calculateProviderPrice(provider, detail);

        return {
          provider,
          detail,
          pricing,
        };
      })
      .filter(Boolean);
  }, [servicios, data.providers, cantidadPersonas]);

  const providersTotal = useMemo(() => {
    return providerPaymentDetails.reduce(
      (sum, item) => sum + item.pricing.total,
      0
    );
  }, [providerPaymentDetails]);

  const providerWarningDates = useMemo(() => {
    const dates = new Set();

    Object.keys(servicios).forEach((id) => {
      const provider = data.providers.find((p) => p.id === id);
      if (!provider?.cuit) return;

      const busyDates =
        providerAvailability.__dates?.[String(provider.cuit)] || [];

      busyDates.forEach((date) => dates.add(date));
    });

    return dates;
  }, [servicios, providerAvailability, data.providers]);

  const selectedProviderConflicts = useMemo(() => {
    if (!fecha) return [];

    return Object.keys(servicios)
      .map((id) => {
        const provider = data.providers.find((p) => p.id === id);

        if (!provider?.cuit) return null;

        const busyDates =
          providerAvailability.__dates?.[String(provider.cuit)] || [];

        if (!busyDates.includes(fecha)) return null;

        const alternatives = contractableProviders
          .filter(
            (candidate) =>
              candidate.id !== provider.id &&
              candidate.category === provider.category &&
              !servicios[candidate.id]
          )
          .filter((candidate) => {
            const candidateBusyDates =
              providerAvailability.__dates?.[String(candidate.cuit)] || [];

            return !candidateBusyDates.includes(fecha);
          })
          .slice(0, 3)
          .map((candidate) => ({
            cuit: candidate.cuit,
            name: candidate.name,
            category: candidate.category,
          }));

        return {
          provider,
          status: {
            available: false,
            alternatives,
          },
        };
      })
      .filter(Boolean);
  }, [
    fecha,
    servicios,
    providerAvailability,
    data.providers,
    contractableProviders,
  ]);
  const tomorrow = toISO(addDays(1));
  const beforeEvent = fecha ? toISO(new Date(fromISO(fecha).getTime() - 86400000)) : null;

  useEffect(() => {
    let alive = true;
    if (!usaSalon || !fecha) {
      setSalones([]);
      setSalonId("");
      return undefined;
    }
    setSalonesBusy(true);
    api.getSalons(fecha, Number(cantidadPersonas) || 1)
      .then((rows) => {
        if (alive) {
          setSalones(rows);
          setSalonId((current) => rows.some( (s) => String(s.id) === String(current) && s.available) ? current : "");
        }
      })
      .catch((x) => {
        if (alive) {
          setSalones([]);
          setErr((e) => ({ ...e, salonId: x.message || "No pudimos cargar los salones disponibles." }));
        }
      })
      .finally(() => { if (alive) setSalonesBusy(false); });
    return () => { alive = false; };
  }, [usaSalon, fecha, cantidadPersonas]);

  useEffect(() => {
    let alive = true;

    const allProviderIds = contractableProviders.map((p) => p.id);

    if (!allProviderIds.length) {
      setProviderAvailability({ __dates: {} });
      setAvailabilityBusy(false);
      return undefined;
    }

    setAvailabilityBusy(true);
    setAvailabilityError("");

    api.getProviderAvailability(null, allProviderIds)
      .then((response) => {
        if (!alive) return;

        setProviderAvailability({
          __dates: response.unavailableDates || {},
        });
      })
      .catch((error) => {
        if (!alive) return;

        console.error("Error cargando disponibilidad:", error);

        setProviderAvailability({ __dates: {} });
        setAvailabilityError(
          error?.message ||
            "No pudimos cargar la disponibilidad de los proveedores."
        );
      })
      .finally(() => {
        if (alive) setAvailabilityBusy(false);
      });

    return () => {
      alive = false;
    };
  }, [contractableProviders.map((p) => p.id).sort().join("|")]);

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

  const toggleServicio = (id) => {
    setServicios((s) => {
      const n = { ...s };
      if (n[id]) delete n[id]; else n[id] = { obs: "", detail: {} };
      return n;
    });
    setErr((e) => ({ ...e, servicios: undefined }));
  };
  const setServicioDetalle = (id, key, value) => setServicios((s) => ({ ...s, [id]: { ...s[id], detail: { ...(s[id]?.detail || {}), [key]: value } } }));
  const setCampo = (id, k, v) => setServicios((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));
  const replaceProvider = (oldId, alternativeCuit) => {
    const alternative = data.providers.find((p) => Number(p.cuit) === Number(alternativeCuit));
    if (!alternative) return;
    setServicios((current) => {
      const previous = current[oldId] || { obs: "", detail: {} };
      const next = { ...current };
      delete next[oldId];
      next[alternative.id] = { obs: previous.obs || "", detail: {} };
      return next;
    });
    setServiceSearch("");
    setServiceCategoryFilter("Todos");
    setErr((current) => ({ ...current, fecha: undefined, servicios: undefined }));
  };

  const pickFecha = (iso) => {
    setFecha(iso);
    setErr((e) => ({ ...e, fecha: undefined }));
    if (visita && visita >= iso) setVisita("");
  };

  const submit = async () => {
    const e = {};
    if (!tipo) e.tipo = "Elegí el tipo de evento.";
    if (!fecha) e.fecha = "Elegí la fecha del evento.";
    if (cantidadPersonas === "" || !Number.isInteger(Number(cantidadPersonas)) || Number(cantidadPersonas) < 1) e.cantidadPersonas = "Ingresá una cantidad de invitados mayor a cero.";
    if (Object.keys(servicios).length === 0) e.servicios = "Elegí al menos un proveedor o servicio.";
    if (fecha && selectedProviderConflicts.length > 0) e.fecha = `Hay proveedores ocupados ese día: ${selectedProviderConflicts.map((x) => x.provider.name).join(", ")}. Reemplazalos por una alternativa o elegí otra fecha.`;
    if (usaSalon && !salonId) e.salonId = "Elegí un salón disponible de Arkenas.";
    if (!usaSalon && !direccionEvento.trim()) e.direccionEvento = "Ingresá la dirección del evento.";
    if (!usaSalon && fecha && beforeEvent < tomorrow) e.fechaVisitaSalon = "La fecha del evento debe dejar al menos un día futuro disponible para la reunión previa.";
    else if (!usaSalon && fecha && !visita) e.fechaVisitaSalon = "Elegí una fecha previa para la reunión en la locación.";
    if (!montoSena || Number(montoSena) <= 0) e.montoSena = "Ingresá un importe de seña mayor a cero.";
    else if (minimumDeposit > 0 && Number(montoSena) < minimumDeposit) e.montoSena = `La seña mínima es el 20% del presupuesto estimado: ${money(minimumDeposit)}.`;
    if (metodoPago === "TARJETA") {
      const numero = tarjeta.numero.replace(/\D/g, "");
      if (numero.length < 13 || numero.length > 19) e.tarjetaNumero = "Ingresá un número de tarjeta válido.";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(tarjeta.vencimiento.trim())) e.tarjetaVencimiento = "Usá el formato MM/AA.";
      if (!/^\d{3,4}$/.test(tarjeta.codigo.trim())) e.tarjetaCodigo = "Ingresá un código de seguridad válido.";
      if (tarjeta.titular.trim().length < 3) e.tarjetaTitular = "Ingresá el nombre del titular.";
      if (!/^\d{7,11}$/.test(tarjeta.dni.trim())) e.tarjetaDni = "Ingresá el DNI/CUIT del titular, solo números.";
      if (tarjeta.residencia.trim().length < 5) e.tarjetaResidencia = "Ingresá la residencia/domicilio del titular.";
    }
    setErr(e);
    if (Object.keys(e).length) {
      const targetId = e.tipo ? "campo-tipo" : e.fecha ? "campo-fecha" : e.cantidadPersonas ? "cantidad-personas" : e.servicios ? "campo-servicios" : (e.montoSena || e.tarjetaNumero || e.tarjetaVencimiento || e.tarjetaCodigo || e.tarjetaTitular || e.tarjetaDni || e.tarjetaResidencia) ? "campo-pago" : "campo-fecha";
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        tipoEvento: tipo,
        cantidadPersonas: cantidadPersonas === "" ? null : Number(cantidadPersonas),
        tematica: tema.trim(),
        fotosReferencia: fotos.map((f) => f.file),
        servicios: Object.entries(servicios).map(([proveedorId, v]) => ({
          proveedorId,
          observaciones: v.obs.trim(),
          detalle: providerServiceDetail(data.providers.find((p) => p.id === proveedorId), cantidadPersonas, v.detail || {}),
        })),
        quiereFotografia: fotografia,
        fechaEvento: fecha,
        usaSalonArkenas: usaSalon,
        salonId: usaSalon ? salonId : null,
        direccionEvento: usaSalon ? null : direccionEvento.trim(),
        fechaVisitaSalon: !usaSalon && visita ? visita : null,
        catalogoBaseId: base ? base.id : null,
        montoSena: Number(montoSena),
        metodoPago,
      };
      await api.submitRequest(payload);
      setSent({ tipo, fecha, montoSena: Number(montoSena), metodoPago });
    } catch (x) {
      setErr((current) => ({
        ...current,
        [x.field || "general"]: x.message || "No pudimos enviar la solicitud.",
      }));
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
          Recibimos tu solicitud de {t ? t.name.toLowerCase() : "evento"} para el {fmtDate(sent.fecha)} y registramos la seña de {money(sent.montoSena)} por {sent.metodoPago === "TARJETA" ? "tarjeta" : "efectivo"}. El equipo de Arkenas la va a revisar y se comunica con vos.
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
      <p className="sec-sub">Completá los datos del evento. El tipo, la cantidad de invitados, al menos un proveedor, la fecha y la locación son obligatorios.</p>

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
        <h2>Cantidad de personas <span className="req">Obligatorio</span></h2>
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
            onChange={(e) => { setCantidadPersonas(e.target.value); setErr((e0) => ({ ...e0, cantidadPersonas: undefined })); }}
          />
          {err.cantidadPersonas && <p className="msg-err" role="alert">{err.cantidadPersonas}</p>}
        </div>
      </section>

      <section className="fblock" id="campo-servicios">
        <h2>Servicios <span className="req">Obligatorio</span></h2>
        <p className="hint">Elegí uno o más de nuestros proveedores e indicá tus observaciones. Podés filtrarlos por rubro, por ejemplo Catering, Decoración o Entretenimiento.</p>
        <div className="service-filter-box">
          <div className="service-filters">
            <input className="input" value={serviceSearch} onChange={(e) => setServiceSearch(e.target.value)} placeholder="Buscar proveedor…" aria-label="Buscar proveedor para el evento" />
            <select className="input" value={serviceCategoryFilter} onChange={(e) => setServiceCategoryFilter(e.target.value)} aria-label="Filtrar proveedores del evento por categoría">
              {serviceCategories.map((category) => <option key={category} value={category}>{category === "Todos" ? "Todos los servicios" : category}</option>)}
            </select>
          </div>
          <span className="muted small">Mostrando {visibleServiceProviders.length} de {contractableProviders.length} proveedores · {Object.keys(servicios).length} seleccionados.</span>
        </div>
        <div className="svc-list">
          {visibleServiceProviders.map((p) => {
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
                {on && (() => {
                  const d = providerServiceDetail(p, cantidadPersonas, servicios[p.id].detail || {});
                  const status = selectedProviderConflicts.find(
                    (item) => item.provider.id === p.id
                  )?.status;
                  return <div className="svc-body svc-detail-grid">
                    <div className="field"><label>{d.mainLabel}</label><input className="input" type="number" min="0" value={d.mainQty} onChange={(e) => setServicioDetalle(p.id, "mainQty", Number(e.target.value))} /></div>
                    <div className="field"><label>{d.extraLabel}</label><input className="input" type="number" min="0" value={d.extraQty} onChange={(e) => setServicioDetalle(p.id, "extraQty", Number(e.target.value))} /></div>
                    <div className="field svc-notes"><label htmlFor={`o-${p.id}`}>Observaciones</label><textarea id={`o-${p.id}`} className="input textarea" rows={3} placeholder={p.obsHint} value={servicios[p.id].obs} onChange={(e) => setCampo(p.id, "obs", e.target.value)} /></div>
                    {fecha && status && !status.available && <div className="availability-warning">
                      <b>{p.name} no está disponible el {fmtDate(fecha)}.</b>
                      {status.alternatives?.length ? <>
                        <span> Podés reemplazarlo por otro proveedor de {p.category} disponible ese día:</span>
                        <div className="alternative-actions">{status.alternatives.map((x) => <button type="button" className="btn btn-outline btn-sm" key={x.cuit} onClick={() => replaceProvider(p.id, x.cuit)}>Usar {x.name}</button>)}</div>
                      </> : <span> No encontramos una alternativa de la misma categoría para ese día.</span>}
                    </div>}
                  </div>;
                })()}
              </div>
            );
          })}
          {visibleServiceProviders.length === 0 && <div className="notice"><b>No encontramos proveedores con ese filtro.</b><span className="muted small block">Probá otra categoría o borrá la búsqueda.</span></div>}
        </div>
        {err.servicios && <p className="msg-err" role="alert">{err.servicios}</p>}
        <div style={{ marginTop: "1.2rem" }}>
          <Switch checked={fotografia} onChange={setFotografia} label="Quiero servicio de fotografía" desc="Cubrimos el evento con fotos profesionales." />
        </div>
      </section>

      <section className="fblock" id="campo-fecha">
        <h2>Fecha del evento <span className="req">Obligatorio</span></h2>
        <p className="hint">Los días naranjas indican que al menos uno de los proveedores seleccionados está ocupado. Podés tocar el día para ver quién es y cambiarlo por una alternativa.</p>
        <Calendar value={fecha} onChange={pickFecha} unavailable={unavailable} warnings={providerWarningDates} minISO={tomorrow} />
        {fecha && <p className="picked">Elegiste el {fmtDate(fecha)}.</p>}
        {availabilityBusy && (
          <p className="hint">
            Cargando disponibilidad de los proveedores…
          </p>
        )}

        {availabilityError && (
          <p className="msg-err" role="alert">
            {availabilityError}
          </p>
        )}
        {fecha && selectedProviderConflicts.length > 0 && <div className="availability-summary" role="alert">
          <strong>Hay proveedores que no pueden trabajar ese día.</strong>
          {selectedProviderConflicts.map(({ provider, status }) => <div className="availability-row" key={provider.id}>
            <div><b>{provider.name}</b><span className="muted small block">{provider.category}</span></div>
            <div className="alternative-actions">{status.alternatives?.length ? status.alternatives.map((x) => <button type="button" className="btn btn-outline btn-sm" key={x.cuit} onClick={() => replaceProvider(provider.id, x.cuit)}>Cambiar por {x.name}</button>) : <span className="small">Sin alternativa disponible de la misma categoría.</span>}</div>
          </div>)}
        </div>}
        {err.fecha && <p className="msg-err" role="alert">{err.fecha}</p>}

        <div style={{ marginTop: "1.6rem" }}>
          <Switch
          checked={usaSalon}
          onChange={(v) => {
            setUsaSalon(v);
            setSalonId("");

            if (!v) setVisita("");
          }}
          label="Quiero usar uno de los salones de Arkenas"
          desc="Te mostramos todos los salones con capacidad suficiente. Los ocupados para la fecha elegida aparecerán como no disponibles."
        />
        </div>
        {usaSalon && fecha && (
          <div className="field">
            <label htmlFor="salon-select">Salón de Arkenas</label>
            <select
              id="salon-select"
              className="input"
              value={salonId}
              onChange={(e) => {
                setSalonId(e.target.value);

                setErr((e0) => ({
                  ...e0,
                  salonId: undefined,
                }));
              }}
              disabled={salonesBusy}
            >
              <option value="">
                {salonesBusy
                  ? "Consultando disponibilidad…"
                  : "Seleccioná un salón"}
              </option>

              {salones.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                  disabled={!s.available}
                >
                  {s.name} · hasta {s.capacity} personas ·{" "}
                  {s.available ? "Disponible" : "No disponible"}
                </option>
              ))}
            </select>

            {err.salonId && (
              <p className="msg-err" role="alert">
                {err.salonId}
              </p>
            )}

            {!salonesBusy &&
              salones.length > 0 &&
              !salones.some((s) => s.available) &&
              !err.salonId && (
                <p className="notice">
                  Ninguno de los salones con capacidad suficiente está disponible
                  para esta fecha.
                </p>
              )}
            {err.salonId && <p className="msg-err" role="alert">{err.salonId}</p>}
            {!salonesBusy && !salones.length && !err.salonId && (
              <p className="notice">No hay salones disponibles para esa fecha y cantidad de personas.</p>
            )}
          </div>
        )}
        {!usaSalon && (
          <div style={{ marginTop: "1rem" }}>
            <div className="field">
              <label htmlFor="direccion-evento">Dirección del evento</label>
              <input
                id="direccion-evento"
                className={`input${err.direccionEvento ? " err" : ""}`}
                value={direccionEvento}
                onChange={(e) => { setDireccionEvento(e.target.value); setErr((e0) => ({ ...e0, direccionEvento: undefined })); }}
                placeholder="Ej: Av. Santa Fe 1234, CABA"
                autoComplete="street-address"
              />
              {err.direccionEvento && <p className="msg-err" role="alert">{err.direccionEvento}</p>}
            </div>
            {!fecha ? (
              <p className="notice">Primero elegí la fecha del evento y después vas a poder elegir el día de la visita.</p>
            ) : beforeEvent < tomorrow ? (
              <><p className="notice">Tu evento es muy pronto para agendar una visita previa. Elegí una fecha posterior o usá un salón de Arkenas.</p>{err.fechaVisitaSalon && <p className="msg-err" role="alert">{err.fechaVisitaSalon}</p>}</>
            ) : (
              <>
                <p className="hint">Día para visitar su salón (antes del {fmtDate(fecha)}).</p>
                <Calendar value={visita} onChange={(iso) => { setVisita(iso); setErr((e0) => ({ ...e0, fechaVisitaSalon: undefined })); }} unavailable={unavailable} minISO={tomorrow} maxISO={beforeEvent} />
                {visita && <p className="picked">Visita el {fmtDate(visita)}.</p>}
                {err.fechaVisitaSalon && <p className="msg-err" role="alert">{err.fechaVisitaSalon}</p>}
              </>
            )}
          </div>
        )}
      </section>

      <section className="fblock" id="campo-pago">
        <h2>Seña del evento <span className="req">Obligatorio</span></h2>
        <p className="hint">Registrá el pago inicial para confirmar la solicitud. La seña mínima es el <b>20% del presupuesto estimado</b>. El pago es simulado: los datos sensibles de la tarjeta se validan en el navegador y no se guardan en la base de datos.</p>
        {estimatedTotal > 0 && (
          <div className="notice">
            Presupuesto estimado: <b>{money(estimatedTotal)}</b> · Seña mínima (20%): <b>{money(minimumDeposit)}</b>.
          </div>
        )}
        {providerPaymentDetails.length > 0 && (
          <div className="payment-breakdown">
            <div className="payment-breakdown-head">
              <div>
                <strong>Detalle incluido en tu contratación</strong>
                <span className="muted small block">
                  La seña confirma el evento completo; acá podés ver qué aporta cada proveedor y cuánto cuesta.
                </span>
              </div>

              <span className="payment-badge">
                {providerPaymentDetails.length} proveedor
                {providerPaymentDetails.length === 1 ? "" : "es"}
              </span>
            </div>

            {providerPaymentDetails.map(({ provider, pricing, detail }) => (
              <div className="pay-provider" key={provider.id}>
                <div className="payment-provider-header">
                  <div>
                    <b>{provider.name}</b>
                    <span className="muted small block">
                      {provider.category}
                    </span>
                  </div>

                  <strong>{formatPrice(pricing.total)}</strong>
                </div>

                <div className="pay-provider-detail">
                  <span>
                    Servicio base: <b>{formatPrice(pricing.base)}</b>
                  </span>

                  {pricing.extras.map((item, index) => (
                    <span key={`${provider.id}-${index}`}>
                      {item.label} · {formatPrice(item.unitPrice)} c/u ·{" "}
                      <b>{formatPrice(item.subtotal)}</b>
                    </span>
                  ))}

                  {servicios[provider.id]?.obs?.trim() && (
                    <span className="small">
                      Observación: {servicios[provider.id].obs.trim()}
                    </span>
                  )}
                </div>

                <div className="payment-provider-total">
                  <strong>Subtotal {provider.name}</strong>
                  <strong>{formatPrice(pricing.total)}</strong>
                </div>
              </div>
            ))}

            <div className="payment-grand-total">
              <span>
                <strong>Total proveedores</strong>
              </span>

              <strong>{formatPrice(providersTotal)}</strong>
            </div>
          </div>
        )}
        <div className="field">
          <label htmlFor="monto-sena">Importe de la seña</label>
          <input id="monto-sena" className={`input${err.montoSena ? " err" : ""}`} type="number" min={minimumDeposit || 0.01} step="0.01" value={montoSena} onChange={(e) => { setMontoSena(e.target.value); setErr((e0) => ({ ...e0, montoSena: undefined })); }} placeholder={minimumDeposit ? String(minimumDeposit) : "Ej: 150000"} />
          {err.montoSena && <p className="msg-err" role="alert">{err.montoSena}</p>}
        </div>
        <div className="field">
          <label htmlFor="metodo-pago">Medio de pago</label>
          <select id="metodo-pago" className="input" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
            <option value="EFECTIVO">Efectivo</option>
            <option value="TARJETA">Tarjeta</option>
          </select>
        </div>
        {metodoPago === "TARJETA" && <div className="grid-2">
          <div className="field"><label>Número de tarjeta</label><input className={`input${err.tarjetaNumero ? " err" : ""}`} inputMode="numeric" autoComplete="cc-number" value={tarjeta.numero} onChange={(e) => setTarjeta((t) => ({ ...t, numero: e.target.value }))} placeholder="0000 0000 0000 0000" />{err.tarjetaNumero && <p className="msg-err" role="alert">{err.tarjetaNumero}</p>}</div>
          <div className="field"><label>Vencimiento</label><input className={`input${err.tarjetaVencimiento ? " err" : ""}`} autoComplete="cc-exp" value={tarjeta.vencimiento} onChange={(e) => setTarjeta((t) => ({ ...t, vencimiento: e.target.value }))} placeholder="MM/AA" />{err.tarjetaVencimiento && <p className="msg-err" role="alert">{err.tarjetaVencimiento}</p>}</div>
          <div className="field"><label>Código de seguridad</label><input className={`input${err.tarjetaCodigo ? " err" : ""}`} type="password" inputMode="numeric" autoComplete="cc-csc" value={tarjeta.codigo} onChange={(e) => setTarjeta((t) => ({ ...t, codigo: e.target.value }))} placeholder="CVV" />{err.tarjetaCodigo && <p className="msg-err" role="alert">{err.tarjetaCodigo}</p>}</div>
          <div className="field"><label>Nombre del titular</label><input className={`input${err.tarjetaTitular ? " err" : ""}`} autoComplete="cc-name" value={tarjeta.titular} onChange={(e) => setTarjeta((t) => ({ ...t, titular: e.target.value }))} />{err.tarjetaTitular && <p className="msg-err" role="alert">{err.tarjetaTitular}</p>}</div>
          <div className="field"><label>DNI/CUIT del titular</label><input className={`input${err.tarjetaDni ? " err" : ""}`} inputMode="numeric" value={tarjeta.dni} onChange={(e) => setTarjeta((t) => ({ ...t, dni: e.target.value }))} />{err.tarjetaDni && <p className="msg-err" role="alert">{err.tarjetaDni}</p>}</div>
          <div className="field"><label>Residencia / domicilio</label><input className={`input${err.tarjetaResidencia ? " err" : ""}`} autoComplete="street-address" value={tarjeta.residencia} onChange={(e) => setTarjeta((t) => ({ ...t, residencia: e.target.value }))} />{err.tarjetaResidencia && <p className="msg-err" role="alert">{err.tarjetaResidencia}</p>}</div>
        </div>}
      </section>

      {err.general && <p className="msg-err" role="alert">{err.general}</p>}
      <div className="submit-bar">
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button>
      </div>
    </div>
  );
}

/* ============================ MIS EVENTOS ============================ */

function MyEventsPage({ data }) {
  const [events, setEvents] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [salons, setSalons] = useState([]);
  const [salonsBusy, setSalonsBusy] = useState(false);
  const [paying, setPaying] = useState(null);
  const [payForm, setPayForm] = useState({ monto: "", metodo: "EFECTIVO" });
  const [reporting, setReporting] = useState(null);
  const [reportForm, setReportForm] = useState({ proveedor: "", descripcion: "", foto: null });
  const [notice, setNotice] = useState("");

  const load = async () => {
    setBusy(true);
    try {
      const rows = await api.getMyEvents();
      setEvents(rows);
      setError("");
    } catch (x) {
      setError(x.message || "No pudimos cargar tus eventos.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    let alive = true;
    if (!editForm?.usaSalonArkenas || !editForm.fechaEvento) { setSalons([]); return undefined; }
    setSalonsBusy(true);
    api.getSalons(editForm.fechaEvento, Number(editing?.guests) || 1)
      .then((rows) => { if (alive) setSalons(rows); })
      .catch(() => { if (alive) setSalons([]); })
      .finally(() => { if (alive) setSalonsBusy(false); });
    return () => { alive = false; };
  }, [editForm?.usaSalonArkenas, editForm?.fechaEvento, editing?.guests]);

  const startEdit = (event) => {
    setEditing(event);
    setEditForm({
      fechaEvento: event.date,
      usaSalonArkenas: event.usesArkenasSalon,
      salonId: event.salon ? String(event.salon.id || "") : "",
      direccionEvento: event.usesArkenasSalon ? "" : event.address || "",
      fechaVisitaSalon: event.usesArkenasSalon ? "" : event.visitDate || "",
      servicios: Object.fromEntries((event.providers || []).map((p) => [providerUiIdFromCuit(p.cuit), { obs: p.observaciones || "", detail: p.detail || {} }])),
    });
  };

  const toggleProvider = (id) => setEditForm((f) => {
    const servicios = { ...(f?.servicios || {}) };
    if (servicios[id]) delete servicios[id]; else servicios[id] = { obs: "", detail: {} };
    return { ...f, servicios };
  });

  const saveEdit = async () => {
    if (!editing || !editForm) return;
    setNotice("");
    try {
      if (!editForm.fechaEvento) throw { message: "Elegí la fecha del evento." };
      if (Object.keys(editForm.servicios || {}).length === 0) throw { message: "Elegí al menos un proveedor o servicio." };
      if (!editForm.usaSalonArkenas && (!editForm.direccionEvento.trim() || !editForm.fechaVisitaSalon)) throw { message: "Completá la dirección y la fecha de la reunión previa." };
      if (editForm.usaSalonArkenas && !editForm.salonId) throw { message: "Elegí un salón disponible." };
      const editPayload = {
        ...editForm,
        servicios: Object.entries(editForm.servicios || {}).map(([proveedorId, value]) => ({
          proveedorId,
          observaciones: value.obs || "",
          detalle: providerServiceDetail(data.providers.find((p) => p.id === proveedorId), editing.guests, value.detail || {}),
        })),
      };
      await api.updateEvent(editing.id, editPayload);
      setEditing(null); setEditForm(null);
      setNotice("El evento fue actualizado correctamente.");
      await load();
    } catch (x) {
      setNotice(x.message || "No pudimos actualizar el evento.");
    }
  };

  const cancel = async (event) => {
    if (!event.canCancel || !window.confirm("¿Querés cancelar este evento? La acción no se puede deshacer.")) return;
    try {
      await api.cancelEvent(event.id);
      setNotice("El evento fue cancelado.");
      await load();
    } catch (x) { setNotice(x.message || "No pudimos cancelar el evento."); }
  };

  const pay = async () => {
    if (!paying) return;
    const amount = Number(payForm.monto);
    if (!amount || amount <= 0) { setNotice("Ingresá un importe de seña válido."); return; }
    if (paying.minimumDeposit && amount < paying.minimumDeposit) { setNotice(`La seña mínima para este evento es ${money(paying.minimumDeposit)}.`); return; }
    try {
      await api.payDeposit(paying.id, payForm);
      setPaying(null); setPayForm({ monto: "", metodo: "EFECTIVO" });
      setNotice("La seña quedó registrada correctamente.");
      await load();
    } catch (x) { setNotice(x.message || "No pudimos registrar la seña."); }
  };

  const submitReport = async () => {
    if (!reporting) return;
    if (!reportForm.proveedor) { setNotice("Seleccioná el proveedor a reportar."); return; }
    if (reportForm.descripcion.trim().length < 3) { setNotice("Describí el motivo del reporte."); return; }
    if (!reportForm.foto) { setNotice("Adjuntá una foto como prueba."); return; }
    if (!reportForm.foto.type.startsWith("image/")) { setNotice("La prueba debe ser una imagen."); return; }
    try {
      await api.reportProvider(reporting.id, reportForm);
      setReporting(null); setReportForm({ proveedor: "", descripcion: "", foto: null });
      setNotice("El reporte fue tomado exitosamente.");
    } catch (x) { setNotice(x.message || "No pudimos enviar el reporte."); }
  };

  if (busy && !events.length) return <div className="loading">Cargando tus eventos…</div>;

  return (
    <div className="wrap">
      <h1 className="page-title">Mis eventos</h1>
      <p className="sec-sub">Consultá tus solicitudes, modificá la fecha o los servicios cuando corresponda, registrá la seña y gestioná cada evento desde un solo lugar.</p>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="msg-err" role="alert">{error}</p>}
      {!events.length && !busy && <div className="empty"><h2>Todavía no tenés eventos</h2><p>Creá tu primera solicitud desde “Solicitar evento”.</p></div>}

      <div className="event-grid">
        {events.map((event) => (
          <article className="event-card" key={event.id}>
            <div className="event-card-head">
              <div><span className="pill">#{event.id}</span><h2>{event.type}</h2></div>
              <span className={`status status-${String(event.status).toLowerCase()}`}>{event.status}</span>
            </div>
            <dl className="detail">
              <div><dt>Fecha</dt><dd>{fmtDate(event.date)}</dd></div>
              <div><dt>Invitados</dt><dd>{event.guests || "A confirmar"}</dd></div>
              <div><dt>Locación</dt><dd>{event.usesArkenasSalon ? (event.salon?.name || "Salón de Arkenas") : event.address}</dd></div>
              {event.catalogPrice != null && <div><dt>Presupuesto del catálogo</dt><dd>{money(event.catalogPrice)}</dd></div>}
              {event.catalogPrice == null && event.estimatedTotal > 0 && <div><dt>Presupuesto estimado</dt><dd>{money(event.estimatedTotal)}</dd></div>}
              {event.minimumDeposit > 0 && <div><dt>Seña mínima</dt><dd>{money(event.minimumDeposit)} (20%)</dd></div>}
              <div><dt>Seña</dt><dd>{event.payment?.paid ? `Registrada · ${money(event.payment.amount)}` : "Pendiente"}</dd></div>
            </dl>
            <div className="event-services">
              <strong>Proveedores</strong>
              {event.providers?.length ? <ul>{event.providers.map((p) => { const d=p.detail||{}; return <li key={p.cuit}><b>{p.name}</b>{d.mainLabel ? ` · ${d.mainQty || 0} ${String(d.mainLabel).toLowerCase()}` : ""}{d.extraLabel ? ` · ${d.extraQty || 0} ${String(d.extraLabel).toLowerCase()}` : ""}{p.observaciones ? ` · ${p.observaciones}` : ""}</li>; })}</ul> : <p className="muted">Todavía no seleccionaste proveedores.</p>}
            </div>
            <div className="row">
              {event.canEdit && <button className="btn btn-outline btn-sm" onClick={() => startEdit(event)}>Modificar</button>}
              {!event.payment?.paid && event.status !== "CANCELADO" && <button className="btn btn-primary btn-sm" onClick={() => { setPaying(event); setPayForm({ monto: event.minimumDeposit ? String(Math.ceil(event.minimumDeposit)) : "", metodo: "EFECTIVO" }); }}>Registrar seña</button>}
              {event.canCancel ? <button className="btn btn-outline btn-sm" onClick={() => cancel(event)}>Cancelar</button> : event.cancelReason && event.status !== "CANCELADO" ? <span className="hint inline">{event.cancelReason}</span> : null}
              {(event.status === "REALIZADO" || event.daysUntil < 0) && event.providers?.length > 0 && <button className="btn btn-outline btn-sm" onClick={() => { setReporting(event); setReportForm({ proveedor: String(event.providers[0].cuit), descripcion: "", foto: null }); }}>Reportar proveedor</button>}
            </div>
          </article>
        ))}
      </div>

      {editing && editForm && (
        <Modal onClose={() => { setEditing(null); setEditForm(null); }} label="Modificar evento">
          <div className="modal-body">
            <h2>Modificar evento #{editing.id}</h2>
            <p className="hint">La modificación permite cambiar la fecha y los servicios seleccionados, además de la locación cuando corresponda.</p>
            <div className="field"><label>Fecha del evento</label><input className="input" type="date" value={editForm.fechaEvento} onChange={(e) => setEditForm((f) => ({ ...f, fechaEvento: e.target.value }))} /></div>
            <div className="field"><Switch checked={editForm.usaSalonArkenas} onChange={(v) => setEditForm((f) => ({ ...f, usaSalonArkenas: v, salonId: "", fechaVisitaSalon: v ? "" : f.fechaVisitaSalon }))} label="Usar salón de Arkenas" desc="Solo se mostrarán salones disponibles para la nueva fecha." /></div>
            {editForm.usaSalonArkenas ? (
              <div className="field"><label>Salón</label><select className="input" value={editForm.salonId} onChange={(e) => setEditForm((f) => ({ ...f, salonId: e.target.value }))}><option value="">{salonsBusy ? "Buscando…" : "Elegí un salón"}</option>{salons.map((s) => <option key={s.id} value={s.id}>{s.name} · hasta {s.capacity}</option>)}</select></div>
            ) : (
              <><div className="field"><label>Dirección</label><input className="input" value={editForm.direccionEvento} onChange={(e) => setEditForm((f) => ({ ...f, direccionEvento: e.target.value }))} /></div><div className="field"><label>Fecha previa de reunión</label><input className="input" type="date" value={editForm.fechaVisitaSalon} onChange={(e) => setEditForm((f) => ({ ...f, fechaVisitaSalon: e.target.value }))} /></div></>
            )}
            <div className="field"><label>Servicios y proveedores</label><div className="svc-list">{data.providers.filter((p) => p.cuit).map((p) => {
              const selected = !!editForm.servicios[p.id];
              const detail = selected ? providerServiceDetail(p, editing?.guests, editForm.servicios[p.id].detail || {}) : null;
              return <div key={p.id} className={`svc${selected ? " on" : ""}`}>
                <button className="svc-head" onClick={() => toggleProvider(p.id)}><span className="check" aria-hidden="true">{selected ? "✓" : ""}</span><span><strong>{p.name}</strong><span className="muted small block">{p.category}</span></span></button>
                {selected && <div className="svc-body svc-detail-grid">
                  <div className="field"><label>{detail.mainLabel}</label><input className="input" type="number" min="0" value={detail.mainQty} onChange={(e) => setEditForm((f) => ({ ...f, servicios: { ...f.servicios, [p.id]: { ...f.servicios[p.id], detail: { ...(f.servicios[p.id]?.detail || {}), mainQty: Number(e.target.value) } } } }))} /></div>
                  <div className="field"><label>{detail.extraLabel}</label><input className="input" type="number" min="0" value={detail.extraQty} onChange={(e) => setEditForm((f) => ({ ...f, servicios: { ...f.servicios, [p.id]: { ...f.servicios[p.id], detail: { ...(f.servicios[p.id]?.detail || {}), extraQty: Number(e.target.value) } } } }))} /></div>
                  <div className="field svc-notes"><label>Observaciones</label><textarea className="input textarea" rows={2} value={editForm.servicios[p.id].obs} onChange={(e) => setEditForm((f) => ({ ...f, servicios: { ...f.servicios, [p.id]: { ...f.servicios[p.id], obs: e.target.value } } }))} /></div>
                </div>}
              </div>;
            })}</div></div>
            <div className="row"><button className="btn btn-primary" onClick={saveEdit}>Guardar cambios</button><button className="btn btn-outline" onClick={() => { setEditing(null); setEditForm(null); }}>Cancelar</button></div>
          </div>
        </Modal>
      )}

      {paying && (
        <Modal onClose={() => setPaying(null)} label="Registrar seña">
          <div className="modal-body">
            <h2>Registrar seña del evento #{paying.id}</h2>
            <p className="hint">La seña mínima es el 20% del presupuesto estimado. Antes de pagar, revisá qué está aportando cada proveedor.</p>
            {paying.estimatedTotal > 0 && <div className="notice">Presupuesto estimado: <b>{money(paying.estimatedTotal)}</b> · mínimo: <b>{money(paying.minimumDeposit)}</b>.</div>}
            {paying.providers?.length > 0 && <div className="payment-breakdown compact">
              <strong>Detalle por proveedor</strong>
              {paying.providers.map((p) => { const d = p.detail || {}; return <div className="pay-provider" key={p.cuit}><div><b>{p.name}</b><span className="muted small block">{p.category}</span></div><div className="pay-provider-detail">{d.mainLabel && <span><b>{d.mainQty || 0}</b> {String(d.mainLabel).toLowerCase()}</span>}{d.extraLabel && <span><b>{d.extraQty || 0}</b> {String(d.extraLabel).toLowerCase()}</span>}{p.observaciones && <span className="small">{p.observaciones}</span>}</div></div>; })}
            </div>}
            <div className="field"><label>Importe</label><input className="input" type="number" min={paying.minimumDeposit || 0.01} step="0.01" value={payForm.monto} onChange={(e) => setPayForm((f) => ({ ...f, monto: e.target.value }))} placeholder={paying.minimumDeposit ? String(Math.ceil(paying.minimumDeposit)) : "Ej: 150000"} /></div>
            <div className="field"><label>Medio de pago</label><select className="input" value={payForm.metodo} onChange={(e) => setPayForm((f) => ({ ...f, metodo: e.target.value }))}><option value="EFECTIVO">Efectivo</option><option value="TARJETA">Tarjeta</option></select></div>
            <div className="row"><button className="btn btn-primary" onClick={pay}>Registrar seña</button><button className="btn btn-outline" onClick={() => setPaying(null)}>Cancelar</button></div>
          </div>
        </Modal>
      )}

      {reporting && (
        <Modal onClose={() => setReporting(null)} label="Reportar proveedor">
          <div className="modal-body"><h2>Reportar proveedor del evento #{reporting.id}</h2><p className="hint">El reporte requiere una descripción y una foto de prueba.</p><div className="field"><label>Proveedor</label><select className="input" value={reportForm.proveedor} onChange={(e) => setReportForm((f) => ({ ...f, proveedor: e.target.value }))}>{reporting.providers.map((p) => <option key={p.cuit} value={p.cuit}>{p.name}</option>)}</select></div><div className="field"><label>Motivo</label><textarea className="input textarea" rows={4} value={reportForm.descripcion} onChange={(e) => setReportForm((f) => ({ ...f, descripcion: e.target.value }))} /></div><div className="field"><label>Foto de prueba</label><input type="file" accept="image/*" onChange={(e) => setReportForm((f) => ({ ...f, foto: e.target.files?.[0] || null }))} /></div><div className="row"><button className="btn btn-primary" onClick={submitReport}>Enviar reporte</button><button className="btn btn-outline" onClick={() => setReporting(null)}>Cancelar</button></div></div>
        </Modal>
      )}
    </div>
  );
}

/* ============================ SUGERENCIAS ============================ */

function SuggestionsPage() {
  const [descripcion, setDescripcion] = useState("");
  const [files, setFiles] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const selectFiles = (list) => {
    const next = [];
    for (const f of Array.from(list)) {
      if (!f.type.startsWith("image/")) { setMsg(`${f.name} no es una imagen.`); continue; }
      if (f.size > MAX_MB * 1024 * 1024) { setMsg(`${f.name} pesa más de ${MAX_MB} MB.`); continue; }
      if (next.length < MAX_FOTOS) next.push(f);
    }
    setFiles(next);
    if (!next.length && list.length) setMsg("No se seleccionaron imágenes válidas."); else setMsg("");
  };

  const send = async () => {
    if (descripcion.trim().length < 10) { setMsg("Describí la idea con al menos 10 caracteres."); return; }
    setBusy(true); setMsg("");
    try {
      await api.submitSuggestion({ descripcion, fotos: files });
      setDescripcion(""); setFiles([]); setMsg("Tu sugerencia fue recibida exitosamente.");
    } catch (x) { setMsg(x.message || "No pudimos enviar la sugerencia."); }
    finally { setBusy(false); }
  };

  return <div className="wrap narrow"><h1 className="page-title">Tengo una idea</h1><p className="sec-sub">Contanos qué tipo de evento o servicio te gustaría que sumemos a Arkenas.</p><section className="fblock"><h2>Tu sugerencia</h2><textarea className="input textarea" rows={6} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej: Me gustaría que agreguen una opción de evento inspirada en..." /><p className="hint">Podés adjuntar hasta {MAX_FOTOS} fotos de referencia.</p><input type="file" accept="image/*" multiple onChange={(e) => selectFiles(e.target.files)} />{files.length > 0 && <p className="muted small">{files.length} imagen(es) seleccionada(s).</p>}{msg && <p className={msg.includes("recibida") ? "ok-text" : "msg-err"} role="status">{msg}</p>}<div className="submit-bar"><button className="btn btn-primary" onClick={send} disabled={busy}>{busy ? "Enviando…" : "Enviar sugerencia"}</button></div></section></div>;
}

/* ============================ MI CUENTA ============================ */

function AccountPage({ onDeleted }) {
  const [account, setAccount] = useState(null);
  const [permission, setPermission] = useState(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ nombre: "", correo: "", telefono: "", passwordActual: "", passwordNueva: "" });

  const load = async () => {
    setBusy(true);
    try {
      const [a, p] = await Promise.all([api.getAccount(), api.canDeleteAccount()]);
      setAccount(a);
      setPermission(p);
      setForm({ nombre: a.nombre, correo: a.correo, telefono: a.telefono || "", passwordActual: "", passwordNueva: "" });
      setMsg("");
    } catch (x) { setMsg(x.message || "No pudimos cargar tu cuenta."); }
    finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true); setMsg(""); setOk("");
    try {
      const updated = await api.updateAccount({
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        telefono: form.telefono.trim(),
        passwordActual: form.passwordNueva ? form.passwordActual : null,
        passwordNueva: form.passwordNueva || null,
      });
      setAccount((a) => ({ ...a, ...updated }));
      setForm((f) => ({ ...f, passwordActual: "", passwordNueva: "" }));
      setEditing(false);
      setOk("Datos actualizados correctamente.");
    } catch (x) { setMsg(x.message || "No pudimos guardar los cambios."); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    try {
      await api.deleteAccount();
      onDeleted();
    } catch (x) { setMsg(x.message || "No pudimos eliminar la cuenta."); setConfirming(false); }
  };

  if (busy && !account) return <div className="loading">Cargando tu cuenta…</div>;
  return (
    <div className="wrap narrow">
      <h1 className="page-title">Mi cuenta</h1>
      <p className="sec-sub">Consultá y modificá tus datos personales.</p>
      {msg && <p className="msg-err" role="alert">{msg}</p>}
      {ok && <p className="ok-text" role="status">{ok}</p>}
      {account && <section className="fblock">
        {!editing ? <>
          <dl className="detail">
            <div><dt>Nombre</dt><dd>{account.nombre}</dd></div>
            <div><dt>DNI/CUIT</dt><dd>{account.dni}</dd></div>
            <div><dt>Correo</dt><dd>{account.correo}</dd></div>
            <div><dt>Teléfono</dt><dd>{account.telefono || "—"}</dd></div>
            <div><dt>Alta</dt><dd>{fmtDate(account.fechaAlta)}</dd></div>
            <div><dt>Contraseña</dt><dd>••••••••</dd></div>
          </dl>
          <button className="btn btn-outline" onClick={() => { setEditing(true); setOk(""); }}>Modificar datos</button>
        </> : <>
          <div className="field"><label>Nombre</label><input className="input" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} /></div>
          <div className="field"><label>DNI/CUIT</label><input className="input" value={account.dni} disabled /></div>
          <div className="field"><label>Correo</label><input className="input" type="email" value={form.correo} onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))} /></div>
          <div className="field"><label>Teléfono</label><input className="input" value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} /></div>
          <p className="hint">Para cambiar la contraseña, completá los dos campos siguientes. Si no querés cambiarla, dejalos vacíos.</p>
          <div className="field"><label>Contraseña actual</label><input className="input" type="password" value={form.passwordActual} onChange={(e) => setForm((f) => ({ ...f, passwordActual: e.target.value }))} /></div>
          <div className="field"><label>Nueva contraseña</label><input className="input" type="password" value={form.passwordNueva} onChange={(e) => setForm((f) => ({ ...f, passwordNueva: e.target.value }))} /></div>
          <div className="row"><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button><button className="btn btn-outline" onClick={() => { setEditing(false); setMsg(""); }}>Cancelar</button></div>
        </>}
        <div className="danger-box">
          <h2>Eliminar cuenta</h2>
          {permission?.canDelete ? <p>Podés solicitar la eliminación de tu cuenta. Antes de completar la baja se te pedirá confirmación.</p> : <p>{permission?.reason}</p>}
          <button className="btn btn-outline" disabled={!permission?.canDelete} onClick={() => setConfirming(true)}>Eliminar cuenta de usuario</button>
        </div>
      </section>}
      {confirming && <Modal onClose={() => setConfirming(false)} label="Confirmar eliminación de cuenta"><div className="modal-body"><h2>¿Querés eliminar tu cuenta?</h2><p>Esta acción eliminará tu cuenta y los datos asociados gestionados por el sistema. No se puede deshacer.</p><div className="row"><button className="btn btn-primary" onClick={remove}>Sí, quiero eliminar mi cuenta</button><button className="btn btn-outline" onClick={() => setConfirming(false)}>No, quiero mantener mi cuenta</button></div></div></Modal>}
    </div>
  );
}


/* ============================ PROVEEDORES Y COMENTARIOS ============================ */

function ProvidersPage({ data, user, onAddComment }) {
  const providers = data.providers;
  const [categoryFilter, setCategoryFilter] = useState("Todos");
  const [search, setSearch] = useState("");
  const categories = ["Todos", ...Array.from(new Set(providers.map((p) => p.category).filter(Boolean))).sort()];
  const shownProviders = providers.filter((p) => (categoryFilter === "Todos" || p.category === categoryFilter) && (!search.trim() || `${p.name} ${p.category} ${p.desc}`.toLowerCase().includes(search.trim().toLowerCase())));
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
      <div className="provider-filters">
        <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar proveedor o servicio…" aria-label="Buscar proveedores" />
        <select className="input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filtrar por categoría">
          {categories.map((c) => <option key={c} value={c}>{c === "Todos" ? "Todas las categorías" : c}</option>)}
        </select>
      </div>

      {shownProviders.map((p) => {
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
              {(p.works || []).slice(0, 3).map((w) => (
                <div
                  className="work"
                  key={w.id || w.img || w.title}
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
  const qualifyingIds = user.contratacionesCalificables || [];
  const usedProviders = providers.filter((p) => qualifyingIds.includes(p.id));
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
    } finally {
      setBusy(false);
    }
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
      {usedProviders.length === 0 && <p className="hint">Las calificaciones de proveedores se habilitan después de que finalice un evento en el que hayan participado.</p>}
      {err && <p className="msg-err" role="alert">{err}</p>}
      {ok && <p className="ok-text" role="status">Comentario publicado.</p>}
      <button className="btn btn-primary btn-sm" onClick={send} disabled={busy} style={{ marginTop: ".8rem" }}>{busy ? "Publicando…" : "Publicar comentario"}</button>
    </div>
  );
}

/* ============================ PANEL DE PROVEEDOR ============================ */

function ProviderAvailabilityCalendar({
  blocked,
  events,
  disabled,
  value,
  onSelect,
}) {
  const minISO = toISO(new Date());
  const now = new Date();

  const [cur, setCur] = useState({
    y: now.getFullYear(),
    m: now.getMonth(),
  });

  const first = new Date(cur.y, cur.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const total = new Date(cur.y, cur.m + 1, 0).getDate();

  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: total }, (_, k) => k + 1),
  ];

  const shift = (n) =>
    setCur(({ y, m }) => {
      const d = new Date(y, m + n, 1);

      return {
        y: d.getFullYear(),
        m: d.getMonth(),
      };
    });

  const title = first.toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="cal provider-cal">
      <div className="cal-head">
        <button
          type="button"
          className="icon-btn"
          onClick={() => shift(-1)}
        >
          ‹
        </button>

        <strong>
          {title.charAt(0).toUpperCase() + title.slice(1)}
        </strong>

        <button
          type="button"
          className="icon-btn"
          onClick={() => shift(1)}
        >
          ›
        </button>
      </div>

      <div className="cal-grid">
        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"].map((d) => (
          <span className="cal-dow" key={d}>
            {d}
          </span>
        ))}

        {cells.map((d, i) => {
          if (!d) {
            return <span key={`e${i}`} />;
          }

          const iso = toISO(new Date(cur.y, cur.m, d));

          const past = iso < minISO;
          const hasEvent = events.has(iso);
          const isBlocked = blocked.has(iso);
          const selected = value === iso;

          const cls =
            `cal-day` +
            `${hasEvent ? " event-day" : ""}` +
            `${isBlocked ? " provider-blocked" : ""}` +
            `${selected ? " provider-selected" : ""}` +
            `${past ? " past" : ""}`;

          return (
            <button
              type="button"
              key={iso}
              className={cls}
              disabled={disabled || past}
              onClick={() => onSelect(iso)}
              title={
                hasEvent
                  ? "Evento contratado"
                  : isBlocked
                  ? "No disponible"
                  : "Disponible"
              }
            >
              {d}
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span>
          <i className="sw free" />
          Disponible
        </span>

        <span>
          <i className="sw provider-blocked" />
          No disponible
        </span>

        <span>
          <i className="sw event-day" />
          Evento contratado
        </span>
      </div>
    </div>
  );
}

function ProviderDashboard({ providerAcc, data, onUpdate }) {
  const provider = data.providers.find((p) => p.id === providerAcc.providerId) || { id: providerAcc.providerId, name: providerAcc.name, category: providerAcc.category || "", desc: providerAcc.desc || "", works: [] };
  const [name, setName] = useState(providerAcc.name || provider.name || "");
  const [category, setCategory] = useState(providerAcc.category || provider.category || "");
  const [correo, setCorreo] = useState(providerAcc.correo || "");
  const [stockInicial, setStockInicial] = useState(providerAcc.stockInicial ?? 0);
  const [desc, setDesc] = useState(providerAcc.desc || provider.desc || "");
  const [works, setWorks] = useState(provider.works || []);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [calendarData, setCalendarData] = useState({ blocked: [], events: [] });
  const [calendarValue, setCalendarValue] = useState("");
  const [calendarBusy, setCalendarBusy] = useState(false);
  const fileRef = useRef(null);
  const worksRef = useRef([]);
  worksRef.current = works;

  useEffect(() => () => worksRef.current.forEach((w) => w.blob && URL.revokeObjectURL(w.img)), []);

  const loadCalendar = async () => {
    setCalendarBusy(true);
    try { setCalendarData(await api.getProviderCalendar(provider.id)); }
    catch (x) { setUploadMsg(x.message || "No pudimos cargar el calendario."); }
    finally { setCalendarBusy(false); }
  };
  useEffect(() => { loadCalendar(); }, [provider.id]);
  const blockedSet = useMemo(() => new Set((calendarData.blocked || []).map((x) => x.date)), [calendarData]);
  const eventSet = useMemo(() => new Set((calendarData.events || []).map((x) => x.date)), [calendarData]);
  const toggleUnavailableDate = async (iso) => {
    const next = new Set(blockedSet);
    if (next.has(iso)) next.delete(iso); else next.add(iso);
    setCalendarBusy(true);
    try { await api.saveProviderCalendar(provider.id, Array.from(next).sort()); await loadCalendar(); }
    catch (x) { setUploadMsg(x.message || "No pudimos actualizar la disponibilidad."); setCalendarBusy(false); }
  };

  const addPhotos = (files) => {
    const msgs = [];
    const space = Math.max(0, MAX_FOTOS - works.length);
    const accepted = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) { msgs.push(`${f.name} no es una imagen.`); continue; }
      if (f.size > MAX_MB * 1024 * 1024) { msgs.push(`${f.name} pesa más de ${MAX_MB} MB.`); continue; }
      if (accepted.length >= space) { msgs.push(`Podés tener hasta ${MAX_FOTOS} fotos.`); break; }
      accepted.push(f);
    }
    setWorks((current) => [...current, ...accepted.map((f) => ({ title: f.name.replace(/\.[^.]+$/, ""), note: "Nuevo trabajo", img: URL.createObjectURL(f), blob: true, file: f }))]);
    setOk(false);
    setUploadMsg(msgs.join(" "));
    if (fileRef.current) fileRef.current.value = "";
  };
  const removeWork = (idx) => {
    setWorks((current) => { const removed = current[idx]; if (removed?.blob) URL.revokeObjectURL(removed.img); return current.filter((_, i) => i !== idx); });
    setOk(false);
  };

  const save = async () => {
    if (name.trim().length < 2 || category.trim().length < 2 || Number(stockInicial) < 0) {
      setUploadMsg("Completá nombre, categoría y una disponibilidad/stock válido.");
      return;
    }
    setBusy(true);
    try {
      const response = await api.updateProviderProfile(provider.id, {
        name: name.trim(), category: category.trim(), correo: correo.trim(), stockInicial: Number(stockInicial), desc: desc.trim(), works,
      });
      works.filter((w) => w.blob).forEach((w) => URL.revokeObjectURL(w.img));
      const savedWorks = (response.works || works).map((w) => ({ ...w, blob: false, file: undefined }));
      setWorks(savedWorks);
      setName(response.name || name.trim());
      setCategory(response.category || category.trim());
      setCorreo(response.correo ?? correo.trim());
      setStockInicial(response.stockInicial ?? Number(stockInicial));
      setDesc(response.desc ?? desc.trim());
      onUpdate(provider.id, { name: response.name || name.trim(), category: response.category || category.trim(), desc: response.desc ?? desc.trim(), works: savedWorks });
      setOk(true);
      setUploadMsg("");
    } catch (x) {
      setUploadMsg(x.message || "No pudimos guardar los cambios del perfil.");
      setOk(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap narrow">
      <h1 className="page-title">Tu perfil, {name || provider.name}</h1>
      <p className="sec-sub">Actualizá tus datos, disponibilidad, descripción y las fotos que ven los clientes.</p>

      <section className="fblock">
        <h2>Datos del proveedor</h2>
        <div className="field"><label>Nombre comercial</label><input className="input" value={name} onChange={(e) => { setName(e.target.value); setOk(false); }} /></div>
        <div className="field"><label>Categoría / servicio</label><input className="input" value={category} onChange={(e) => { setCategory(e.target.value); setOk(false); }} /></div>
        <div className="field"><label>Correo</label><input className="input" type="email" value={correo} onChange={(e) => { setCorreo(e.target.value); setOk(false); }} /></div>
        <div className="field"><label>Stock / disponibilidad</label><input className="input" type="number" min="0" value={stockInicial} onChange={(e) => { setStockInicial(e.target.value); setOk(false); }} /></div>
      </section>

      <section className="fblock">
        <h2>Descripción</h2>
        <p className="hint">Contá en pocas líneas qué hacés y qué te distingue.</p>
        <textarea className="input textarea" rows={3} value={desc} onChange={(e) => { setDesc(e.target.value); setOk(false); }} aria-label="Descripción del proveedor" />
      </section>

      <section className="fblock">
        <div className="provider-calendar-title">
          <div><h2>Calendario de disponibilidad</h2><p className="hint">
            Seleccioná un día para consultar su estado. Después podés marcarlo
            como disponible o no disponible con el botón que aparece debajo.
            Los eventos ya contratados aparecen en violeta y no se pueden modificar.
          </p></div>
          <div className="calendar-stats"><span><b>{(calendarData.blocked || []).length}</b> días bloqueados</span><span><b>{(calendarData.events || []).length}</b> eventos próximos</span></div>
        </div>
        <ProviderAvailabilityCalendar blocked={blockedSet} events={eventSet} disabled={calendarBusy} value={calendarValue} onSelect={setCalendarValue} />
        {calendarValue && (
        <div className="calendar-detail">
          <strong>{fmtDate(calendarValue)}</strong>

          {(calendarData.events || [])
            .filter((e) => e.date === calendarValue)
            .map((e) => (
              <div
                className="provider-event-detail"
                key={e.id}
              >
                <b>
                  Evento #{e.id} · {e.type}
                </b>

                <span>
                  {e.client
                    ? `Cliente: ${e.client}`
                    : ""}

                  {e.theme
                    ? ` · Temática: ${e.theme}`
                    : ""}

                  {e.guests
                    ? ` · ${e.guests} invitados`
                    : ""}
                </span>

                <span>
                  Locación: {e.location || "A confirmar"} · Estado:{" "}
                  {e.status}
                </span>
              </div>
            ))}

          {(calendarData.events || []).some(
            (e) => e.date === calendarValue
          ) ? (
            <div className="calendar-status-event">
              <b>Evento contratado</b>

              <span>
                Esta fecha ya está ocupada por un evento y no se puede modificar.
              </span>
            </div>
          ) : blockedSet.has(calendarValue) ? (
            <div className="calendar-status-blocked">
              <div>
                <b>No disponible</b>

                <span className="muted small block">
                  Marcaste este día como no disponible para contrataciones.
                </span>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={calendarBusy}
                onClick={() =>
                  toggleUnavailableDate(calendarValue)
                }
              >
                {calendarBusy
                  ? "Guardando…"
                  : "Volver a marcar como disponible"}
              </button>
            </div>
          ) : (
            <div className="calendar-status-free">
              <div>
                <b>Disponible</b>

                <span className="muted small block">
                  Actualmente podés recibir una contratación este día.
                </span>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={calendarBusy}
                onClick={() =>
                  toggleUnavailableDate(calendarValue)
                }
              >
                {calendarBusy
                  ? "Guardando…"
                  : "Marcar como no disponible"}
              </button>
            </div>
          )}
        </div>
      )}
        

        <div className="provider-upcoming">
          <h3>Próximos eventos asignados</h3>
          {(calendarData.events || []).length ? <div className="provider-event-grid">{(calendarData.events || []).map((e) => <article className="provider-event-card" key={e.id}>
            <div><span className="pill">#{e.id}</span><b>{fmtDate(e.date)}</b></div>
            <strong>{e.type}{e.theme ? ` · ${e.theme}` : ""}</strong>
            <span>{e.client || "Cliente"} · {e.guests || "?"} invitados</span>
            <span>{e.location || "Locación a confirmar"}</span>
            <span className="muted small">Estado: {e.status}</span>
          </article>)}</div> : <p className="muted">Todavía no tenés eventos próximos asignados.</p>}
        </div>
      </section>

      <section className="fblock">
        <h2>Fotos de tus trabajos <span className="req">Hasta {MAX_FOTOS}</span></h2>
        <p className="hint">Estas son las fotos que se muestran en tu página de promoción.</p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
        <button className="drop" onClick={() => fileRef.current && fileRef.current.click()} disabled={works.length >= MAX_FOTOS}>
          <strong>Agregar fotos</strong>
          <span className="muted small">Mostrale a los clientes tu mejor trabajo</span>
        </button>
        {uploadMsg && <p className="msg-err" role="alert">{uploadMsg}</p>}
        {works.length > 0 && (
          <div className="thumbs">
            {works.map((w, idx) => (
              <div className="thumb" key={w.img + idx}>
                <img src={w.img} alt={w.title || `Trabajo ${idx + 1}`} />
                <button onClick={() => removeWork(idx)} aria-label={`Quitar foto ${idx + 1}`}>×</button>
                <input className="input thumb-meta" value={w.title || ""} onChange={(e) => setWorks((current) => current.map((item, k) => k === idx ? { ...item, title: e.target.value } : item))} placeholder="Título" />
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


/* ============================ AYUDA / CHAT CON SOPORTE ============================ */

const SUGGESTIONS = [
  "Quiero organizar un casamiento y no sé por dónde empezar.",
  "Tengo un presupuesto ajustado, ¿qué me recomiendan?",
  "Somos unos 60 invitados, ¿qué salón y servicios conviene?",
];

function HelpPage({ goto }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const logRef = useRef(null);

  useEffect(() => {
    let alive = true;
    let firstLoad = true;

    const refreshChat = async () => {
      try {
        const chat = await api.getSupportChat();
        if (!alive) return;
        const loaded = (chat.messages || []).map((m) => ({
          id: m.id,
          from: m.from === "me" ? "me" : "admin",
          text: m.text,
        }));
        if (loaded.length) setMsgs(loaded);
        else if (firstLoad) {
          setMsgs([{ id: 0, from: "admin", text: "¡Hola! Somos el equipo de Arkenas. Contanos qué querés festejar, cuántas personas serían y para cuándo, y te ayudamos a armarlo." }]);
        }
      } catch {
        if (alive && firstLoad) {
          setMsgs([{ id: 0, from: "admin", text: "¡Hola! Somos el equipo de Arkenas. Contanos qué querés festejar, cuántas personas serían y para cuándo, y te ayudamos a armarlo." }]);
        }
      } finally {
        firstLoad = false;
      }
    };

    refreshChat();
    const timer = window.setInterval(refreshChat, 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [msgs]);

  const send = async (raw) => {
    const t = (raw ?? text).trim();
    if (!t || busy) return;
    setText(""); setBusy(true);
    setMsgs((m) => [...m, { id: Date.now(), from: "me", text: t }]);
    try {
      await api.sendConsulta(t);
      if (!asked) {
        setMsgs((m) => [...m, { id: Date.now() + 1, from: "sys", text: "Recibimos tu consulta. Soporte te responde por este medio." }]);
        setAsked(true);
      }
    } catch (x) {
      setMsgs((m) => [...m, { id: Date.now() + 2, from: "sys", text: x?.message || "No pudimos enviar la consulta. Intentá nuevamente." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap help">
      <div>
        <h1 className="page-title">¿No tenés una idea? Te ayudamos</h1>
        <p className="sec-sub">Escribile a nuestro equipo de soporte. Te orienta con la temática, los servicios y el presupuesto, sin compromiso.</p>
        <p className="hint" style={{ marginTop: "1.6rem" }}>Podés empezar con alguna de estas:</p>
        <div className="chips col">
          {SUGGESTIONS.map((s) => (<button key={s} className="chip" onClick={() => send(s)}>{s}</button>))}
        </div>
        <p className="muted" style={{ marginTop: "1.6rem" }}>
          ¿Preferís mirar opciones primero?{" "}
          <button className="link" onClick={() => goto("catalog")}>Ver el catálogo de eventos</button>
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
          <div
            className="cat-vis tall"
            style={{
              background: typeOf(open.type).grad,
              backgroundImage: open.img
                ? `linear-gradient(rgba(0,0,0,.20), rgba(0,0,0,.20)), url("${open.img}")`
                : typeOf(open.type).grad,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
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

/* ============================ APP ============================ */

export default function App() {
  // session: null | { type: "cliente", data: user } | { type: "proveedor", data: providerAcc }
  const [session, setSession] = useState(null);
  const [view, setView] = useState("home");
  const [data, setData] = useState(null);
  const [seed, setSeed] = useState({ base: null, tipo: "", nonce: 0 });

  // Carga los datos solo después de iniciar sesión (cliente o proveedor)
  useEffect(() => {
    if (!session) { setData(null); return; }
    let alive = true;
    Promise.all([
      api.getEventTypes(),
      api.getProviders(),
      api.getCatalog(),
      api.getUnavailableDates(),
      api.getGeneralComments(),
    ]).then(([eventTypes, providers, catalog, booked, comments]) => {
      if (alive) setData({ eventTypes, providers, catalog, booked, comments });
    }).catch((x) => {
      if (alive) setData({ eventTypes: EVENT_TYPES, providers: PROVIDERS, catalog: CATALOG, booked: [], comments: [] });
      console.error("No se pudieron cargar los datos de Arkenas:", x);
    });
    return () => { alive = false; };
  }, [session]);

  const goto = (v, s = {}) => {
    setSeed({ base: s.base || null, tipo: s.tipo || "", nonce: Date.now() });
    setView(v);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const logout = () => { localStorage.removeItem("arkenas_token"); setSession(null); setData(null); setView("home"); };

  const addComment = (c) => setData((d) => ({ ...d, comments: [c, ...d.comments] }));
  const updateProvider = (id, patch) =>
    setData((d) => ({ ...d, providers: d.providers.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  return (
    <div className="ark">
      <style>{CSS}</style>
      {!session ? (
        <AuthScreen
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
              <div className="loading">Cargando…</div>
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
              <div className="loading">Cargando…</div>
            ) : view === "home" ? (
              <Home data={data} goto={goto} />
            ) : view === "form" ? (
              <RequestForm key={seed.nonce} data={data} seed={seed} goto={goto} />
            ) : view === "providers" ? (
              <ProvidersPage data={data} user={session.data} onAddComment={addComment} />
            ) : view === "catalog" ? (
              <CatalogPage data={data} goto={goto} />
            ) : view === "events" ? (
              <MyEventsPage data={data} />
            ) : view === "suggestions" ? (
              <SuggestionsPage />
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
.ark .grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 1rem}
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
.ark .cal-day.warning,.ark .sw.warning{background:#F0B35A;color:#4E2B00}
.ark .cal-day.past{background:transparent;color:#B5AEC3}
.ark .cal-legend{display:flex;gap:1rem;flex-wrap:wrap;margin-top:.9rem;font-size:.82rem;color:var(--suave)}
.ark .cal-legend span{display:flex;align-items:center;gap:.4rem}
.ark .sw{display:inline-block;width:14px;height:14px;border-radius:4px}
.ark .sw.free{background:var(--lila);border:1px solid var(--linea)}
.ark .sw.booked{background:var(--gris)}
.ark .sw.sel{background:var(--peonia)}


.ark .provider-filters{display:grid;grid-template-columns:2fr 1fr;gap:.8rem;margin:1.2rem 0 1.5rem}
.ark .service-filter-box{background:var(--lila);border:1px solid var(--linea);border-radius:14px;padding:.9rem 1rem;margin:.9rem 0 1rem}
.ark .service-filters{display:grid;grid-template-columns:2fr 1fr;gap:.7rem;margin-bottom:.45rem}
.ark .svc-detail-grid{grid-template-columns:1fr 1fr}
.ark .svc-notes{grid-column:1/-1}
.ark .availability-warning{grid-column:1/-1;background:#FFF3E8;border:1px solid #F2B56B;border-radius:12px;padding:.8rem 1rem;color:#6D3B00;display:grid;gap:.55rem}
.ark .alternative-actions{display:flex;gap:.45rem;flex-wrap:wrap;align-items:center}
.ark .availability-summary{margin-top:1rem;background:#FFF3E8;border:1px solid #F2B56B;border-radius:14px;padding:1rem;color:#6D3B00;display:grid;gap:.75rem}
.ark .availability-row{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding-top:.65rem;border-top:1px solid rgba(109,59,0,.18)}
.ark .payment-breakdown{background:#fff;border:1px solid var(--linea);border-radius:16px;padding:1rem 1.1rem;margin:1rem 0}
.ark .payment-breakdown-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;margin-bottom:.35rem}
.ark .payment-badge{background:var(--lila);color:var(--ciruela);font-weight:700;font-size:.8rem;border-radius:999px;padding:.3rem .65rem;white-space:nowrap}
.ark .pay-provider{display:flex;justify-content:space-between;gap:1rem;padding:.8rem 0;border-bottom:1px solid var(--linea)}
.ark .pay-provider:last-child{border-bottom:0}
.ark .pay-provider-detail{display:flex;gap:.5rem;flex-wrap:wrap;justify-content:flex-end;align-items:center;color:var(--suave);text-align:right}
.ark .pay-provider-detail>span{background:var(--lila);border-radius:999px;padding:.25rem .55rem}
.ark .cal-day.provider-blocked,.ark .sw.provider-blocked{background:#F0B35A;color:#4E2B00;text-decoration:none}
.ark .cal-day.provider-selected{
  outline:3px solid var(--ciruela);
  outline-offset:2px;
}

.ark .cal-day.provider-selected.provider-blocked{
  outline:3px solid var(--ciruela);
}

.ark .cal-day.provider-selected.event-day{
  outline:3px solid var(--dorado);
}

.ark .calendar-status-free,
.ark .calendar-status-blocked,
.ark .calendar-status-event{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:1rem;
  flex-wrap:wrap;
  padding-top:.65rem;
  border-top:1px solid var(--linea);
}

.ark .calendar-status-free{
  color:#166044;
}

.ark .calendar-status-blocked{
  color:#6D3B00;
}

.ark .calendar-status-event{
  color:var(--ciruela);
}
.ark .cal-day.event-day,.ark .sw.event-day{background:#7950B8;color:#fff;text-decoration:none}
.ark .calendar-detail{margin-top:.8rem;background:var(--lila);border-radius:12px;padding:.8rem 1rem;display:grid;gap:.55rem}
.ark .provider-event-detail{display:grid;gap:.18rem;padding-top:.5rem;border-top:1px solid var(--linea)}
.ark .provider-calendar-title{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;flex-wrap:wrap}
.ark .calendar-stats{display:flex;gap:.5rem;flex-wrap:wrap}.ark .calendar-stats span{background:var(--lila);border-radius:999px;padding:.35rem .7rem;font-size:.82rem;color:var(--ciruela)}
.ark .provider-upcoming{margin-top:1.4rem}.ark .provider-upcoming h3{margin-bottom:.7rem}
.ark .provider-event-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.7rem}
.ark .provider-event-card{border:1px solid var(--linea);border-radius:14px;background:#fff;padding:.85rem;display:grid;gap:.38rem}.ark .provider-event-card>div{display:flex;justify-content:space-between;gap:.7rem;align-items:center}
@media(max-width:700px){.ark .provider-filters,.ark .service-filters,.ark .svc-detail-grid{grid-template-columns:1fr}.ark .pay-provider,.ark .availability-row{display:block}.ark .pay-provider-detail{justify-content:flex-start;text-align:left;margin-top:.45rem}.ark .alternative-actions{margin-top:.45rem}}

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

.ark .check-row{display:flex;gap:.6rem;align-items:flex-start;margin:1rem 0;color:var(--texto);font-size:.92rem}
.ark .check-row input{margin-top:.25rem;accent-color:var(--uva)}
.ark .event-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:1rem;margin-top:2rem}
.ark .event-card{background:#fff;border:1px solid var(--linea);border-radius:20px;padding:1.25rem;box-shadow:0 5px 18px rgba(36,26,56,.05)}
.ark .event-card-head{display:flex;justify-content:space-between;gap:.8rem;align-items:flex-start}
.ark .event-card-head h2{font-size:1.45rem;margin-top:.5rem}
.ark .pill{display:inline-block;padding:.22rem .55rem;border-radius:999px;background:var(--lila);color:var(--ciruela);font-size:.8rem}
.ark .status{padding:.25rem .65rem;border-radius:999px;font-size:.76rem;font-weight:700;background:var(--lila);color:var(--ciruela)}
.ark .status-cancelado{background:#f8e7eb;color:var(--error)}
.ark .status-realizado{background:#e6f5ed;color:var(--ok)}
.ark .event-services{border-top:1px solid var(--linea);margin-top:1rem;padding-top:1rem}
.ark .event-services ul{margin:.45rem 0 0;padding-left:1.15rem;display:grid;gap:.25rem}
.ark .hint.inline{display:inline-flex;align-items:center;padding:.45rem 0}
.ark .danger-box{margin-top:2rem;padding:1rem;border:1px solid #e4b7c0;background:#fff7f8;border-radius:16px}
.ark .danger-box h2{font-size:1.35rem;margin-bottom:.4rem;color:var(--error)}
.ark .thumb-meta{position:absolute;left:6px;right:6px;bottom:6px;width:calc(100% - 12px)!important;margin:0;background:rgba(255,255,255,.92);padding:.3rem .45rem;font-size:.75rem}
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

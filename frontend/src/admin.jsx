import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./admin.css";

async function api(path, options = {}) {
  const token = localStorage.getItem("arkenas_admin_token");
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body !== undefined && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data.error || { message: "Ocurrió un error." };
  return data;
}

function Login({ onDone }) {
  const [usuario, setUsuario] = useState("admin@arkenas.local");
  const [password, setPassword] = useState("Admin12345!");
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setError("");
    try { const s = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ usuario, password }) }); localStorage.setItem("arkenas_admin_token", s.token); onDone(s); }
    catch (x) { setError(x.message || "No se pudo iniciar sesión."); }
  };
  return <div className="admin-login"><form onSubmit={submit}><h1>Arkenas · Administrador</h1><p>Panel para reportes, cuentas, catálogo, proveedores y soporte.</p><label>Correo<input value={usuario} onChange={e => setUsuario(e.target.value)} /></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} /></label>{error && <div className="error">{error}</div>}<button>Ingresar</button></form></div>;
}

function Reports() {
  const [items, setItems] = useState([]); const [selected, setSelected] = useState(null); const [valid, setValid] = useState(true); const [just, setJust] = useState(""); const [msg, setMsg] = useState("");
  const load = () => api("/api/admin/reportes").then(setItems);
  useEffect(() => { load(); }, []);
  const evaluate = async () => { try { await api(`/api/admin/reportes/${selected.id}/evaluacion`, { method: "POST", body: JSON.stringify({ valido: valid, justificacion: just }) }); setMsg("Evaluación registrada y enviada a gerencia."); setSelected(null); setJust(""); load(); } catch (x) { setMsg(x.message || "No se pudo evaluar."); } };
  return <section><h2>Panel de reportes</h2>{msg && <div className="ok">{msg}</div>}<table><thead><tr><th>#</th><th>Usuario</th><th>Proveedor</th><th>Descripción</th><th>Prueba</th><th>Estado</th><th></th></tr></thead><tbody>{items.map(r => <tr key={r.id}><td>{r.id}</td><td>{r.usuario.nombre}<br/><small>{r.usuario.id}</small></td><td>{r.proveedor.nombre}<br/><small>{r.proveedor.cuit}</small></td><td>{r.descripcion}</td><td><a href={r.foto} target="_blank">Ver foto</a></td><td>{r.estado}</td><td>{r.estado === "PENDIENTE" && <button className="small-btn" onClick={() => setSelected(r)}>Evaluar reporte</button>}</td></tr>)}</tbody></table>{selected && <div className="panel"><h3>Evaluar reporte #{selected.id}</h3><div className="choice"><button className={valid ? "active" : ""} onClick={() => setValid(true)}>Sí, es válido</button><button className={!valid ? "active" : ""} onClick={() => setValid(false)}>No, no es válido</button></div><textarea rows="5" placeholder="Justificación obligatoria" value={just} onChange={e => setJust(e.target.value)} /><div className="actions"><button onClick={evaluate} disabled={just.trim().length < 5}>Guardar evaluación</button><button className="secondary" onClick={() => setSelected(null)}>Cancelar</button></div></div>}</section>;
}

function Accounts() {
  const [users, setUsers] = useState([]); const [providers, setProviders] = useState([]); const [reason, setReason] = useState(""); const [target, setTarget] = useState(null); const [msg, setMsg] = useState("");
  const load = () => Promise.all([api("/api/admin/usuarios"), api("/api/admin/proveedores")]).then(([u,p]) => { setUsers(u); setProviders(p); });
  useEffect(() => { load(); }, []);
  const remove = async () => { if (!target || reason.trim().length < 3) return; try { const path = target.kind === "user" ? `/api/admin/usuarios/${target.id}` : `/api/admin/proveedores/${target.id}`; await api(path, { method: "DELETE", body: JSON.stringify({ motivo: reason }) }); setMsg("Cuenta eliminada y baja reportada a gerencia."); setTarget(null); setReason(""); load(); } catch (x) { setMsg(x.message || "No se pudo eliminar."); } };
  return <section><h2>Clientes y proveedores</h2>{msg && <div className="ok">{msg}</div>}<div className="two"><div><h3>Clientes</h3>{users.map(u => <div className="list-row" key={u.id}><span><b>{u.nombre}</b><small>{u.id} · {u.correo}</small></span><button className="danger" onClick={() => setTarget({ kind: "user", id: u.id, name: u.nombre })}>Eliminar</button></div>)}</div><div><h3>Proveedores</h3>{providers.map(p => <div className="list-row" key={p.id}><span><b>{p.nombre}</b><small>{p.cuit} · {p.categoria}</small></span><button className="danger" onClick={() => setTarget({ kind: "provider", id: p.id, name: p.nombre })}>Eliminar</button></div>)}</div></div>{target && <div className="panel"><h3>Eliminar {target.name}</h3><textarea rows="4" placeholder="Motivo de eliminación" value={reason} onChange={e => setReason(e.target.value)} /><div className="actions"><button className="danger" disabled={reason.trim().length < 3} onClick={remove}>Eliminar usuario</button><button className="secondary" onClick={() => setTarget(null)}>Cancelar</button></div></div>}</section>;
}

function Catalog() {
  const [items, setItems] = useState([]); const [msg, setMsg] = useState(""); const [dragged, setDragged] = useState(null);
  const load = () => api("/api/admin/catalogo").then(setItems);
  useEffect(() => { load(); }, []);
  const move = (from,to) => { if (to < 0 || to >= items.length) return; const next = [...items]; [next[from], next[to]] = [next[to], next[from]]; setItems(next); };
  const dropAt = (to) => { if (dragged == null || dragged === to) return; const next = [...items]; const [item] = next.splice(dragged, 1); next.splice(to, 0, item); setItems(next); setDragged(null); };
  const save = async () => { try { await api("/api/admin/catalogo/orden", { method: "PUT", body: JSON.stringify({ ids: items.map(x => x.id) }) }); setMsg("Orden actualizado."); } catch (x) { setMsg(x.message || "No se pudo guardar."); } };
  return <section><h2>Organizando catálogo</h2><p>Mantené apretado un evento y arrastralo a la posición deseada, o usá las flechas.</p>{msg && <div className="ok">{msg}</div>}<div className="catalog-list">{items.map((x,i) => <div className="list-row" key={x.id} draggable onDragStart={() => setDragged(i)} onDragOver={e => e.preventDefault()} onDrop={() => dropAt(i)}><span><b>{i+1}. {x.name}</b><small>{x.type} · ARS {x.price.toLocaleString("es-AR")}</small></span><span><button className="small-btn" onClick={() => move(i,i-1)}>↑</button><button className="small-btn" onClick={() => move(i,i+1)}>↓</button></span></div>)}</div><button onClick={save}>Guardar orden</button></section>;
}

function CreateProvider() {
  const [f, setF] = useState({ cuit:"", nombre:"", categoria:"", descripcion:"", stockInicial:"", correo:"", usuarioLogin:"", contrasena:"" }); const [result, setResult] = useState(""); const [error, setError] = useState("");
  const submit = async e => { e.preventDefault(); setError(""); try { const r = await api("/api/admin/proveedores", { method:"POST", body:JSON.stringify({ ...f, cuit:Number(f.cuit), stockInicial:Number(f.stockInicial) }) }); setResult(`Perfil creado. Usuario: ${r.usuario} · Contraseña inicial: ${r.contrasenaInicial}`); } catch(x) { setError(x.message || "No se pudo crear el proveedor."); } };
  return <section><h2>Crear perfil de proveedor</h2>{result && <div className="ok">{result}</div>}{error && <div className="error">{error}</div>}<form className="grid-form" onSubmit={submit}>{[ ["cuit","CUIT"],["nombre","Nombre"],["categoria","Categoría"],["descripcion","Descripción del servicio"],["stockInicial","Stock inicial"],["correo","Correo (opcional)"],["usuarioLogin","Usuario de acceso (opcional)"],["contrasena","Contraseña inicial (opcional)"] ].map(([k,l]) => <label key={k}>{l}<input value={f[k]} onChange={e=>setF({...f,[k]:e.target.value})} required={!["correo","usuarioLogin","contrasena"].includes(k)} /></label>)}<button>Crear perfil</button></form></section>;
}

function Support() {
  const [data,setData]=useState({activeCount:0,chats:[]}); const [selected,setSelected]=useState(null); const [text,setText]=useState("");
  const load=()=>api("/api/admin/soporte").then(setData); useEffect(()=>{load(); const t=setInterval(load,5000); return()=>clearInterval(t);},[]);
  const send=async()=>{if(!selected||!text.trim())return; await api(`/api/admin/soporte/${selected.id}/mensajes`,{method:"POST",body:JSON.stringify({mensaje:text})}); setText(""); load();};
  const close=async()=>{if(!selected)return; await api(`/api/admin/soporte/${selected.id}/cerrar`,{method:"POST"}); setSelected(null); load();};
  return <section><h2>Soporte · {data.activeCount} sesiones activas</h2><div className="two"><div>{data.chats.map(c=><button className={`chat-select ${selected?.id===c.id?'active':''}`} key={c.id} onClick={()=>setSelected(c)}>{c.usuario.nombre}<small>{c.usuario.id}</small></button>)}</div><div className="chat-admin">{selected?<><div className="messages">{selected.messages.map(m=><div key={m.id} className={m.from==='CLIENTE'?'in':'out'}>{m.text}</div>)}</div><div className="actions"><input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Responder"/><button onClick={send}>Responder</button><button className="secondary" onClick={close}>Finalizar consulta</button></div></>:<p>Elegí una sesión activa.</p>}</div></div></section>;
}

function App() {
  const [session,setSession]=useState(null); const [tab,setTab]=useState("reports");
  useEffect(()=>{ const raw=localStorage.getItem("arkenas_admin_session"); if(raw) setSession(JSON.parse(raw)); },[]);
  if(!session) return <Login onDone={s=>{localStorage.setItem("arkenas_admin_session",JSON.stringify(s));setSession(s)}}/>;
  const logout=()=>{localStorage.removeItem("arkenas_admin_token");localStorage.removeItem("arkenas_admin_session");setSession(null)};
  return <div className="admin"><header><div><b>Arkenas</b><span>Panel administrador</span></div><button onClick={logout}>Cerrar sesión</button></header><nav>{[["reports","Reportes"],["accounts","Cuentas"],["catalog","Catálogo"],["provider","Crear proveedor"],["support","Soporte"]].map(([id,l])=><button className={tab===id?'active':''} key={id} onClick={()=>setTab(id)}>{l}</button>)}</nav><main>{tab==='reports'?<Reports/>:tab==='accounts'?<Accounts/>:tab==='catalog'?<Catalog/>:tab==='provider'?<CreateProvider/>:<Support/>}</main></div>;
}

createRoot(document.getElementById("admin-root")).render(<App/>);

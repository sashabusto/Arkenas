# Checklist de requerimientos funcionales — Arkenas

Este archivo resume dónde quedó cubierta la sección **3.1 Requerimientos específicos** del Documento Funcional.

| Requerimientos | Cobertura en esta entrega |
|---|---|
| 1–6 · Inicio de sesión y registro | Inicio por correo o DNI/CUIT según rol, validaciones y mensajes específicos. Cliente con registro propio; proveedor creado por administrador. |
| 7–17 · Alta de eventos | Tipo, invitados, fecha, proveedores/servicios, observaciones, temática, fotos, locación, salones disponibles, reunión previa, validaciones obligatorias, guardado y confirmación. |
| 18–19 · Cancelación y seña | Cancelación con anticipación mínima de 10 días. Seña registrada al crear el evento; medios EFECTIVO/TARJETA simulados sin persistir datos sensibles de tarjeta. |
| 20–27 · Proveedores y feed | Listado público con trabajos; alta por administrador; acceso propio; edición de datos, descripción, stock/disponibilidad y galería; validación de imágenes. |
| 28–31 · Catálogo | Eventos prearmados con presupuesto, detalle, servicios y temática; uso como base del formulario; orden administrable por arrastre. |
| 32–35 · Soporte | Chat privado cliente–soporte, panel propio de Soporte, respuesta/finalización y cierre automático por inactividad. |
| 36–38 · Calificaciones | Comentario general y calificación de proveedores; un proveedor solo puede calificarse si participó en un evento finalizado del cliente. |
| 39 · Sugerencias | Formulario de sugerencias con descripción y fotos de referencia. |
| 40 · Mis eventos | Consulta de eventos pasados y futuros, con modificación/cancelación según reglas. |
| 41–43 · Reportes | Reporte de proveedores participantes con descripción y foto obligatoria, manteniendo el flujo definido en los casos de uso. |
| 44–47 · Panel de reportes | Administrador visualiza reportes, prueba y usuarios involucrados; determina validez, justifica y la evaluación queda registrada. |
| 48–50 · Baja administrativa | Administrador elimina clientes/proveedores, exige motivo y registra auditoría con administrador, cuenta y motivo. |
| 51–52 · Baja del cliente | Bloqueo por evento reservado dentro de los próximos 7 días y confirmación previa en la interfaz. |
| 53–56 · Permisos | Panel de administración protegido por JWT/rol; clientes/proveedores no pueden gestionar terceros; solo proveedor gestiona su servicio; comunicación privada restringida al chat cliente–soporte. |

## Roles de prueba

Las credenciales están en `CREDENCIALES_DEMO.md`. También se incluye una cuenta de Soporte porque el Documento Funcional la define como actor independiente.

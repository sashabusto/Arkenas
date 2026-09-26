# Arkenas — Ajustes realizados según el Documento Funcional

## Acceso y roles
- Cliente: registro propio e inicio por correo o DNI/CUIT.
- Proveedor: no se registra por sí mismo; la cuenta la crea un administrador. Puede iniciar por usuario, correo o CUIT.
- Administrador: panel independiente en `/admin`, inicio por correo o DNI, gestión de clientes/proveedores, reportes y orden del catálogo.
- Soporte: actor separado con panel en `/support`; es el único rol que responde el chat privado de clientes.
- Las rutas sensibles siguen protegidas por rol mediante JWT.

## Solicitud y gestión de eventos
- El alta exige tipo de evento, cantidad de invitados, al menos un proveedor/servicio, fecha y locación.
- Si la locación es propia, exige dirección y fecha futura de reunión previa, anterior al evento.
- Si se usa Arkenas, se valida la disponibilidad y capacidad del salón.
- El catálogo prearmado autocompleta tipo, temática, invitados y proveedores.
- Se corrigió el envío desde cero: ya no se envía `catalogoBaseId=0`, que podía producir un error de clave foránea al guardar el evento.
- Los errores de `fechaVisitaSalon`, servicios, invitados y errores generales se muestran en el formulario.
- La creación incluye registro de seña. Efectivo/tarjeta están disponibles. Para tarjeta, los datos sensibles se validan solo en el navegador y no se persisten; la base guarda únicamente importe y método.
- Modificación y cancelación quedan bloqueadas cuando faltan menos de 10 días.
- “Mis eventos” conserva modificación, cancelación, seña, reportes y consulta de proveedores.

## Cuenta del cliente
- Consulta de datos.
- Modificación de nombre, correo, teléfono y contraseña (para cambiar contraseña se valida la actual).
- Eliminación con confirmación y bloqueo por evento reservado dentro de los próximos 7 días, conforme al requerimiento numerado del documento.

## Proveedores
- Edición de nombre comercial, categoría, correo, disponibilidad/stock, descripción y galería.
- Alta/eliminación de fotos con validación de archivos de imagen.
- Solo el proveedor autenticado puede modificar su propio perfil.

## Administración
- Panel visible desde la pantalla principal y disponible en `/admin`.
- Listado de clientes y proveedores paginado de a 30.
- Alta de proveedores.
- Modificación de clientes y proveedores.
- Eliminación de clientes/proveedores con confirmación y motivo mínimo de 30 caracteres; se conserva la auditoría.
- Evaluación de reportes con validez y justificación.
- Reordenamiento del catálogo por arrastre.
- Supervisión de chats activa en modo lectura; las respuestas pertenecen al rol Soporte.

## Soporte
- Panel independiente `/support`.
- Login propio.
- Visualización de chats activos, respuesta y finalización.
- El cliente refresca el chat periódicamente para recibir las respuestas del equipo de soporte sin recargar la página.
- Cierre automático por inactividad de 10 minutos se conserva.

## Datos de prueba
Ver `CREDENCIALES_DEMO.md`. Además de estar en `database/seed.sql`, pueden crearse automáticamente al iniciar con `CREATE_DEMO_ACCOUNTS=true`.

## Nota sobre pagos
El proyecto simula el pago de la seña: no se conecta a una pasarela bancaria real y no guarda número de tarjeta, CVV ni vencimiento. Esto evita persistir datos financieros sensibles en una entrega académica; se registra el importe, método y estado de la seña.

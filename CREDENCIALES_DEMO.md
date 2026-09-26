# Credenciales de prueba — Arkenas

Estas cuentas son exclusivamente para probar la entrega funcional. Con `CREATE_DEMO_ACCOUNTS=true` (incluido en `render.yaml`) el backend las crea/actualiza de forma idempotente al iniciar, siempre que el esquema base ya exista.

## Cliente
- Acceso: `/`
- Correo: `cliente.demo@arkenas.local`
- DNI: `40999999`
- Contraseña: `ClienteArkenas123!`

## Proveedor
- Acceso: `/` → “¿Sos uno de nuestros proveedores? Ingresá acá”
- Usuario: `proveedor_demo`
- Correo: `proveedor.demo@arkenas.local`
- CUIT: `20999999999`
- Contraseña: `ProveedorArkenas123!`

## Administrador
- Acceso: `/admin`
- Correo: `admin.demo@arkenas.local`
- DNI: `30999999`
- Contraseña: `AdminArkenas123!`

## Soporte al cliente
- Acceso: `/support`
- Correo: `soporte.demo@arkenas.local`
- DNI: `31999999`
- Contraseña: `SoporteArkenas123!`

> Para una publicación real, cambiar las contraseñas y poner `CREATE_DEMO_ACCOUNTS=false` luego de terminar las pruebas.

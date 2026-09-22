# Despliegue gratuito de Arkenas

La base de datos ya se puede alojar en TiDB Cloud Starter y la aplicación en un único Web Service Docker de Render Free.

## 1. TiDB Cloud

En TiDB Cloud, abrir `Arkenas -> Connect` y copiar exactamente:

- Host
- Port (Starter usa 4000 por Public Endpoint)
- User
- Password
- CA certificate (descargar el archivo PEM)

El esquema y el seed se ejecutan una vez con MySQL Workbench. Para el deploy se dejan `AUTO_INIT_DB=false` y `AUTO_SEED=false`, porque la base ya está creada.

## 2. Render

Crear `New -> Blueprint`, seleccionar el repositorio de GitHub y usar el `render.yaml` de la raíz.

Render va a pedir los valores marcados como `sync: false` durante la creación inicial.

Variables:

```text
MYSQL_HOST=<host de TiDB>
MYSQL_USER=<usuario de TiDB>
MYSQL_PASSWORD=<password de TiDB>
RESEND_API_KEY=<API key de Resend>
```

En `Environment -> Secret Files` agregar:

```text
Filename: tidb-ca.pem
Contents: pegar el CA certificate PEM descargado de TiDB
```

Los Secret Files de Render están disponibles para un servicio Docker en `/etc/secrets/<filename>`.

## 3. Correo

`REPORT_EMAIL` ya apunta a `fiestasarkenas@gmail.com`. Para enviar correo con Resend, crear una API key y cargarla en Render como `RESEND_API_KEY`. El plan gratuito actual de Resend incluye 3.000 emails mensuales y 100 por día.

`RESEND_FROM=onboarding@resend.dev` sirve para pruebas según las condiciones de Resend; para producción o envíos a destinatarios externos conviene verificar un dominio propio en Resend y usar una dirección de ese dominio.

## 4. URL final

El Web Service de Render queda disponible en una URL `https://<nombre>.onrender.com`.

La app principal es `/` y el panel administrativo es `/admin.html`.

## 5. Limitación del plan Free

Render Free usa filesystem efímero. Las fotos subidas a `/uploads` pueden desaparecer tras reinicios/redeploys. Para una demo académica esto es aceptable; para persistencia se debe agregar un almacenamiento externo como Cloudinary/S3.

USE arkenas;

/* ================================================================
   SEED ARKENAS — CORREGIDO PARA GUARDAR LAS IMÁGENES EN LA BD
   Las rutas coinciden con las que usa el App.jsx:
   /Imagenes/...
   ================================================================ */

/* --------------------------- TIPOS DE EVENTO --------------------------- */
INSERT INTO TipoEvento (Codigo, Nombre, Tagline, Art, Grad, Imagen, Orden) VALUES
('casamiento','Casamientos','El día que soñaron, con cada detalle resuelto.','rings','linear-gradient(135deg,#2A1650 0%,#6B2C8F 55%,#E8457C 130%)','/Imagenes/Casamiento/casamiento.jpg',1),
('xv','Fiestas de XV','Una entrada inolvidable para los quince.','stars','linear-gradient(135deg,#3D1467 0%,#B62F86 55%,#FF8A6B 130%)','/Imagenes/XV/Quince.jpg',2),
('cumple','Cumpleaños','Globos, música y todos tus invitados sonriendo.','balloons','linear-gradient(135deg,#1B2568 0%,#5B37A0 55%,#FFAE5E 135%)','/Imagenes/Cumple/cumplee.jpg',3),
('corporativo','Eventos corporativos','Lanzamientos, cócteles y cierres de año con oficio.','squares','linear-gradient(135deg,#0F1B33 0%,#1F4F6B 55%,#3FB6A8 135%)','/Imagenes/Corporativo/corp.jpg',4),
('babyshower','Baby shower','Una bienvenida tierna para el bebé que viene.','moon','linear-gradient(135deg,#2E4585 0%,#6F86D6 55%,#E9A6C0 135%)','/Imagenes/BabyShower/bs.jpg',5),
('egresados','Egresados','El último baile juntos, a lo grande.','cap','linear-gradient(135deg,#1B1244 0%,#7A2FE0 55%,#F0479A 135%)','/Imagenes/Egresados/prom.jpg',6)
ON DUPLICATE KEY UPDATE
  Nombre=VALUES(Nombre),
  Tagline=VALUES(Tagline),
  Art=VALUES(Art),
  Grad=VALUES(Grad),
  Imagen=VALUES(Imagen),
  Orden=VALUES(Orden),
  Activo=1;

/* ----------------------------- PROVEEDORES ----------------------------- */
INSERT INTO Proveedor (CUIT, StockInicial, DescProducto, Nombre, Categoria, Correo, UsuarioLogin, Contrasena, Tint, ObsHint) VALUES
(20111111116,120,'Menús de autor, finger food y barra de tragos.','Sabores del Plata','Catering','catering@arkenas.local','catering_demo','scrypt$16384$8$1$e8095d12c6904997901864458aa0f828$3ebed0eaf3187ddbb83a96d190a843fd3ee3a0cebc9693cb6353ea5123429991f2d921f3e6edf5e72fc2b2a722c626483b9781646d445e59594c206aaa0bea24','#D12E68','Restricciones alimentarias, alergias y preferencias de menú.'),
(20222222223,150,'DJ, sonido profesional, pista iluminada y pantallas.','Onda Sonido y Luces','DJ, sonido e iluminación','sonido@arkenas.local','sonido_demo','scrypt$16384$8$1$e8095d12c6904997901864458aa0f828$3ebed0eaf3187ddbb83a96d190a843fd3ee3a0cebc9693cb6353ea5123429991f2d921f3e6edf5e72fc2b2a722c626483b9781646d445e59594c206aaa0bea24','#3A2266','Géneros musicales, vals, cotillón y canciones que no pueden faltar.'),
(20333333334,90,'Ambientación completa, mobiliario y estilismo por temática.','Atelier Deco','Decoración y ambientación','deco@arkenas.local','deco_demo','scrypt$16384$8$1$e8095d12c6904997901864458aa0f828$3ebed0eaf3187ddbb83a96d190a843fd3ee3a0cebc9693cb6353ea5123429991f2d921f3e6edf5e72fc2b2a722c626483b9781646d445e59594c206aaa0bea24','#2E7D9A','Colores, estilo, objetos que quieras incluir o evitar.'),
(20444444445,80,'Tortas personalizadas, mesas dulces y candy bars.','Dulce Mesa','Tortas y candy bar','dulce@arkenas.local','dulce_demo','scrypt$16384$8$1$e8095d12c6904997901864458aa0f828$3ebed0eaf3187ddbb83a96d190a843fd3ee3a0cebc9693cb6353ea5123429991f2d921f3e6edf5e72fc2b2a722c626483b9781646d445e59594c206aaa0bea24','#C9622F','Sabores, diseño de la torta y restricciones alimentarias.')
ON DUPLICATE KEY UPDATE
  DescProducto=VALUES(DescProducto),
  Nombre=VALUES(Nombre),
  Categoria=VALUES(Categoria),
  Correo=VALUES(Correo),
  UsuarioLogin=VALUES(UsuarioLogin),
  Tint=VALUES(Tint),
  ObsHint=VALUES(ObsHint),
  Activo=1;

/* ------------------------------- SALONES ------------------------------- */
INSERT INTO Salon (Nombre, Direccion, Capacidad, Descripcion) VALUES
('Salón Jardines del Plata','Av. del Libertador 6450, Buenos Aires',180,'Salón con jardín, sector de ceremonia y estacionamiento.'),
('Espacio Río Norte','Av. Costanera 2150, Vicente López',120,'Espacio moderno con terraza y salón climatizado.'),
('Casa Arkenas Centro','Av. Corrientes 3850, CABA',80,'Salón urbano para celebraciones íntimas y corporativas.');

/* --------------------------- CATÁLOGO EVENTOS --------------------------- */
INSERT INTO CatalogoEvento (IDCatalogo, Nombre, Tipo, Tematica, CantInvitados, PrecioEstimado, Descripcion, Imagen, Orden) VALUES
(1,'Casamiento íntimo en jardín','casamiento','Bohemio con flores silvestres',80,3200000,'Ceremonia y fiesta al aire libre para 80 personas, con menú de cuatro pasos y decoración floral.','/Imagenes/Casamiento/jardin.jpg',1),
(2,'XV Glam rosa y dorado','xv','Glamour rosa y dorado',120,2400000,'Ambientación completa, pista iluminada, vals coreografiado y mesa dulce a tono.','/Imagenes/XVrosa/QuinceRosa.jpg',2),
(3,'Cumple infantil aventura','cumple','Exploradores y safari',40,650000,'Candy bar temático, decoración con globos y animación musical para chicos.','/Imagenes/Cumplenene/infantil.jpg',3),
(4,'Cóctel corporativo','corporativo','Minimalista y elegante',100,1450000,'Recepción de dos horas con finger food, barra de tragos y ambientación sobria.','/Imagenes/Corporativo/cocorpo.jpg',4),
(5,'Baby shower nubes','babyshower','Nubes y luna en tonos pastel',30,480000,'Ambientación suave, torta personalizada y centros de mesa florales.','/Imagenes/BabyShowerNube/Nube.jpg',5),
(6,'Fiesta de egresados neón','egresados','Neón y pista de baile',150,1750000,'Pista LED, DJ hasta el amanecer y cena informal para toda la promoción.','/Imagenes/Neon/egreneon.jpg',6)
ON DUPLICATE KEY UPDATE
  Nombre=VALUES(Nombre),
  Tipo=VALUES(Tipo),
  Tematica=VALUES(Tematica),
  CantInvitados=VALUES(CantInvitados),
  PrecioEstimado=VALUES(PrecioEstimado),
  Descripcion=VALUES(Descripcion),
  Imagen=VALUES(Imagen),
  Orden=VALUES(Orden),
  Activo=1;

/* ---------------------- CATÁLOGO -> PROVEEDORES ------------------------ */
INSERT IGNORE INTO CatalogoEventoProveedor (IDCatalogo, CUIT) VALUES
(1,20111111116),(1,20333333334),(1,20222222223),
(2,20111111116),(2,20333333334),(2,20222222223),(2,20444444445),
(3,20333333334),(3,20444444445),(3,20222222223),
(4,20111111116),(4,20222222223),(4,20333333334),
(5,20333333334),(5,20444444445),
(6,20111111116),(6,20222222223),(6,20333333334);

/* ---------------------- FOTOS DE PROVEEDORES ---------------------------
   IDs 1001-1012 se usan para no pisar fotos ya existentes con IDs bajos.
   ON DUPLICATE KEY UPDATE hace que este seed sea repetible.
   Las rutas coinciden con las imágenes del App.jsx original.
*/
INSERT INTO FotosProveedor (ID, Foto, CUIT, Titulo, Nota) VALUES
(1001,'/Imagenes/Casamiento/quinta.jpg',20111111116,'Recepción en quinta','Casamiento'),
(1002,'/Imagenes/Corporativo/coctel.jpg',20111111116,'Cóctel corporativo','Evento corporativo'),
(1003,'/Imagenes/Catering/agua.jpg',20111111116,'Mesa y bebidas','Catering'),
(1004,'/Imagenes/Decoracion/led.jpg',20222222223,'Pista de baile LED','Fiesta de 15'),
(1005,'/Imagenes/Decoracion/microfono.jpg',20222222223,'Sonido para ceremonia','Micrófonos inalámbricos'),
(1006,'/Imagenes/Decoracion/luces.jpg',20222222223,'Show de luces','Cierre de año corporativo'),
(1007,'/Imagenes/Decoracion/boho.jpg',20333333334,'Boho chic','Macramé y madera clara'),
(1008,'/Imagenes/Decoracion/dorado.jpg',20333333334,'Noche dorada','Iluminación cálida'),
(1009,'/Imagenes/Decoracion/neonfiesta.jpg',20333333334,'Fiesta neón','Egresados'),
(1010,'/Imagenes/Catering/torta.jpg',20444444445,'Torta de tres pisos','Casamiento'),
(1011,'/Imagenes/Catering/candybar.jpg',20444444445,'Candy bar infantil','Tema safari'),
(1012,'/Imagenes/Catering/Mesadulcerosa.jpg',20444444445,'Mesa dulce rosa','XV')
ON DUPLICATE KEY UPDATE
  Foto=VALUES(Foto),
  CUIT=VALUES(CUIT),
  Titulo=VALUES(Titulo),
  Nota=VALUES(Nota);

/* ----------------------------- USUARIO ----------------------------- */
INSERT INTO Usuario (DNIoCUIT, Correo, Contrasena, Nombre, Telefono) VALUES
(40123456,'lucia.martin@arkenas.local','scrypt$16384$8$1$df1c1ed7de5afe7cc6bb2a4bb63a9f2e$3ce2eb23ae68f3fd5f4edbf85c4a3dada94af832c80cdda79c09f4e28199df8ab773fefc26a9e7eeebb0f17b97473280576010a4bcbce5006e145ae2e15c89d4','Lucía Martín','11 4567-8910')
ON DUPLICATE KEY UPDATE Correo=VALUES(Correo), Nombre=VALUES(Nombre), Telefono=VALUES(Telefono);

/* --------------------------- ADMINISTRADOR --------------------------- */
INSERT INTO Administrador (DNI, Correo, Contrasena, Nombre) VALUES
(30123456,'admin@arkenas.local','scrypt$16384$8$1$8a48bbb7fd67a61065d5ed9cb57a08f9$2c2ed2a948dc680401252a8e326dc9c2c1d2b79ab85831d51daeca14f7f07c8bd72ef4860822e006e53cfa97385c98138afb3747a5f743f81b96d4745c75e376','Administrador Arkenas')
ON DUPLICATE KEY UPDATE Correo=VALUES(Correo), Nombre=VALUES(Nombre);

/* ------------------------------ COMENTARIOS ------------------------------ */
INSERT INTO Comentarios (IDComentario, Descripcion, Puntuacion, Usuario) VALUES
(1,'Nos ayudaron a armar todo el casamiento en un mes. El equipo estuvo encima de cada detalle y el catering fue un lujo.',5,40123456),
(2,'Muy buena organización general. La comunicación fue clave para resolver cambios de último momento.',4,40123456)
ON DUPLICATE KEY UPDATE Descripcion=VALUES(Descripcion), Puntuacion=VALUES(Puntuacion);

INSERT IGNORE INTO ComentarioProveedor (IDComentario, Usuario, CUIT, Puntuacion) VALUES
(1,40123456,20111111116,5),(1,40123456,20333333334,4),(2,40123456,20222222223,5);

/* ------------------------------- EVENTO ------------------------------- */
INSERT INTO Evento (IDEvento, Direccion, FechaEvento, FechaVisita, CantInvitados, Tipo, Tema, Descripcion, DNIoCUIT, UsaSalonArkenas, IDSalon, FotografiaSolicitada, Estado)
VALUES (100,'Av. del Libertador 6450, Buenos Aires',DATE_ADD(CURDATE(),INTERVAL 30 DAY),DATE_ADD(CURDATE(),INTERVAL 24 DAY),80,'casamiento','Bohemio con flores silvestres','Casamiento de Lucía y Martín con recepción en jardín.',40123456,1,1,0,'CONFIRMADO')
ON DUPLICATE KEY UPDATE IDEvento=IDEvento;

INSERT IGNORE INTO Evento_Proveedor (FechaRealizacion, Observaciones, IDEvento, DNIoCUIT, CUIT) VALUES
(DATE_ADD(CURDATE(),INTERVAL 30 DAY),'Menú de cuatro pasos y opción vegetariana.',100,40123456,20111111116),
(DATE_ADD(CURDATE(),INTERVAL 30 DAY),'Pista cálida, ceremonia con micrófonos inalámbricos.',100,40123456,20222222223),
(DATE_ADD(CURDATE(),INTERVAL 30 DAY),'Arco floral en ceremonia y centros de mesa.',100,40123456,20333333334);

/* ------------------------- CUENTAS DE PRUEBA -------------------------
   Estas cuentas son exclusivamente para la demo funcional del proyecto.
   En una instalación real, deshabilitarlas o cambiar sus contraseñas.
*/
INSERT INTO Usuario (DNIoCUIT, Correo, Contrasena, Nombre, Telefono, Activo) VALUES
(40999999,'cliente.demo@arkenas.local','scrypt$16384$8$1$a7ce4435ee13e831380c3508a3709373$bc1eae1b2d6d2c8eb2ae340f0fd57cf0478b952dcee3944bd0f42d36e7e932fc715546486f968826e4ed3991e9861cccb9a2830b708b738924659106707ed79a','Cliente Demo Arkenas','11 4999-9999',1)
ON DUPLICATE KEY UPDATE Correo=VALUES(Correo),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Telefono=VALUES(Telefono),Activo=1;

INSERT INTO Proveedor (CUIT, StockInicial, DescProducto, Nombre, Categoria, Correo, UsuarioLogin, Contrasena, Tint, ObsHint, Activo) VALUES
(20999999999,25,'Proveedor creado para pruebas funcionales.','Proveedor Demo Arkenas','Servicio de prueba','proveedor.demo@arkenas.local','proveedor_demo','scrypt$16384$8$1$6d1cd5b7684c062b99193263652eca95$a7413fbbd4278ec0b328d06fdd22043c50c8f573fcf7a8831fb88bbe86de886c0965d606fd251ee95bd2bcdd1ada4d80c2ad3f844a49512aeac82f6d0da5c4c4','#5B37A0','Indicá observaciones para el proveedor demo.',1)
ON DUPLICATE KEY UPDATE StockInicial=VALUES(StockInicial),DescProducto=VALUES(DescProducto),Nombre=VALUES(Nombre),Categoria=VALUES(Categoria),Correo=VALUES(Correo),UsuarioLogin=VALUES(UsuarioLogin),Contrasena=VALUES(Contrasena),Tint=VALUES(Tint),ObsHint=VALUES(ObsHint),Activo=1;

INSERT INTO Administrador (DNI, Correo, Contrasena, Nombre, Activo) VALUES
(30999999,'admin.demo@arkenas.local','scrypt$16384$8$1$0a94e7ace475dd5dc91d013ff3c6011c$be3c4089c2a73df7d5f65f26923affca4fd35598ee47c54fd5e3d006eab43abe2f78238cef8661e3e86516d644a875a83e2376112c74fcd9dbf4dc1a356279c9','Administrador Demo Arkenas',1)
ON DUPLICATE KEY UPDATE DNI=VALUES(DNI),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Activo=1;

INSERT INTO Soporte (DNI, Correo, Contrasena, Nombre, Activo) VALUES
(31999999,'soporte.demo@arkenas.local','scrypt$16384$8$1$373808b7a4038cecc4f1a239ae21ec2a$c915ba0d1a20917cccca1d73e81f21de49cf8f09ad433f47645c0323b480bbe413b7eec277d391ee947de546c0b66049a242d5b51681fa562485016eb60e6d2c','Soporte Demo Arkenas',1)
ON DUPLICATE KEY UPDATE DNI=VALUES(DNI),Contrasena=VALUES(Contrasena),Nombre=VALUES(Nombre),Activo=1;

/* --------------------------- VERIFICACIÓN --------------------------- */
SELECT Codigo, Nombre, Imagen FROM TipoEvento ORDER BY Orden;
SELECT IDCatalogo, Nombre, Imagen FROM CatalogoEvento ORDER BY Orden;
SELECT CUIT, ID, Foto, Titulo, Nota FROM FotosProveedor WHERE CUIT IN (20111111116,20222222223,20333333334,20444444445) ORDER BY CUIT, ID;

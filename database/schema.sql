CREATE DATABASE IF NOT EXISTS arkenas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE arkenas;

-- Nota importante: DNI/CUIT es BIGINT porque un CUIT argentino supera el rango de INT.

CREATE TABLE IF NOT EXISTS Usuario (
    DNIoCUIT BIGINT NOT NULL,
    Correo VARCHAR(90) NOT NULL,
    Contrasena VARCHAR(255) NOT NULL,
    Nombre VARCHAR(45) NOT NULL,
    Telefono VARCHAR(30) NULL,
    FechaAlta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (DNIoCUIT),
    UNIQUE KEY uq_usuario_correo (Correo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS TipoEvento (
    Codigo VARCHAR(45) NOT NULL,
    Nombre VARCHAR(90) NOT NULL,
    Tagline VARCHAR(180) NOT NULL,
    Art VARCHAR(30) NOT NULL,
    Grad VARCHAR(255) NOT NULL,
    Imagen VARCHAR(255) NULL,
    Orden INT NOT NULL DEFAULT 0,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (Codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Proveedor (
    CUIT BIGINT NOT NULL,
    StockInicial INT NOT NULL,
    DescProducto VARCHAR(255) NOT NULL,
    Nombre VARCHAR(90) NOT NULL,
    Categoria VARCHAR(90) NOT NULL,
    Correo VARCHAR(90) NULL,
    UsuarioLogin VARCHAR(60) NULL,
    Contrasena VARCHAR(255) NULL,
    Tint VARCHAR(30) NULL,
    ObsHint VARCHAR(255) NULL,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    FechaAlta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (CUIT),
    UNIQUE KEY uq_proveedor_correo (Correo),
    UNIQUE KEY uq_proveedor_usuario_login (UsuarioLogin)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS DisponibilidadProveedor (
    CUIT BIGINT NOT NULL,
    Fecha DATE NOT NULL,
    Motivo VARCHAR(180) NULL,
    PRIMARY KEY (CUIT, Fecha),
    KEY idx_disp_proveedor_fecha (Fecha, CUIT),
    CONSTRAINT fk_disp_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS FotosProveedor (
    ID INT NOT NULL AUTO_INCREMENT,
    Foto VARCHAR(255) NOT NULL,
    CUIT BIGINT NOT NULL,
    Titulo VARCHAR(90) NULL,
    Nota VARCHAR(90) NULL,
    PRIMARY KEY (ID),
    KEY idx_fotos_proveedor_cuit (CUIT),
    CONSTRAINT fk_fotos_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Salon (
    IDSalon INT NOT NULL AUTO_INCREMENT,
    Nombre VARCHAR(90) NOT NULL,
    Direccion VARCHAR(120) NOT NULL,
    Capacidad INT NOT NULL,
    Descripcion VARCHAR(300) NULL,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (IDSalon)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS CatalogoEvento (
    IDCatalogo INT NOT NULL AUTO_INCREMENT,
    Nombre VARCHAR(120) NOT NULL,
    Tipo VARCHAR(45) NOT NULL,
    Tematica VARCHAR(180) NOT NULL,
    CantInvitados INT NOT NULL,
    PrecioEstimado DECIMAL(14,2) NOT NULL,
    Descripcion VARCHAR(600) NULL,
    Imagen VARCHAR(255) NULL,
    Orden INT NOT NULL DEFAULT 0,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (IDCatalogo),
    KEY idx_catalogo_tipo (Tipo),
    CONSTRAINT fk_catalogo_tipo
        FOREIGN KEY (Tipo) REFERENCES TipoEvento(Codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS CatalogoEventoProveedor (
    IDCatalogo INT NOT NULL,
    CUIT BIGINT NOT NULL,
    PRIMARY KEY (IDCatalogo, CUIT),
    CONSTRAINT fk_catalogo_proveedor_catalogo
        FOREIGN KEY (IDCatalogo) REFERENCES CatalogoEvento(IDCatalogo) ON DELETE CASCADE,
    CONSTRAINT fk_catalogo_proveedor_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Evento (
    IDEvento INT NOT NULL AUTO_INCREMENT,
    Direccion VARCHAR(120) NOT NULL,
    FechaRevision DATE NULL,
    FechaEvento DATE NOT NULL,
    FechaVisita DATE NULL,
    CantInvitados INT NULL,
    Tipo VARCHAR(45) NOT NULL,
    Tema VARCHAR(180) NULL,
    Descripcion VARCHAR(600) NOT NULL,
    DNIoCUIT BIGINT NOT NULL,
    UsaSalonArkenas TINYINT(1) NOT NULL DEFAULT 0,
    IDSalon INT NULL,
    FotografiaSolicitada TINYINT(1) NOT NULL DEFAULT 0,
    IDCatalogoBase INT NULL,
    Estado ENUM('SOLICITADO','CONFIRMADO','REALIZADO','CANCELADO') NOT NULL DEFAULT 'SOLICITADO',
    FechaCreacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDEvento, DNIoCUIT),
    KEY idx_evento_fecha (FechaEvento, Estado),
    KEY idx_evento_usuario (DNIoCUIT),
    CONSTRAINT fk_evento_usuario
        FOREIGN KEY (DNIoCUIT) REFERENCES Usuario(DNIoCUIT),
    CONSTRAINT fk_evento_tipo
        FOREIGN KEY (Tipo) REFERENCES TipoEvento(Codigo),
    CONSTRAINT fk_evento_salon
        FOREIGN KEY (IDSalon) REFERENCES Salon(IDSalon),
    CONSTRAINT fk_evento_catalogo
        FOREIGN KEY (IDCatalogoBase) REFERENCES CatalogoEvento(IDCatalogo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Evento_Proveedor (
    FechaRealizacion DATE NOT NULL,
    Observaciones VARCHAR(255) NOT NULL,
    IDEvento INT NOT NULL,
    DNIoCUIT BIGINT NOT NULL,
    CUIT BIGINT NOT NULL,
    PRIMARY KEY (IDEvento, DNIoCUIT, CUIT),
    CONSTRAINT fk_evento_proveedor_evento
        FOREIGN KEY (IDEvento, DNIoCUIT) REFERENCES Evento(IDEvento, DNIoCUIT) ON DELETE CASCADE,
    CONSTRAINT fk_evento_proveedor_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS EventoProveedorDetalle (
    IDEvento INT NOT NULL,
    DNIoCUIT BIGINT NOT NULL,
    CUIT BIGINT NOT NULL,
    Detalle TEXT NOT NULL,
    PRIMARY KEY (IDEvento, DNIoCUIT, CUIT),
    CONSTRAINT fk_evento_proveedor_detalle_evento
        FOREIGN KEY (IDEvento, DNIoCUIT) REFERENCES Evento(IDEvento, DNIoCUIT) ON DELETE CASCADE,
    CONSTRAINT fk_evento_proveedor_detalle_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS FotosEvento (
    IDFoto INT NOT NULL AUTO_INCREMENT,
    Foto VARCHAR(255) NOT NULL,
    IDEvento INT NOT NULL,
    Usuario BIGINT NOT NULL,
    PRIMARY KEY (IDFoto),
    KEY idx_fotos_evento (IDEvento, Usuario),
    CONSTRAINT fk_fotos_evento_evento
        FOREIGN KEY (IDEvento, Usuario) REFERENCES Evento(IDEvento, DNIoCUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Comentarios (
    IDComentario INT NOT NULL AUTO_INCREMENT,
    Descripcion VARCHAR(500) NOT NULL,
    Puntuacion DECIMAL(2,1) NOT NULL,
    Usuario BIGINT NOT NULL,
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDComentario, Usuario),
    CONSTRAINT fk_comentarios_usuario
        FOREIGN KEY (Usuario) REFERENCES Usuario(DNIoCUIT) ON DELETE CASCADE,
    CONSTRAINT chk_comentario_puntuacion CHECK (Puntuacion BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ComentarioProveedor (
    IDComentario INT NOT NULL,
    Usuario BIGINT NOT NULL,
    CUIT BIGINT NOT NULL,
    Puntuacion DECIMAL(2,1) NOT NULL,
    PRIMARY KEY (IDComentario, Usuario, CUIT),
    CONSTRAINT fk_comentario_proveedor_comentario
        FOREIGN KEY (IDComentario, Usuario) REFERENCES Comentarios(IDComentario, Usuario) ON DELETE CASCADE,
    CONSTRAINT fk_comentario_proveedor_proveedor
        FOREIGN KEY (CUIT) REFERENCES Proveedor(CUIT) ON DELETE CASCADE,
    CONSTRAINT chk_comentario_proveedor_puntuacion CHECK (Puntuacion BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Sugerencias (
    IDSugerencia INT NOT NULL AUTO_INCREMENT,
    Usuario BIGINT NOT NULL,
    Descripcion VARCHAR(1000) NOT NULL,
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDSugerencia),
    CONSTRAINT fk_sugerencia_usuario
        FOREIGN KEY (Usuario) REFERENCES Usuario(DNIoCUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS SugerenciaFoto (
    ID INT NOT NULL AUTO_INCREMENT,
    IDSugerencia INT NOT NULL,
    Foto VARCHAR(255) NOT NULL,
    PRIMARY KEY (ID),
    CONSTRAINT fk_sugerencia_foto
        FOREIGN KEY (IDSugerencia) REFERENCES Sugerencias(IDSugerencia) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ChatSoporte (
    IDChat INT NOT NULL AUTO_INCREMENT,
    Usuario BIGINT NOT NULL,
    Estado ENUM('ACTIVO','CERRADO') NOT NULL DEFAULT 'ACTIVO',
    FechaInicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UltimaActividad DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FechaCierre DATETIME NULL,
    PRIMARY KEY (IDChat),
    KEY idx_chat_usuario_estado (Usuario, Estado),
    CONSTRAINT fk_chat_usuario
        FOREIGN KEY (Usuario) REFERENCES Usuario(DNIoCUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS MensajeSoporte (
    IDMensaje INT NOT NULL AUTO_INCREMENT,
    IDChat INT NOT NULL,
    RemitenteTipo ENUM('CLIENTE','SOPORTE') NOT NULL,
    Texto VARCHAR(2000) NOT NULL,
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDMensaje),
    KEY idx_mensaje_chat_fecha (IDChat, Fecha),
    CONSTRAINT fk_mensaje_chat
        FOREIGN KEY (IDChat) REFERENCES ChatSoporte(IDChat) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Soporte (
    IDSoporte INT NOT NULL AUTO_INCREMENT,
    DNI BIGINT NULL,
    Correo VARCHAR(120) NOT NULL,
    Contrasena VARCHAR(255) NOT NULL,
    Nombre VARCHAR(90) NOT NULL,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (IDSoporte),
    UNIQUE KEY uq_soporte_correo (Correo),
    UNIQUE KEY uq_soporte_dni (DNI)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS PagoSena (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Reportes (
    IDReporte INT NOT NULL AUTO_INCREMENT,
    Descripcion VARCHAR(500) NOT NULL,
    FotoPrueba VARCHAR(255) NOT NULL,
    Usuario BIGINT NOT NULL,
    Proveedor BIGINT NOT NULL,
    IDEvento INT NOT NULL,
    Estado ENUM('PENDIENTE','VALIDO','NO_VALIDO') NOT NULL DEFAULT 'PENDIENTE',
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDReporte),
    KEY idx_reporte_estado (Estado, Fecha),
    CONSTRAINT fk_reporte_usuario
        FOREIGN KEY (Usuario) REFERENCES Usuario(DNIoCUIT) ON DELETE CASCADE,
    CONSTRAINT fk_reporte_proveedor
        FOREIGN KEY (Proveedor) REFERENCES Proveedor(CUIT) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Administrador (
    IDAdministrador INT NOT NULL AUTO_INCREMENT,
    DNI BIGINT NULL,
    Correo VARCHAR(120) NOT NULL,
    Contrasena VARCHAR(255) NOT NULL,
    Nombre VARCHAR(90) NOT NULL,
    Activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (IDAdministrador),
    UNIQUE KEY uq_admin_correo (Correo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS EvaluacionReporte (
    IDEvaluacion INT NOT NULL AUTO_INCREMENT,
    IDReporte INT NOT NULL,
    IDAdministrador INT NOT NULL,
    Valido TINYINT(1) NOT NULL,
    Justificacion VARCHAR(1000) NOT NULL,
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    EmailEnviado TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (IDEvaluacion),
    UNIQUE KEY uq_evaluacion_reporte (IDReporte),
    CONSTRAINT fk_evaluacion_reporte
        FOREIGN KEY (IDReporte) REFERENCES Reportes(IDReporte) ON DELETE CASCADE,
    CONSTRAINT fk_evaluacion_admin
        FOREIGN KEY (IDAdministrador) REFERENCES Administrador(IDAdministrador)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS AuditoriaEliminacion (
    IDAuditoria INT NOT NULL AUTO_INCREMENT,
    TipoCuenta ENUM('CLIENTE','PROVEEDOR') NOT NULL,
    Identificacion BIGINT NOT NULL,
    IDAdministrador INT NULL,
    Motivo VARCHAR(1000) NOT NULL,
    Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (IDAuditoria),
    KEY idx_auditoria_fecha (Fecha),
    CONSTRAINT fk_auditoria_admin
        FOREIGN KEY (IDAdministrador) REFERENCES Administrador(IDAdministrador)
) ENGINE=InnoDB;

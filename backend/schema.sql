-- ============================================================
-- COOPERATIVA MINERA AURÍFERA NEVADO CHACHACOMANI R.L.
-- Esquema completo: autenticación, roles, votación, multas, caja
-- chica y configuración global del DRM.
-- ------------------------------------------------------------
-- Instrucciones GoDaddy (cPanel):
--   1. Elija la base de datos en phpMyAdmin (Menú > MySQL® Databases)
--   2. Abra la pestaña "Importar" y seleccione este archivo
--   3. Ejecute la importación. El conjunto de caracteres es utf8mb4.
--   4. Cree el primer administrador con:
--        INSERT INTO `usuarios` (`nombre`, `correo`, `contrasena_hash`, `rol`)
--        VALUES ('Administrador', 'admin@chachacomani.com',
--                '<hash password_hash()>', 'admin');
--      (generate el hash desde backend/migrar.php con ?crear_admin=1)
--
-- Si la base YA existe (instalación previa con solo `votos_articulos`),
-- EJECUTE `php backend/migrar.php`, que aplica los cambios de forma
-- idempotente sin borrar los votos ya registrados.
--
-- Requisitos: MySQL 5.6+ / MariaDB 10.1+ (suficiente para todo cPanel)
-- ============================================================

-- ------------------------------------------------------------
-- 1. USUARIOS Y CONTROL DE ACCESO (RBAC)
-- ------------------------------------------------------------
-- Roles: lectura | tesorero | caja_chica | osi | admin
-- El mapa rol -> permisos vive en backend/api/roles.php
-- `activo` permite bajas lógicas: se conserva el historial financiero y de votos.
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(150) NOT NULL,
  `correo` VARCHAR(190) NOT NULL,
  `contrasena_hash` VARCHAR(255) NOT NULL,
  `rol` ENUM('lectura', 'tesorero', 'caja_chica', 'osi', 'admin') NOT NULL DEFAULT 'lectura',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuarios_correo` (`correo`),
  KEY `idx_usuarios_rol` (`rol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Socios y personal con acceso a la plataforma';

-- Sesiones (tokens opacos de 64 hex, enviados como Authorization: Bearer)
CREATE TABLE IF NOT EXISTS `sesiones` (
  `token` CHAR(64) NOT NULL,
  `usuario_id` INT NOT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expira_en` TIMESTAMP NOT NULL,
  `revocado` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`token`),
  KEY `idx_sesiones_usuario` (`usuario_id`),
  CONSTRAINT `fk_sesiones_usuario` FOREIGN KEY (`usuario_id`)
    REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Sesiones activas por token';

-- ------------------------------------------------------------
-- 2. VOTACIÓN DE ARTÍCULOS (Reglamento Interno y Estatuto Orgánico)
-- ------------------------------------------------------------
-- `documento` separa los dos corpora normativos: los artículos se
-- numeran 1..N en ambos, por lo que sin esta columna un voto del
-- Art. 12 del Reglamento colisionaría con el Art. 12 del Estatuto.
--
-- `voter_token` es la IDENTIDAD del votante:
--    · 'u:<usuario_id>'  -> socio registrado (voto único por usuario)
--    · <uuid navegador>  -> visitante anónimo (voto único por navegador)
CREATE TABLE IF NOT EXISTS `votos_articulos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `documento` VARCHAR(24) NOT NULL DEFAULT 'reglamento',
  `articulo_id` INT NOT NULL,
  `capitulo_id` INT NOT NULL,
  `tipo_voto` ENUM('positivo', 'negativo') NOT NULL,
  `voter_token` VARCHAR(64) NOT NULL,
  `usuario_id` INT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  -- Un votante NO puede evaluar dos veces el mismo artículo del mismo documento
  UNIQUE KEY `uq_documento_articulo_votante` (`documento`, `articulo_id`, `voter_token`),
  -- Índices de apoyo para los agregados del Dashboard
  KEY `idx_votos_capitulo` (`documento`, `capitulo_id`),
  KEY `idx_votos_usuario` (`usuario_id`),
  KEY `idx_votos_tipo` (`tipo_voto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Evaluación Me parece bien / No me parece bien por artículo y documento';

-- ------------------------------------------------------------
-- 3. MULTAS (Anexo I: Cuadro N.º 1 y Cuadro N.º 2)
-- ------------------------------------------------------------
-- El monto y la categoría se copian aquí como "fotografía" del momento
-- en que se imputa la sanción, para que una actualización posterior de
-- la escala oficial no altere el historial ya notificado.
CREATE TABLE IF NOT EXISTS `multas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `socio_id` INT NOT NULL,
  `infraccion` VARCHAR(255) NOT NULL,
  `articulo_referencia` VARCHAR(60) NOT NULL,
  `categoria` ENUM('Leve', 'Grave', 'Muy grave', 'Falta gravísima') NOT NULL DEFAULT 'Leve',
  `monto` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `fecha_infraccion` DATE NOT NULL,
  `estado` ENUM('pendiente', 'pagada', 'anulada') NOT NULL DEFAULT 'pendiente',
  `medida_complementaria` VARCHAR(255) NULL,
  `observaciones` TEXT NULL,
  `registrado_por` INT NOT NULL,
  -- Vínculo con el cobro GRUPAL de Caja Chica (carrito de multas/aportes): un
  -- mismo movimiento puede saldar varias multas, de modo que el enlace no cabe
  -- en `caja_chica_movimientos`.`multa_id` (que es UNIQUE). NULL = la multa no
  -- se ha cobrado dentro de un carrito (individual, pendiente o anulada).
  `caja_chica_movimiento_id` INT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_multas_socio` (`socio_id`, `fecha_infraccion`),
  KEY `idx_multas_estado` (`estado`),
  KEY `idx_multas_registrador` (`registrado_por`),
  KEY `idx_multas_cobro_caja` (`caja_chica_movimiento_id`),
  CONSTRAINT `fk_multas_socio` FOREIGN KEY (`socio_id`)
    REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_multas_registrador` FOREIGN KEY (`registrado_por`)
    REFERENCES `usuarios` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Sanciones pecuniarias imputadas a los socios (Anexo I)';

-- ------------------------------------------------------------
-- 3.b DEUDAS DE MULTAS Y APORTES (ciclo de pago con comprobante)
-- ------------------------------------------------------------
-- Registro independiente del historial de `multas`: una deuda nace al emitir
-- una sanción del Anexo I o un aporte del Anexo II y recorre los estados
-- pendiente -> en_revision -> cancelado. El socio reporta el pago con su
-- comprobante y Tesorería / Caja Chica / Admin lo aprueba.
CREATE TABLE IF NOT EXISTS `deudas_multas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `socio_id` INT NOT NULL,
  `concepto` VARCHAR(255) NOT NULL,
  `monto` DECIMAL(10, 2) NOT NULL,
  `monto_pagado` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `saldo_pendiente` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `tipo` ENUM('multa_anexo_1', 'aporte_anexo_2') NOT NULL DEFAULT 'multa_anexo_1',
  `estado` ENUM('pendiente', 'en_revision', 'cancelado') NOT NULL DEFAULT 'pendiente',
  `metodo_pago` ENUM('efectivo', 'qr', 'transferencia') NULL,
  `tipo_cuenta` ENUM('ahorro', 'corriente') NULL,
  `nro_comprobante` VARCHAR(100) NULL,
  `comprobante_url` VARCHAR(255) NULL,
  `registrado_por` INT NULL,
  `fecha_emision` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fecha_pago` DATETIME NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_deudas_socio` (`socio_id`, `estado`),
  KEY `idx_deudas_estado` (`estado`),
  KEY `idx_deudas_tipo` (`tipo`),
  KEY `idx_deudas_registrador` (`registrado_por`),
  CONSTRAINT `fk_deudas_socio` FOREIGN KEY (`socio_id`)
    REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_deudas_registrador` FOREIGN KEY (`registrado_por`)
    REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Deudas de multas (Anexo I) y aportes (Anexo II) con su ciclo de pago';

-- ------------------------------------------------------------
-- 3.c ABONOS Y PAGOS PARCIALES A DEUDAS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `abonos_deudas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `deuda_id` INT NOT NULL,
  `monto` DECIMAL(10, 2) NOT NULL,
  `metodo_pago` ENUM('efectivo', 'qr', 'transferencia') NOT NULL DEFAULT 'efectivo',
  `tipo_cuenta` ENUM('ahorro', 'corriente') NULL,
  `nro_comprobante` VARCHAR(100) NULL,
  `comprobante_url` VARCHAR(255) NULL,
  `observaciones` TEXT NULL,
  `registrado_por` INT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_abonos_deuda` (`deuda_id`),
  KEY `idx_abonos_registrador` (`registrado_por`),
  CONSTRAINT `fk_abonos_deuda` FOREIGN KEY (`deuda_id`)
    REFERENCES `deudas_multas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_abonos_registrador` FOREIGN KEY (`registrado_por`)
    REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Historial de abonos y pagos parciales a deudas';

-- ------------------------------------------------------------
-- 4. CAJA CHICA (ingresos y egresos menores)
-- ------------------------------------------------------------
-- `multa_id` enlaza el movimiento con la sanción del Anexo I que lo originó.
-- Es UNIQUE (y admite NULL) para que el cobro de una multa jamás genere dos
-- ingresos en caja chica, aunque el Tesorero vuelva a marcar la multa como
-- pagada o la reabra. NULL = movimiento registrado a mano por el rol Caja Chica.
CREATE TABLE IF NOT EXISTS `caja_chica_movimientos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tipo` ENUM('ingreso', 'egreso') NOT NULL,
  `concepto` VARCHAR(255) NOT NULL,
  `categoria` VARCHAR(80) NOT NULL DEFAULT 'Otros',
  `monto` DECIMAL(10, 2) NOT NULL,
  `fecha` DATE NOT NULL,
  `observaciones` TEXT NULL,
  `registrado_por` INT NOT NULL,
  `multa_id` INT NULL,
  -- Desglose JSON de un cobro grupal (carrito de multas/aportes): permite
  -- auditar qué sanciones y aportes componen el importe total del movimiento.
  -- NULL en los movimientos manuales y en los cobros de una sola multa.
  `detalle` TEXT NULL,
  -- Vínculo con la deuda aprobada desde la bandeja de «Pagos reportados».
  -- UNIQUE para que aprobar dos veces la misma deuda no duplique el ingreso.
  `deuda_id` INT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_caja_multa` (`multa_id`),
  UNIQUE KEY `uq_caja_deuda` (`deuda_id`),
  KEY `idx_caja_tipo_fecha` (`tipo`, `fecha`),
  KEY `idx_caja_registrador` (`registrado_por`),
  CONSTRAINT `fk_caja_registrador` FOREIGN KEY (`registrado_por`)
    REFERENCES `usuarios` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_caja_multa` FOREIGN KEY (`multa_id`)
    REFERENCES `multas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_caja_deuda` FOREIGN KEY (`deuda_id`)
    REFERENCES `deudas_multas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Movimientos de ingresos y egresos menores de caja chica';

-- ------------------------------------------------------------
-- 4.b NOTIFICACIONES (campana de avisos por usuario o rol)
-- ------------------------------------------------------------
-- Se inserta una fila por cada usuario destinatario, de modo que el estado
-- «leído» es personal. `rol_destino` conserva el rol que originó el aviso para
-- poder filtrar y auditar.
CREATE TABLE IF NOT EXISTS `notificaciones` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `usuario_id` INT NULL,
  `rol_destino` ENUM('socio', 'tesorero', 'caja_chica', 'admin') NULL,
  `titulo` VARCHAR(150) NOT NULL,
  `mensaje` TEXT NOT NULL,
  `leido` TINYINT(1) NOT NULL DEFAULT 0,
  `creado_en` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notificaciones_usuario` (`usuario_id`, `leido`),
  KEY `idx_notificaciones_rol` (`rol_destino`, `leido`),
  CONSTRAINT `fk_notificaciones_usuario` FOREIGN KEY (`usuario_id`)
    REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Avisos del ciclo de deudas y pagos para la campana del Header';

-- ------------------------------------------------------------
-- 5. CONFIGURACIÓN GLOBAL (estado del DRM)
-- ------------------------------------------------------------
-- El estado leído por TODAS las páginas; solo el rol `admin` puede
-- escribirlo (backend/api/drm.php).
CREATE TABLE IF NOT EXISTS `configuraciones` (
  `clave` VARCHAR(60) NOT NULL,
  `valor` VARCHAR(255) NOT NULL,
  `actualizado_por` INT NULL,
  `actualizado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Flags de configuración leídos por toda la plataforma';

-- DRM protegido por defecto (ARRANCA ACTIVO en todo el sitio).
INSERT INTO `configuraciones` (`clave`, `valor`)
VALUES ('drm_activo', '1')
ON DUPLICATE KEY UPDATE `clave` = `clave`;

-- Catálogo de aportes del Anexo II. El rol `admin` lo administra desde el
-- panel «Tipos de Aportes»; los carritos de Caja Chica y Tesorería lo leen de
-- aquí. `activo = 0` equivale a una baja lógica.
CREATE TABLE IF NOT EXISTS `tipos_aportes` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `concepto` VARCHAR(255) NOT NULL,
  `descripcion` TEXT NULL,
  `frecuencia` VARCHAR(50) NOT NULL DEFAULT 'MENSUAL',
  `monto` DECIMAL(10,2) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `creado_en` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tipos_aportes_concepto` (`concepto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Catálogo editable de aportes del Anexo II';

-- Semilla del Anexo II (idempotente gracias al UNIQUE sobre `concepto`).
INSERT IGNORE INTO `tipos_aportes` (`concepto`, `descripcion`, `frecuencia`, `monto`, `activo`) VALUES
  ('Aporte Ordinario al Fondo de Accidentes', 'Aporte mensual destinado al Fondo de Accidentes del socio.', 'MENSUAL', 50.00, 1),
  ('Aporte Ordinario', 'Aporte mensual ordinario del socio.', 'MENSUAL', 10.00, 1),
  ('Aporte Extraordinario', 'Aporte extraordinario aprobado por la Asamblea.', 'EXTRAORDINARIO', 100.00, 1),
  ('Fondo de Mantenimiento', 'Aporte mensual para el fondo de mantenimiento institucional.', 'MENSUAL', 100.00, 1);

-- ------------------------------------------------------------
-- 5. REGLAMENTO INTERNO EDITABLE
-- ------------------------------------------------------------
-- Cada fila es un artículo del Reglamento Interno. El rol `admin` puede
-- crear, editar y eliminar artículos desde el lector; la semilla inicial se
-- carga en `migrar.php` desde `backend/data/reglamento_seed.json`.
CREATE TABLE IF NOT EXISTS `reglamento_articulos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `capitulo_numero` VARCHAR(20) NOT NULL,
  `capitulo_titulo` VARCHAR(255) NOT NULL,
  `articulo_numero` VARCHAR(20) NOT NULL,
  `titulo` VARCHAR(255) NOT NULL,
  `contenido` TEXT NOT NULL,
  `orden` INT NOT NULL DEFAULT 0,
  `actualizado_en` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_reglamento_orden` (`orden`),
  KEY `idx_reglamento_capitulo` (`capitulo_numero`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Artículos editables del Reglamento Interno';

-- ------------------------------------------------------------
-- 6. AUDITORÍA DEL SISTEMA (APPEND-ONLY)
-- ------------------------------------------------------------
-- Registro inmutable de eventos de seguridad y de aplicación. Solo admite
-- INSERT (backend/api/audit_lib.php) y SELECT (backend/api/auditoria.php).
-- NO se crean endpoints, funciones ni botones de UPDATE/DELETE: incluso el
-- rol OSI puede únicamente consultar y exportar.
--
-- `integrity_hash` encadena el SHA-256 del registro anterior para evidenciar
-- cualquier manipulación posterior. El timestamp se guarda en ISO 8601 con la
-- zona horaria de Bolivia (-04:00).
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` ENUM('security', 'application') NOT NULL,
  `ocurrido_en` DATETIME NOT NULL,
  `timestamp_iso` VARCHAR(40) NOT NULL,
  `actor_id` INT NULL,
  `actor_name` VARCHAR(150) NOT NULL DEFAULT '',
  `actor_role` VARCHAR(30) NOT NULL DEFAULT '',
  `actor_type` ENUM('user', 'system') NOT NULL DEFAULT 'user',
  `actor_ip` VARCHAR(45) NOT NULL DEFAULT '',
  `action` VARCHAR(64) NOT NULL,
  `status` ENUM('success', 'failure', 'denied') NOT NULL DEFAULT 'success',
  `resource` VARCHAR(255) NOT NULL DEFAULT '',
  `changes_json` LONGTEXT NULL,
  `integrity_hash` CHAR(64) NOT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_fecha` (`ocurrido_en`),
  KEY `idx_audit_categoria` (`category`, `ocurrido_en`),
  KEY `idx_audit_estado` (`status`),
  KEY `idx_audit_accion` (`action`),
  KEY `idx_audit_actor` (`actor_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Registro de auditoría inmutable (append-only)';

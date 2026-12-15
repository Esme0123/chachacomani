<?php
/**
 * ============================================================================
 *  MIGRACIÓN DE LA BASE DE DATOS — Cooperativa Minera Nevado Chachacomani R.L.
 * ============================================================================
 *  Aplica de forma IDEMPOTENTE los cambios de `schema.sql` sobre una base ya
 *  existente (por ejemplo, una instalación previa que solo tenga
 *  `votos_articulos`). No borra datos: únicamente agrega tablas, columnas,
 *  índices y corrige la clave única de votación.
 *
 *  ▶ Desde la terminal (recomendado en cPanel):
 *        cd /home/USUARIO/public_html/backend
 *        php migrar.php
 *
 *  ▶ Desde el navegador (si no tiene acceso SSH):
 *        https://dominio.com/backend/migrar.php
 *
 *  ▶ Crear el primer administrador (imprescindible: sólo un `admin` puede
 *    activar/desactivar el DRM y gestionar usuarios):
 *        php migrar.php --crear-admin
 *        php migrar.php --crear-admin --admin-correo=correo@dominio.com
 *        php migrar.php --crear-admin --admin-nombre="Juan Pérez" --admin-correo=... --admin-clave=...
 *
 *  ▶ Variables de entorno equivalentes (cPanel → "Application Environment
 *    Variables" o php.ini):
 *        CHACHO_ADMIN_CORREO=admin@chachacomani.com
 *        CHACHO_ADMIN_CLAVE=ClaveSegura2026
 *        CHACHO_ADMIN_NOMBRE=Administrador
 *        DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS
 * ============================================================================
 */
declare(strict_types=1);

require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/api/helpers.php';
require_once __DIR__ . '/api/roles.php';
require_once __DIR__ . '/api/auth_lib.php';

/* -------------------------------------------------------------------------- */
/* Utilidades de introspección                                                 */
/* -------------------------------------------------------------------------- */

/** ¿Existe la tabla en la base actual? */
function tablaExiste(PDO $pdo, string $tabla): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tabla'
    );
    $stmt->execute([':tabla' => $tabla]);
    return ((int) $stmt->fetchColumn()) > 0;
}

/** ¿Existe la columna en la tabla indicada? */
function columnaExiste(PDO $pdo, string $tabla, string $columna): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tabla AND COLUMN_NAME = :columna'
    );
    $stmt->execute([':tabla' => $tabla, ':columna' => $columna]);
    return ((int) $stmt->fetchColumn()) > 0;
}

/** Devuelve la definición de una columna (COLUMN_TYPE) o null si no existe. */
function tipoColumna(PDO $pdo, string $tabla, string $columna): ?string
{
    $stmt = $pdo->prepare(
        'SELECT COLUMN_TYPE FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tabla AND COLUMN_NAME = :columna'
    );
    $stmt->execute([':tabla' => $tabla, ':columna' => $columna]);
    $tipo = $stmt->fetchColumn();
    return $tipo === false ? null : (string) $tipo;
}

/** ¿Existe el índice con ese nombre en la tabla indicada? */
function indiceExiste(PDO $pdo, string $tabla, string $indice): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tabla AND INDEX_NAME = :indice'
    );
    $stmt->execute([':tabla' => $tabla, ':indice' => $indice]);
    return ((int) $stmt->fetchColumn()) > 0;
}

/** Devuelve el nombre de una clave ÚNICA (distinta de PRIMARY) de la tabla. */
function clavesUnicas(PDO $pdo, string $tabla): array
{
    $stmt = $pdo->prepare(
        'SELECT INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tabla AND NON_UNIQUE = 0
         ORDER BY INDEX_NAME, SEQ_IN_INDEX'
    );
    $stmt->execute([':tabla' => $tabla]);

    $porIndice = [];
    foreach ($stmt->fetchAll() as $fila) {
        $porIndice[$fila['INDEX_NAME']][] = $fila['COLUMN_NAME'];
    }
    unset($porIndice['PRIMARY']);

    return $porIndice;
}

/**
 * Extrae de `schema.sql` el CREATE TABLE de una tabla concreta y lo ejecuta.
 * (MySQL no admite "CREATE TABLE IF NOT EXISTS ... ALTER", de ahí el parseo.)
 */
function crearTablaDesdeSchema(PDO $pdo, string $tabla): void
{
    $sql = file_get_contents(__DIR__ . '/schema.sql');
    if ($sql === false) {
        throw new RuntimeException('No se pudo leer schema.sql');
    }
    // Se eliminan los comentarios de línea antes de trocear por ';'
    $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;

    foreach (explode(';', $sql) as $sentencia) {
        $sentencia = trim($sentencia);
        if ($sentencia === '' || stripos($sentencia, 'CREATE TABLE') !== 0) {
            continue;
        }
        if (stripos($sentencia, '`' . $tabla . '`') === false) {
            continue;
        }
        $pdo->exec($sentencia);
        return;
    }

    throw new RuntimeException('schema.sql no contiene el CREATE TABLE de ' . $tabla);
}

/** Extrae el valor de una opción con formato `--clave=valor`. */
function valorOpcion(array $argumentos, string $clave): ?string
{
    $prefijo = '--' . $clave . '=';
    foreach ($argumentos as $argumento) {
        $argumento = (string) $argumento;
        if (strpos($argumento, $prefijo) === 0) {
            return substr($argumento, strlen($prefijo));
        }
    }
    return null;
}

/* -------------------------------------------------------------------------- */
/* Migración                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * @param string[] $argumentos Argumentos de CLI (--crear-admin, --admin-correo=…)
 * @return array<int, array{nivel: string, mensaje: string}>
 */
function ejecutarMigracion(array $argumentos): array
{
    $registro = [];
    $log = static function (string $mensaje, string $nivel = 'info') use (&$registro): void {
        $registro[] = ['nivel' => $nivel, 'mensaje' => $mensaje];
    };

    $pdo = db();
    $log('Base de datos «' . credencial('DB_NAME') . '» accesible.', 'ok');

    $dll = static function (PDO $pdo, string $sql, string $descripcion, callable $log): void {
        try {
            $pdo->exec($sql);
            $log($descripcion, 'ok');
        } catch (PDOException $e) {
            $log('No se pudo ' . lcfirst($descripcion) . ': ' . $e->getMessage(), 'error');
        }
    };

    // 1. Tablas -------------------------------------------------------
    $tablas = [
        'usuarios',
        'sesiones',
        'votos_articulos',
        'multas',
        'deudas_multas',
        'caja_chica_movimientos',
        'abonos_deudas',
        'notificaciones',
        'configuraciones',
        'tipos_aportes',
        'reglamento_articulos',
        'audit_logs',
    ];
    foreach ($tablas as $tabla) {
        if (tablaExiste($pdo, $tabla)) {
            $log('Tabla `' . $tabla . '` ya existe (se conserva).');
            continue;
        }
        crearTablaDesdeSchema($pdo, $tabla);
        $log('Tabla `' . $tabla . '` creada.', 'ok');
    }

    // 1.b Semilla del catálogo de aportes (Anexo II). INSERT IGNORE + UNIQUE
    //     sobre `concepto` la hace idempotente sin pisar ediciones del admin.
    try {
        $semilla = $pdo->prepare(
            'INSERT IGNORE INTO `tipos_aportes` (`concepto`, `descripcion`, `frecuencia`, `monto`, `activo`)
             VALUES (:concepto, :descripcion, :frecuencia, :monto, 1)'
        );
        $aportesSemilla = [
            ['Aporte Ordinario al Fondo de Accidentes', 'Aporte mensual destinado al Fondo de Accidentes del socio.', 'MENSUAL', 50.00],
            ['Aporte Ordinario', 'Aporte mensual ordinario del socio.', 'MENSUAL', 10.00],
            ['Aporte Extraordinario', 'Aporte extraordinario aprobado por la Asamblea.', 'EXTRAORDINARIO', 100.00],
            ['Fondo de Mantenimiento', 'Aporte mensual para el fondo de mantenimiento institucional.', 'MENSUAL', 100.00],
        ];
        $insertados = 0;
        foreach ($aportesSemilla as list($concepto, $descripcion, $frecuencia, $monto)) {
            $semilla->execute([
                ':concepto' => $concepto,
                ':descripcion' => $descripcion,
                ':frecuencia' => $frecuencia,
                ':monto' => $monto,
            ]);
            $insertados += $semilla->rowCount();
        }
        $log(
            $insertados > 0
                ? 'Catálogo de aportes sembrado: ' . $insertados . ' tipo(s) del Anexo II.'
                : 'El catálogo de aportes ya estaba poblado (se conserva).',
            'ok'
        );
    } catch (Throwable $e) {
        $log('No se pudo sembrar el catálogo de aportes: ' . $e->getMessage(), 'error');
    }

    // 1.c Semilla del Reglamento Interno (sólo si la tabla está vacía).
    //     El JSON se genera desde frontend/src/data/reglamentoData.js y se
    //     conserva como fuente de verdad de la carga inicial.
    try {
        $totalReglamento = (int) $pdo->query('SELECT COUNT(*) FROM `reglamento_articulos`')->fetchColumn();
        $rutaSemillaReglamento = __DIR__ . '/data/reglamento_seed.json';

        if ($totalReglamento > 0) {
            $log('El Reglamento Interno ya tenía ' . $totalReglamento . ' artículo(s) (se conserva).');
        } elseif (!is_file($rutaSemillaReglamento)) {
            $log('No se encontró data/reglamento_seed.json; el Reglamento queda vacío.', 'error');
        } else {
            $jsonReglamento = json_decode((string) file_get_contents($rutaSemillaReglamento), true);
            if (!is_array($jsonReglamento)) {
                throw new RuntimeException('El archivo de semilla del Reglamento no es un JSON válido.');
            }

            $insertarReglamento = $pdo->prepare(
                'INSERT INTO `reglamento_articulos`
                    (`capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`)
                 VALUES
                    (:capitulo_numero, :capitulo_titulo, :articulo_numero, :titulo, :contenido, :orden)'
            );

            $pdo->beginTransaction();
            $insertadosReglamento = 0;
            foreach ($jsonReglamento as $fila) {
                $insertarReglamento->execute([
                    ':capitulo_numero' => (string) ($fila['capitulo_numero'] ?? ''),
                    ':capitulo_titulo' => (string) ($fila['capitulo_titulo'] ?? ''),
                    ':articulo_numero' => (string) ($fila['articulo_numero'] ?? ''),
                    ':titulo' => (string) ($fila['titulo'] ?? ''),
                    ':contenido' => (string) ($fila['contenido'] ?? ''),
                    ':orden' => (int) ($fila['orden'] ?? $insertadosReglamento),
                ]);
                $insertadosReglamento++;
            }
            $pdo->commit();

            $log('Reglamento Interno sembrado: ' . $insertadosReglamento . ' artículo(s).', 'ok');
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $log('No se pudo sembrar el Reglamento Interno: ' . $e->getMessage(), 'error');
    }

    // 2. Usuarios: baja lógica (`activo`) y rol OSI --------------------
    if (columnaExiste($pdo, 'usuarios', 'activo')) {
        $log('Columna `usuarios`.`activo` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `usuarios` ADD COLUMN `activo` TINYINT(1) NOT NULL DEFAULT 1 AFTER `rol`',
            'agregar la columna `activo` a `usuarios`',
            $log
        );
    }

    $tipoRol = tipoColumna($pdo, 'usuarios', 'rol');
    if ($tipoRol !== null && strpos(strtolower($tipoRol), "'osi'") === false) {
        $dll(
            $pdo,
            "ALTER TABLE `usuarios` MODIFY `rol` ENUM('lectura', 'tesorero', 'caja_chica', 'osi', 'admin') NOT NULL DEFAULT 'lectura'",
            'agregar el rol `osi` al ENUM de `usuarios`.`rol`',
            $log
        );
    } else {
        $log('El rol `osi` ya está disponible en `usuarios`.`rol`.');
    }

    // 3. Votos: separar los dos documentos normativos ------------------
    if (columnaExiste($pdo, 'votos_articulos', 'documento')) {
        $log('Columna `votos_articulos`.`documento` ya existe.');
    } else {
        $dll(
            $pdo,
            "ALTER TABLE `votos_articulos` ADD COLUMN `documento` VARCHAR(24) NOT NULL DEFAULT 'reglamento' AFTER `id`",
            'agregar la columna `documento` a `votos_articulos`',
            $log
        );
    }

    if (columnaExiste($pdo, 'votos_articulos', 'usuario_id')) {
        $log('Columna `votos_articulos`.`usuario_id` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `votos_articulos` ADD COLUMN `usuario_id` INT NULL DEFAULT NULL AFTER `voter_token`',
            'agregar la columna `usuario_id` a `votos_articulos`',
            $log
        );
    }

    // 3. Clave única: (articulo_id, voter_token) -> (documento, articulo_id, voter_token)
    $claveNueva = 'uq_documento_articulo_votante';
    if (indiceExiste($pdo, 'votos_articulos', $claveNueva)) {
        $log('Clave única `' . $claveNueva . '` ya existe.');
    } else {
        foreach (clavesUnicas($pdo, 'votos_articulos') as $nombre => $columnas) {
            if ($nombre === $claveNueva) {
                continue;
            }
            $dll(
                $pdo,
                'ALTER TABLE `votos_articulos` DROP INDEX `' . $nombre . '`',
                'retirar la clave única anterior `' . $nombre . '` (' . implode(', ', $columnas) . ')',
                $log
            );
        }
        $dll(
            $pdo,
            'ALTER TABLE `votos_articulos` ADD UNIQUE KEY `uq_documento_articulo_votante` (`documento`, `articulo_id`, `voter_token`)',
            'crear la clave única `' . $claveNueva . '`',
            $log
        );
    }

    // 4. Caja chica: vínculo con la multa del Anexo I que origina el ingreso
    //    (`multa_id` UNIQUE y admite NULL: un cobro nunca duplica el ingreso,
    //    y los movimientos manuales siguen siendo NULL).
    if (columnaExiste($pdo, 'caja_chica_movimientos', 'multa_id')) {
        $log('Columna `caja_chica_movimientos`.`multa_id` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD COLUMN `multa_id` INT NULL DEFAULT NULL AFTER `registrado_por`',
            'agregar la columna `multa_id` a `caja_chica_movimientos`',
            $log
        );
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD UNIQUE KEY `uq_caja_multa` (`multa_id`)',
            'crear la clave única `uq_caja_multa` (un ingreso por multa)',
            $log
        );
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD CONSTRAINT `fk_caja_multa` FOREIGN KEY (`multa_id`) REFERENCES `multas` (`id`) ON DELETE CASCADE',
            'enlazar `caja_chica_movimientos`.`multa_id` con `multas`.`id`',
            $log
        );
    }

    // 4.b Categoría de los cobros de multas: el panel de Caja Chica la llama
    //     «Multas / Sanciones»; se renombran los asientos ya registrados para
    //     que el resumen por categoría no quedara partido en dos nombres.
    $renombradas = $pdo->prepare(
        'UPDATE `caja_chica_movimientos` SET `categoria` = :nuevo WHERE `categoria` = :anterior'
    );
    $renombradas->execute([':nuevo' => 'Multas / Sanciones', ':anterior' => 'Multas cobradas']);
    if ($renombradas->rowCount() > 0) {
        $log(
            'Categorías de multa renombradas a «Multas / Sanciones»: '
            . $renombradas->rowCount() . ' movimiento(s).',
            'ok'
        );
    } else {
        $log('No hay movimientos con la categoría anterior «Multas cobradas».');
    }

    // 4.c Cobro grupal desde el carrito de Caja Chica (multas + aportes en un
    //     único movimiento): desglose del movimiento y vínculo inverso de la
    //     multa hacia el movimiento que la saldó.
    if (columnaExiste($pdo, 'caja_chica_movimientos', 'detalle')) {
        $log('Columna `caja_chica_movimientos`.`detalle` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD COLUMN `detalle` TEXT NULL AFTER `multa_id`',
            'agregar la columna `detalle` a `caja_chica_movimientos`',
            $log
        );
    }

    if (columnaExiste($pdo, 'multas', 'caja_chica_movimiento_id')) {
        $log('Columna `multas`.`caja_chica_movimiento_id` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `multas` ADD COLUMN `caja_chica_movimiento_id` INT NULL DEFAULT NULL AFTER `registrado_por`',
            'agregar la columna `caja_chica_movimiento_id` a `multas`',
            $log
        );
        $dll(
            $pdo,
            'ALTER TABLE `multas` ADD KEY `idx_multas_cobro_caja` (`caja_chica_movimiento_id`)',
            'crear el índice `idx_multas_cobro_caja`',
            $log
        );
    }

    // 4.d Categoría de los aportes del Anexo II: el panel de Caja Chica la llama
    //     «Aportes / Fondos»; se renombran los asientos ya registrados para que
    //     el resumen por categoría no quedara partido en dos nombres.
    $renombradasAportes = $pdo->prepare(
        'UPDATE `caja_chica_movimientos` SET `categoria` = :nuevo WHERE `categoria` = :anterior'
    );
    $renombradasAportes->execute([':nuevo' => 'Aportes / Fondos', ':anterior' => 'Aportes']);
    if ($renombradasAportes->rowCount() > 0) {
        $log(
            'Categorías de aportes renombradas a «Aportes / Fondos»: '
            . $renombradasAportes->rowCount() . ' movimiento(s).',
            'ok'
        );
    } else {
        $log('No hay movimientos con la categoría anterior «Aportes».');
    }

    // 4.e Bandeja de «Pagos reportados»: vínculo del ingreso en Caja Chica con
    //     la deuda aprobada. UNIQUE evita duplicar el asiento si se reintenta
    //     la aprobación.
    if (columnaExiste($pdo, 'caja_chica_movimientos', 'deuda_id')) {
        $log('Columna `caja_chica_movimientos`.`deuda_id` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD COLUMN `deuda_id` INT NULL DEFAULT NULL AFTER `detalle`',
            'agregar la columna `deuda_id` a `caja_chica_movimientos`',
            $log
        );
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD UNIQUE KEY `uq_caja_deuda` (`deuda_id`)',
            'crear la clave única `uq_caja_deuda` (un ingreso por deuda)',
            $log
        );
        $dll(
            $pdo,
            'ALTER TABLE `caja_chica_movimientos` ADD CONSTRAINT `fk_caja_deuda` FOREIGN KEY (`deuda_id`) REFERENCES `deudas_multas` (`id`) ON DELETE CASCADE',
            'enlazar `caja_chica_movimientos`.`deuda_id` con `deudas_multas`.`id`',
            $log
        );
    }

    // 4.f Deudas y aportes: pagos parciales y abonos (`monto_pagado`, `saldo_pendiente`)
    if (columnaExiste($pdo, 'deudas_multas', 'monto_pagado')) {
        $log('Columna `deudas_multas`.`monto_pagado` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `deudas_multas` ADD COLUMN `monto_pagado` DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER `monto`',
            'agregar la columna `monto_pagado` a `deudas_multas`',
            $log
        );
    }

    if (columnaExiste($pdo, 'deudas_multas', 'saldo_pendiente')) {
        $log('Columna `deudas_multas`.`saldo_pendiente` ya existe.');
    } else {
        $dll(
            $pdo,
            'ALTER TABLE `deudas_multas` ADD COLUMN `saldo_pendiente` DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER `monto_pagado`',
            'agregar la columna `saldo_pendiente` a `deudas_multas`',
            $log
        );
    }

    // 4.g Tipo de cuenta bancaria usada en pagos por transferencia.
    if (columnaExiste($pdo, 'deudas_multas', 'tipo_cuenta')) {
        $log('Columna `deudas_multas`.`tipo_cuenta` ya existe.');
    } else {
        $dll(
            $pdo,
            "ALTER TABLE `deudas_multas` ADD COLUMN `tipo_cuenta` ENUM('ahorro', 'corriente') NULL AFTER `metodo_pago`",
            'agregar la columna `tipo_cuenta` a `deudas_multas`',
            $log
        );
    }

    if (columnaExiste($pdo, 'abonos_deudas', 'tipo_cuenta')) {
        $log('Columna `abonos_deudas`.`tipo_cuenta` ya existe.');
    } else {
        $dll(
            $pdo,
            "ALTER TABLE `abonos_deudas` ADD COLUMN `tipo_cuenta` ENUM('ahorro', 'corriente') NULL AFTER `metodo_pago`",
            'agregar la columna `tipo_cuenta` a `abonos_deudas`',
            $log
        );
    }

    // Inicializar saldo_pendiente y monto_pagado en registros previos
    try {
        $pdo->exec(
            "UPDATE `deudas_multas`
                SET `saldo_pendiente` = IF(`estado` = 'cancelado', 0.00, `monto`),
                    `monto_pagado` = IF(`estado` = 'cancelado', `monto`, 0.00)
              WHERE `saldo_pendiente` = 0.00 AND `monto_pagado` = 0.00 AND `monto` > 0"
        );
        $log('Saldos y pagos parciales inicializados en `deudas_multas`.', 'ok');

        // Sincronizar multas antiguas desde `multas` hacia `deudas_multas` para que el historial
        // de pagos antiguos se muestre completo en «Mis Deudas y Aportes»
        if (tablaExiste($pdo, 'multas')) {
            $pdo->exec(
                "INSERT INTO `deudas_multas`
                    (`socio_id`, `concepto`, `monto`, `monto_pagado`, `saldo_pendiente`, `tipo`, `estado`,
                     `registrado_por`, `fecha_emision`, `fecha_pago`)
                 SELECT
                    m.`socio_id`,
                    CONCAT(m.`articulo_referencia`, ': ', m.`infraccion`),
                    m.`monto`,
                    IF(m.`estado` = 'pagada', m.`monto`, 0.00),
                    IF(m.`estado` = 'pagada', 0.00, m.`monto`),
                    'multa_anexo_1',
                    IF(m.`estado` = 'pagada', 'cancelado', 'pendiente'),
                    m.`registrado_por`,
                    CONCAT(m.`fecha_infraccion`, ' 00:00:00'),
                    IF(m.`estado` = 'pagada', m.`creado_en`, NULL)
                 FROM `multas` m
                 WHERE NOT EXISTS (
                    SELECT 1 FROM `deudas_multas` d
                    WHERE d.`socio_id` = m.`socio_id`
                      AND d.`monto` = m.`monto`
                      AND (d.`concepto` = CONCAT(m.`articulo_referencia`, ': ', m.`infraccion`)
                           OR d.`concepto` LIKE CONCAT('%', m.`articulo_referencia`, '%'))
                 )"
            );
            $log('Historial de sanciones sincronizado hacia `deudas_multas`.', 'ok');
        }
    } catch (Throwable $e) {
        $log('No se pudo inicializar saldos o sincronizar multas: ' . $e->getMessage(), 'error');
    }

    // 5. Índices de apoyo ---------------------------------------------
    $indices = [
        ['votos_articulos', 'idx_votos_capitulo', 'ADD KEY `idx_votos_capitulo` (`documento`, `capitulo_id`)'],
        ['votos_articulos', 'idx_votos_usuario', 'ADD KEY `idx_votos_usuario` (`usuario_id`)'],
        ['votos_articulos', 'idx_votos_tipo', 'ADD KEY `idx_votos_tipo` (`tipo_voto`)'],
        ['multas', 'idx_multas_socio', 'ADD KEY `idx_multas_socio` (`socio_id`, `fecha_infraccion`)'],
        ['multas', 'idx_multas_cobro_caja', 'ADD KEY `idx_multas_cobro_caja` (`caja_chica_movimiento_id`)'],
        ['caja_chica_movimientos', 'idx_caja_tipo_fecha', 'ADD KEY `idx_caja_tipo_fecha` (`tipo`, `fecha`)'],
    ];
    foreach ($indices as list($tabla, $nombre, $sql)) {
        if (indiceExiste($pdo, $tabla, $nombre)) {
            continue;
        }
        $dll($pdo, 'ALTER TABLE `' . $tabla . '` ' . $sql, 'crear el índice `' . $nombre . '`', $log);
    }

    // 5.b Inmutabilidad de auditoría (append-only) ---------------------
    //     Triggers defensivos: aunque alguien con acceso SQL intentara un
    //     UPDATE/DELETE, la base lo rechaza. La aplicación ya no expone esas
    //     operaciones; esto es una segunda capa de protección.
    if (tablaExiste($pdo, 'audit_logs')) {
        $triggers = [
            'trg_audit_logs_no_update' => 'BEFORE UPDATE',
            'trg_audit_logs_no_delete' => 'BEFORE DELETE',
        ];
        foreach ($triggers as $nombreTrigger => $momento) {
            try {
                $pdo->exec('DROP TRIGGER IF EXISTS `' . $nombreTrigger . '`');
                $pdo->exec(
                    'CREATE TRIGGER `' . $nombreTrigger . '` ' . $momento . ' ON `audit_logs`
                     FOR EACH ROW SIGNAL SQLSTATE \'45000\'
                     SET MESSAGE_TEXT = \'Los registros de auditoría son inmutables (append-only)\''
                );
                $log('Trigger `' . $nombreTrigger . '` activo (auditoría append-only).', 'ok');
            } catch (Throwable $e) {
                $log(
                    'No se pudo crear el trigger `' . $nombreTrigger . '` (la inmutabilidad sigue garantizada por la aplicación): '
                    . $e->getMessage(),
                    'error'
                );
            }
        }
    }

    // 6. Estado inicial del DRM ---------------------------------------
    $stmt = $pdo->prepare('SELECT `valor` FROM `configuraciones` WHERE `clave` = :clave');
    $stmt->execute([':clave' => 'drm_activo']);
    if ($stmt->fetchColumn() === false) {
        $pdo->prepare('INSERT INTO `configuraciones` (`clave`, `valor`) VALUES (:clave, :valor)')
            ->execute([':clave' => 'drm_activo', ':valor' => '1']);
        $log('Estado inicial del DRM: ACTIVO (protegido por defecto).', 'ok');
    } else {
        $log('El estado del DRM ya está configurado en `configuraciones` (se conserva).');
    }

    // 7. Usuario OSI predeterminado -----------------------------------
    try {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM `usuarios` WHERE `rol` = :rol');
        $stmt->execute([':rol' => ROL_OSI]);
        if ((int) $stmt->fetchColumn() > 0) {
            $log('Ya existe un usuario con rol OSI; no se crea otro.');
        } else {
            $correoOsi = 'osi@chachacomani.com';
            $stmt = $pdo->prepare('SELECT `id` FROM `usuarios` WHERE `correo` = :correo');
            $stmt->execute([':correo' => $correoOsi]);
            if ($stmt->fetchColumn() !== false) {
                $log(
                    'No se pudo crear el usuario OSI: el correo ' . $correoOsi . ' ya está registrado.',
                    'error'
                );
            } else {
                $pdo->prepare(
                    'INSERT INTO `usuarios` (`nombre`, `correo`, `contrasena_hash`, `rol`)
                     VALUES (:nombre, :correo, :hash, :rol)'
                )->execute([
                    ':nombre' => 'Soporte OSI',
                    ':correo' => $correoOsi,
                    ':hash'   => password_hash('OsiChacha2026*', PASSWORD_DEFAULT),
                    ':rol'    => ROL_OSI,
                ]);
                $log('Usuario OSI predeterminado creado: ' . $correoOsi, 'ok');
            }
        }
    } catch (Throwable $e) {
        $log('No se pudo preparar el usuario OSI: ' . $e->getMessage(), 'error');
    }

    // 8. Administrador inicial ----------------------------------------
    if (!in_array('--crear-admin', $argumentos, true)) {
        return $registro;
    }

    $correo = strtolower(trim((string) (valorOpcion($argumentos, 'admin-correo') ?: getenv('CHACHO_ADMIN_CORREO') ?: '')));
    $clave = (string) (valorOpcion($argumentos, 'admin-clave') ?: getenv('CHACHO_ADMIN_CLAVE') ?: '');
    $nombre = (string) (valorOpcion($argumentos, 'admin-nombre') ?: getenv('CHACHO_ADMIN_NOMBRE') ?: '');

    if ($correo === '' || !validarCorreo($correo)) {
        $log('Falta un correo válido para el administrador (use --admin-correo=...).', 'error');
        return $registro;
    }
    $problema = validarContrasena($clave);
    if ($problema !== null) {
        $log('Clave del administrador rechazada: ' . $problema, 'error');
        return $registro;
    }

    $stmt = $pdo->prepare('SELECT `id` FROM `usuarios` WHERE `correo` = :correo');
    $stmt->execute([':correo' => $correo]);
    if ($stmt->fetchColumn() !== false) {
        $log('El usuario ' . $correo . ' ya existe: no se modificó su rol.', 'error');
        return $registro;
    }

    $pdo->prepare(
        'INSERT INTO `usuarios` (`nombre`, `correo`, `contrasena_hash`, `rol`)
         VALUES (:nombre, :correo, :hash, :rol)'
    )->execute([
        ':nombre' => $nombre !== '' ? $nombre : 'Administrador',
        ':correo' => $correo,
        ':hash'  => hashContrasena($clave),
        ':rol'   => ROL_ADMIN,
    ]);
    $log('Administrador creado: ' . $correo, 'ok');

    return $registro;
}

/* -------------------------------------------------------------------------- */
/* Punto de entrada                                                            */
/* -------------------------------------------------------------------------- */

$esCli = PHP_SAPI === 'cli';
$argumentos = $esCli ? array_slice($argv ?? [], 1) : [];

if (!$esCli) {
    enviarCors();
    manejarPreflight();
    header('Content-Type: text/html; charset=utf-8');
}

try {
    $salida = ejecutarMigracion($argumentos);
} catch (Throwable $e) {
    $salida = [['nivel' => 'error', 'mensaje' => 'Error durante la migración: ' . $e->getMessage()]];
}

if ($esCli) {
    foreach ($salida as $linea) {
        $prefijo = $linea['nivel'] === 'error' ? '[ERROR] ' : ($linea['nivel'] === 'ok' ? '[OK]    ' : '[INFO]  ');
        fwrite(STDOUT, $prefijo . $linea['mensaje'] . PHP_EOL);
    }
    exit(0);
}

$titulo = 'Migración de la base de datos';
echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">'
    . '<title>' . htmlspecialchars($titulo, ENT_QUOTES, 'UTF-8') . '</title>'
    . '<style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;padding:2rem}'
    . 'h1{font-size:1.15rem;margin:0 0 1rem}'
    . 'ul{list-style:none;padding:0;font-family:ui-monospace,monospace;font-size:.8rem}'
    . 'li{padding:.4rem .6rem;border-radius:6px;margin-bottom:.25rem}'
    . '.ok{background:#064e3b}.error{background:#7f1d1d}.info{background:#1e3a5f}</style>'
    . '</head><body><h1>' . htmlspecialchars($titulo, ENT_QUOTES, 'UTF-8') . '</h1><ul>';
foreach ($salida as $linea) {
    echo '<li class="' . htmlspecialchars($linea['nivel'], ENT_QUOTES, 'UTF-8') . '">'
        . htmlspecialchars($linea['mensaje'], ENT_QUOTES, 'UTF-8') . '</li>';
}
echo '</ul>'
    . '<p style="font-size:.75rem;opacity:.7">Por seguridad, elimine este archivo una vez finalizada la migración.</p>'
    . '</body></html>';

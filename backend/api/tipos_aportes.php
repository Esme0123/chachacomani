<?php
/**
 * ============================================================================
 *  CATÁLOGO DE TIPOS DE APORTE (ANEXO II) — C.M. Nevado Chachacomani R.L.
 * ============================================================================
 *  GET    /backend/api/tipos_aportes.php
 *         Lista los aportes activos. Disponible para `admin`, `tesorero` y
 *         `caja_chica`. El `admin` puede pedir `?todos=1` para incluir los
 *         inactivos (borrados lógicos).
 *
 *  POST   /backend/api/tipos_aportes.php
 *  PUT    /backend/api/tipos_aportes.php
 *  DELETE /backend/api/tipos_aportes.php
 *         Exclusivos del rol `admin`. DELETE es un borrado lógico
 *         (`activo = 0`); PUT permite reactivar enviando `activo = 1`.
 * ============================================================================
 */
declare(strict_types=1);

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/roles.php';
require_once __DIR__ . '/auth_lib.php';
require_once __DIR__ . '/audit_lib.php';

enviarCors();
manejarPreflight();

const TIPOS_APORTES_FRECUENCIAS = ['MENSUAL', 'SEMESTRAL', 'ANUAL', 'EXTRAORDINARIO'];
const TIPOS_APORTES_MONTO_MAXIMO = 1000000.0;

$metodo = metodoHttp();
if (!in_array($metodo, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    jsonError('Método no permitido. Use GET, POST, PUT o DELETE.', 405);
}

/** Convierte una fila de `tipos_aportes` al formato público del API. */
function tipoAportePublico(array $fila): array
{
    return [
        'id' => (int) $fila['id'],
        'concepto' => (string) $fila['concepto'],
        'descripcion' => $fila['descripcion'] !== null ? (string) $fila['descripcion'] : '',
        'frecuencia' => (string) $fila['frecuencia'],
        'monto' => (float) $fila['monto'],
        'activo' => (int) $fila['activo'] === 1,
        'creadoEn' => (string) $fila['creado_en'],
    ];
}

/** Devuelve el tipo de aporte por id, o null si no existe. */
function buscarTipoAporte(int $id): ?array
{
    $stmt = db()->prepare(
        'SELECT `id`, `concepto`, `descripcion`, `frecuencia`, `monto`, `activo`, `creado_en`
           FROM `tipos_aportes` WHERE `id` = :id'
    );
    $stmt->execute([':id' => $id]);
    $fila = $stmt->fetch();
    return $fila === false ? null : $fila;
}

/** Valida y normaliza los campos editables enviados en el cuerpo. */
function validarCamposTipoAporte(array $body, bool $esCreacion): array
{
    $datos = [];

    if ($esCreacion || array_key_exists('concepto', $body)) {
        $concepto = textoLimpio($body['concepto'] ?? '', 255);
        $largo = function_exists('mb_strlen') ? mb_strlen($concepto) : strlen($concepto);
        if ($largo < 3) {
            jsonError('El concepto debe tener al menos 3 caracteres.', 400);
        }
        $datos['concepto'] = $concepto;
    }

    if ($esCreacion || array_key_exists('descripcion', $body)) {
        $datos['descripcion'] = textoLimpio($body['descripcion'] ?? '', 2000);
    }

    if ($esCreacion || array_key_exists('frecuencia', $body)) {
        $frecuencia = strtoupper(trim((string) ($body['frecuencia'] ?? 'MENSUAL')));
        if ($frecuencia === '') {
            $frecuencia = 'MENSUAL';
        }
        if (!in_array($frecuencia, TIPOS_APORTES_FRECUENCIAS, true)) {
            jsonError(
                'Frecuencia no válida. Use: ' . implode(', ', TIPOS_APORTES_FRECUENCIAS) . '.',
                400
            );
        }
        $datos['frecuencia'] = $frecuencia;
    }

    if ($esCreacion || array_key_exists('monto', $body)) {
        $monto = (float) str_replace(',', '.', (string) ($body['monto'] ?? 0));
        if ($monto <= 0 || $monto > TIPOS_APORTES_MONTO_MAXIMO) {
            jsonError('El monto debe ser mayor a 0 y menor a 1.000.000 de bolivianos.', 400);
        }
        $datos['monto'] = round($monto, 2);
    }

    if (array_key_exists('activo', $body)) {
        $activo = entradaBooleana($body['activo']);
        if ($activo === null) {
            jsonError('El campo `activo` debe ser booleano (1/0, true/false).', 400);
        }
        $datos['activo'] = $activo ? 1 : 0;
    } elseif ($esCreacion) {
        $datos['activo'] = 1;
    }

    return $datos;
}

/** Traduce una violación de la clave única de `concepto`. */
function errorConceptoDuplicado(Throwable $e): void
{
    if ($e instanceof PDOException && (string) $e->getCode() === '23000') {
        jsonError('Ya existe un tipo de aporte con ese concepto.', 409);
    }
}

/* -------------------------------------------------------------------------- */
/* GET — catálogo                                                              */
/* -------------------------------------------------------------------------- */

if ($metodo === 'GET') {
    $usuario = exigirRol([ROL_ADMIN, ROL_TESORERO, ROL_CAJA_CHICA]);
    $todos = $usuario['rol'] === ROL_ADMIN
        && entradaBooleana($_GET['todos'] ?? false) === true;

    $sql = 'SELECT `id`, `concepto`, `descripcion`, `frecuencia`, `monto`, `activo`, `creado_en`
              FROM `tipos_aportes`';
    if (!$todos) {
        $sql .= ' WHERE `activo` = 1';
    }
    $sql .= ' ORDER BY `id` ASC';

    $filas = db()->query($sql)->fetchAll();
    jsonResponse([
        'ok' => true,
        'tiposAportes' => array_map('tipoAportePublico', $filas),
    ]);
}

/* -------------------------------------------------------------------------- */
/* POST / PUT / DELETE — sólo Administrador                                    */
/* -------------------------------------------------------------------------- */

$admin = exigirRol([ROL_ADMIN]);

/* ---------------------------- POST: crear -------------------------------- */
if ($metodo === 'POST') {
    $body = leerBodyJson();
    $datos = validarCamposTipoAporte($body, true);

    try {
        $stmt = db()->prepare(
            'INSERT INTO `tipos_aportes` (`concepto`, `descripcion`, `frecuencia`, `monto`, `activo`)
             VALUES (:concepto, :descripcion, :frecuencia, :monto, :activo)'
        );
        $stmt->execute($datos);
        $id = (int) db()->lastInsertId();
    } catch (Throwable $e) {
        errorConceptoDuplicado($e);
        error_log('tipos_aportes POST: ' . $e->getMessage());
        jsonError('No se pudo crear el tipo de aporte.', 500);
    }

    $creado = buscarTipoAporte($id);

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'config.system.updated',
        'status' => 'success',
        'resource' => 'Tipos de aporte — Registro ' . $id,
        'actor' => auditActorDeUsuario($admin),
        'changes' => [
            'before' => null,
            'after' => [
                'concepto' => $creado['concepto'] ?? null,
                'frecuencia' => $creado['frecuencia'] ?? null,
                'monto' => $creado['monto'] ?? null,
            ],
        ],
    ]);

    jsonResponse([
        'ok' => true,
        'tipoAporte' => tipoAportePublico($creado ?? []),
        'mensaje' => 'Tipo de aporte creado correctamente.',
    ], 201);
}

/* ---------------------------- PUT: editar -------------------------------- */
if ($metodo === 'PUT') {
    $body = leerBodyJson();
    $id = (int) ($body['id'] ?? 0);
    if ($id <= 0) {
        jsonError('Debe indicar el `id` del tipo de aporte.', 400);
    }

    $actual = buscarTipoAporte($id);
    if ($actual === null) {
        jsonError('El tipo de aporte indicado no existe.', 404);
    }

    $datos = validarCamposTipoAporte($body, false);
    if ($datos === []) {
        jsonError('No se enviaron campos para actualizar.', 400);
    }

    try {
        $sets = [];
        $valores = [':id' => $id];
        foreach ($datos as $campo => $valor) {
            $sets[] = '`' . $campo . '` = :' . $campo;
            $valores[':' . $campo] = $valor;
        }
        $stmt = db()->prepare(
            'UPDATE `tipos_aportes` SET ' . implode(', ', $sets) . ' WHERE `id` = :id'
        );
        $stmt->execute($valores);
    } catch (Throwable $e) {
        errorConceptoDuplicado($e);
        error_log('tipos_aportes PUT: ' . $e->getMessage());
        jsonError('No se pudo actualizar el tipo de aporte.', 500);
    }

    $actualizado = buscarTipoAporte($id);

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'config.system.updated',
        'status' => 'success',
        'resource' => 'Tipos de aporte — Registro ' . $id,
        'actor' => auditActorDeUsuario($admin),
        'changes' => [
            'before' => [
                'concepto' => $actual['concepto'] ?? null,
                'frecuencia' => $actual['frecuencia'] ?? null,
                'monto' => $actual['monto'] ?? null,
                'activo' => (int) ($actual['activo'] ?? 1) === 1,
            ],
            'after' => [
                'concepto' => $actualizado['concepto'] ?? null,
                'frecuencia' => $actualizado['frecuencia'] ?? null,
                'monto' => $actualizado['monto'] ?? null,
                'activo' => (int) ($actualizado['activo'] ?? 1) === 1,
            ],
        ],
    ]);

    jsonResponse([
        'ok' => true,
        'tipoAporte' => tipoAportePublico($actualizado ?? []),
        'mensaje' => 'Tipo de aporte actualizado correctamente.',
    ]);
}

/* ---------------------------- DELETE: baja lógica ------------------------ */
$body = cuerpoJsonOpcional();
$id = (int) ($_GET['id'] ?? ($body['id'] ?? 0));
if ($id <= 0) {
    jsonError('Debe indicar el `id` del tipo de aporte a desactivar.', 400);
}

$actual = buscarTipoAporte($id);
if ($actual === null) {
    jsonError('El tipo de aporte indicado no existe.', 404);
}

db()->prepare('UPDATE `tipos_aportes` SET `activo` = 0 WHERE `id` = :id')
    ->execute([':id' => $id]);

auditRegistrar([
    'category' => AUDIT_CATEGORIA_APLICACION,
    'action' => 'config.system.updated',
    'status' => 'success',
    'resource' => 'Tipos de aporte — Registro ' . $id,
    'actor' => auditActorDeUsuario($admin),
    'changes' => [
        'before' => ['activo' => (int) ($actual['activo'] ?? 1) === 1],
        'after' => ['activo' => false],
    ],
]);

jsonResponse([
    'ok' => true,
    'tipoAporte' => tipoAportePublico(buscarTipoAporte($id) ?? []),
    'mensaje' => 'Tipo de aporte desactivado. Ya no aparecerá en los carritos de cobro.',
]);

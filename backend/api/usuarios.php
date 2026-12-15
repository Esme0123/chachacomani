<?php
/**
 * GET  /api/usuarios.php                 Listado con búsqueda y filtros
 * POST /api/usuarios.php                 Alta individual
 * PUT  /api/usuarios.php                 Edición, baja, reactivación y clave
 * POST /api/usuarios.php?accion=importar_masivo  Carga masiva desde Excel
 *
 * Todos los endpoints exigen rol `osi` (único con el permiso usuarios:gestionar).
 */
declare(strict_types=1);

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/roles.php';
require_once __DIR__ . '/auth_lib.php';
require_once __DIR__ . '/audit_lib.php';

enviarCors();
manejarPreflight();

$actor = exigirRol([ROL_OSI]);
$actorId = (int) $actor['id'];

$metodo = metodoHttp();
if (!in_array($metodo, ['GET', 'POST', 'PUT'], true)) {
    jsonError('Método no permitido. Use GET, POST o PUT.', 405);
}

/** ¿El cuerpo es una lista JSON (arreglo de filas)? */
function esListaJson(array $datos): bool
{
    if (function_exists('array_is_list')) {
        return array_is_list($datos);
    }
    $i = 0;
    foreach ($datos as $clave => $_valor) {
        if ($clave !== $i++) {
            return false;
        }
    }
    return true;
}

/** Normaliza una fila de importación (Excel/CSV) a los campos esperados. */
function normalizarFilaImportacion(array $fila): array
{
    $min = static function (array $f, array $claves): string {
        foreach ($claves as $clave) {
            if (array_key_exists($clave, $f)) {
                return (string) $f[$clave];
            }
        }
        return '';
    };

    return [
        'nombre'     => textoLimpio($min($fila, ['nombre', 'Nombre', 'NOMBRE', 'socio']), 150),
        'correo'     => normalizarCorreo($min($fila, ['correo', 'Correo', 'CORREO', 'email', 'Email'])),
        'contrasena' => (string) $min($fila, ['contrasena', 'contraseña', 'Contrasena', 'CONTRASENA', 'clave', 'password']),
        'rol'        => strtolower(trim($min($fila, ['rol', 'Rol', 'ROL']))),
    ];
}

/** Inserta un usuario y devuelve su id (lanza PDOException si falla). */
function insertarUsuario(PDO $pdo, array $datos): int
{
    $stmt = $pdo->prepare(
        'INSERT INTO `usuarios` (`nombre`, `correo`, `contrasena_hash`, `rol`, `activo`)
         VALUES (:nombre, :correo, :hash, :rol, 1)'
    );
    $stmt->execute([
        ':nombre' => $datos['nombre'],
        ':correo' => $datos['correo'],
        ':hash'   => hashContrasena($datos['contrasena']),
        ':rol'    => $datos['rol'],
    ]);
    return (int) $pdo->lastInsertId();
}

/* -------------------------------------------------------------------------- */
/* Carga masiva                                                                */
/* -------------------------------------------------------------------------- */

if ($metodo === 'POST' && (($_GET['accion'] ?? '') === 'importar_masivo')) {
    $body = leerBodyJson();
    $filas = null;

    if (isset($body['usuarios']) && is_array($body['usuarios'])) {
        $filas = $body['usuarios'];
    } elseif (isset($body['filas']) && is_array($body['filas'])) {
        $filas = $body['filas'];
    } elseif (esListaJson($body)) {
        $filas = $body;
    }

    if (!is_array($filas) || $filas === []) {
        jsonError('Debe enviar un arreglo de filas para la carga masiva.', 400);
    }
    if (count($filas) > 2000) {
        jsonError('El archivo supera el límite de 2000 filas por carga.', 400);
    }

    $pdo = db();
    $insertados = 0;
    $omitidos = 0;
    $errores = [];
    $correosVistos = [];

    try {
        $pdo->beginTransaction();
        $existe = $pdo->prepare('SELECT `id` FROM `usuarios` WHERE `correo` = :correo LIMIT 1');

        foreach ($filas as $indice => $filaCruda) {
            $numeroFila = (int) $indice + 1;

            if (!is_array($filaCruda)) {
                $errores[] = ['fila' => $numeroFila, 'motivo' => 'La fila no tiene un formato válido.'];
                continue;
            }

            $fila = normalizarFilaImportacion($filaCruda);
            $motivos = [];

            if ($fila['nombre'] === '' || strlen($fila['nombre']) < 3) {
                $motivos[] = 'nombre vacío o menor a 3 caracteres';
            }
            if ($fila['correo'] === null) {
                $motivos[] = 'correo inválido';
            }
            $problemaClave = validarContrasena($fila['contrasena']);
            if ($problemaClave !== null) {
                $motivos[] = $problemaClave;
            }
            if (!esRolValido($fila['rol'])) {
                $motivos[] = 'rol incorrecto (use ' . implode(', ', ROLES_SISTEMA) . ')';
            }

            if ($motivos !== []) {
                $errores[] = [
                    'fila'    => $numeroFila,
                    'nombre'  => $fila['nombre'],
                    'correo'  => (string) ($fila['correo'] ?? ''),
                    'motivo'  => implode('; ', $motivos),
                ];
                continue;
            }

            if (isset($correosVistos[$fila['correo']])) {
                $omitidos++;
                $errores[] = [
                    'fila'   => $numeroFila,
                    'nombre' => $fila['nombre'],
                    'correo' => $fila['correo'],
                    'motivo' => 'correo duplicado dentro del archivo (fila ' . $correosVistos[$fila['correo']] . ')',
                ];
                continue;
            }
            $correosVistos[$fila['correo']] = $numeroFila;

            $existe->execute([':correo' => $fila['correo']]);
            if ($existe->fetchColumn() !== false) {
                $omitidos++;
                $errores[] = [
                    'fila'   => $numeroFila,
                    'nombre' => $fila['nombre'],
                    'correo' => $fila['correo'],
                    'motivo' => 'el correo ya está registrado',
                ];
                continue;
            }

            try {
                insertarUsuario($pdo, $fila);
                $insertados++;
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') {
                    $omitidos++;
                    $errores[] = [
                        'fila'   => $numeroFila,
                        'nombre' => $fila['nombre'],
                        'correo' => $fila['correo'],
                        'motivo' => 'el correo ya está registrado',
                    ];
                } else {
                    $errores[] = [
                        'fila'   => $numeroFila,
                        'nombre' => $fila['nombre'],
                        'correo' => $fila['correo'],
                        'motivo' => 'error al guardar: ' . $e->getMessage(),
                    ];
                }
            }
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('usuarios (importar_masivo): ' . $e->getMessage());
        jsonError('No se pudo completar la carga masiva.', 500);
    }

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'record.created',
        'status' => 'success',
        'resource' => 'Carga masiva de usuarios',
        'actor' => auditActorDeUsuario($actor),
        'changes' => [
            'before' => null,
            'after' => ['insertados' => $insertados, 'omitidos' => $omitidos],
        ],
    ]);

    jsonResponse([
        'ok'         => true,
        'insertados' => $insertados,
        'omitidos'   => $omitidos,
        'errores'    => $errores,
        'mensaje'    => $insertados . ' usuario(s) creado(s); ' . $omitidos . ' omitido(s).',
    ]);
}

/* -------------------------------------------------------------------------- */
/* GET: listado y detalle                                                      */
/* -------------------------------------------------------------------------- */

if ($metodo === 'GET') {
    $idSolicitado = isset($_GET['id']) ? (int) $_GET['id'] : 0;

    if ($idSolicitado > 0) {
        $stmt = db()->prepare('SELECT * FROM `usuarios` WHERE `id` = :id');
        $stmt->execute([':id' => $idSolicitado]);
        $fila = $stmt->fetch();
        if (!$fila) {
            jsonError('El usuario solicitado no existe.', 404);
        }
        jsonResponse(['ok' => true, 'usuario' => usuarioPublico($fila)]);
    }

    $condiciones = [];
    $valores = [];

    $busqueda = trim((string) ($_GET['q'] ?? ($_GET['busqueda'] ?? ($_GET['search'] ?? ''))));
    if ($busqueda !== '') {
        $condiciones[] = '(`nombre` LIKE :busqueda OR `correo` LIKE :busqueda)';
        $valores[':busqueda'] = '%' . $busqueda . '%';
    }

    $rolFiltro = strtolower(trim((string) ($_GET['rol'] ?? '')));
    if ($rolFiltro !== '' && $rolFiltro !== 'all' && $rolFiltro !== 'todos') {
        if (!esRolValido($rolFiltro)) {
            jsonError('Filtro de rol no válido.', 400);
        }
        $condiciones[] = '`rol` = :rol';
        $valores[':rol'] = $rolFiltro;
    }

    $estadoFiltro = strtolower(trim((string) ($_GET['estado'] ?? ($_GET['activo'] ?? ''))));
    if ($estadoFiltro === 'activo' || $estadoFiltro === '1') {
        $condiciones[] = '`activo` = 1';
    } elseif ($estadoFiltro === 'inactivo' || $estadoFiltro === '0') {
        $condiciones[] = '`activo` = 0';
    }

    $sql = 'SELECT `id`, `nombre`, `correo`, `rol`, `activo`, `creado_en` FROM `usuarios`';
    if ($condiciones !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $condiciones);
    }
    $sql .= ' ORDER BY `rol` ASC, `nombre` ASC';

    $stmt = db()->prepare($sql);
    $stmt->execute($valores);
    $usuarios = array_map(
        static fn(array $fila): array => usuarioPublico($fila),
        $stmt->fetchAll()
    );

    jsonResponse([
        'ok'       => true,
        'usuarios' => $usuarios,
        'roles'    => matrizDePermisos(),
    ]);
}

/* -------------------------------------------------------------------------- */
/* POST: alta individual                                                       */
/* -------------------------------------------------------------------------- */

if ($metodo === 'POST') {
    $body = leerBodyJson();

    $nombre = textoLimpio($body['nombre'] ?? '', 150);
    $correo = normalizarCorreo($body['correo'] ?? ($body['email'] ?? ''));
    $clave  = (string) ($body['contrasena'] ?? ($body['contraseña'] ?? ($body['password'] ?? '')));
    $rol    = strtolower(trim((string) ($body['rol'] ?? '')));

    if ($nombre === '' || strlen($nombre) < 3) {
        jsonError('El nombre completo es obligatorio (mínimo 3 caracteres).', 400);
    }
    if ($correo === null) {
        jsonError('El correo electrónico no tiene un formato válido.', 400);
    }
    $problema = validarContrasena($clave);
    if ($problema !== null) {
        jsonError($problema, 400);
    }
    if (!esRolValido($rol)) {
        jsonError('Rol no válido. Use: ' . implode(', ', ROLES_SISTEMA) . '.', 400);
    }

    $stmt = db()->prepare('SELECT `id` FROM `usuarios` WHERE `correo` = :correo');
    $stmt->execute([':correo' => $correo]);
    if ($stmt->fetchColumn() !== false) {
        jsonError('Ya existe una cuenta registrada con ese correo electrónico.', 409);
    }

    try {
        $nuevoId = insertarUsuario(db(), [
            'nombre'     => $nombre,
            'correo'     => $correo,
            'contrasena' => $clave,
            'rol'        => $rol,
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            jsonError('Ya existe una cuenta registrada con ese correo electrónico.', 409);
        }
        error_log('usuarios (POST): ' . $e->getMessage());
        jsonError('No se pudo crear el usuario.', 500);
    }

    $stmt = db()->prepare('SELECT `id`, `nombre`, `correo`, `rol`, `activo`, `creado_en` FROM `usuarios` WHERE `id` = :id');
    $stmt->execute([':id' => $nuevoId]);
    $creado = $stmt->fetch() ?: [];

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'record.created',
        'status' => 'success',
        'resource' => 'Usuario: ' . $nuevoId,
        'actor' => auditActorDeUsuario($actor),
        'changes' => [
            'before' => null,
            'after' => [
                'id' => $nuevoId,
                'nombre' => (string) ($creado['nombre'] ?? $nombre),
                'correo' => (string) ($creado['correo'] ?? $correo),
                'rol' => (string) ($creado['rol'] ?? $rol),
                'activo' => (int) ($creado['activo'] ?? 1) === 1,
            ],
        ],
    ]);

    if ($rol !== ROL_LECTURA) {
        auditRegistrar([
            'category' => AUDIT_CATEGORIA_SEGURIDAD,
            'action' => 'role.permission.granted',
            'status' => 'success',
            'resource' => 'Usuario: ' . $nuevoId,
            'actor' => auditActorDeUsuario($actor),
            'changes' => [
                'before' => ['rol' => null, 'permisos' => []],
                'after' => ['rol' => $rol, 'permisos' => permisosDeRol($rol)],
            ],
        ]);
    }

    jsonResponse([
        'ok'      => true,
        'usuario' => usuarioPublico($creado),
        'mensaje' => 'Usuario creado correctamente.',
    ], 201);
}

/* -------------------------------------------------------------------------- */
/* PUT: edición, baja/reactivación y restablecimiento de clave                 */
/* -------------------------------------------------------------------------- */

$body = leerBodyJson();
$objetivoId = (int) ($body['id'] ?? 0);

if ($objetivoId <= 0) {
    jsonError('Debe indicar el `id` del usuario a modificar.', 400);
}

$stmt = db()->prepare('SELECT `id`, `nombre`, `correo`, `rol`, `activo` FROM `usuarios` WHERE `id` = :id');
$stmt->execute([':id' => $objetivoId]);
$objetivo = $stmt->fetch();

if (!$objetivo) {
    jsonError('El usuario solicitado no existe.', 404);
}

if (array_key_exists('activo', $body)) {
    $activoSolicitado = entradaBooleana($body['activo']);
    if ($activoSolicitado === false && $objetivoId === $actorId) {
        jsonError('No puede dar de baja su propia cuenta.', 409);
    }
}

$esUltimoAdmin = $objetivo['rol'] === ROL_ADMIN
    && (int) $objetivo['activo'] === 1
    && ((int) db()->query("SELECT COUNT(*) FROM `usuarios` WHERE `rol` = 'admin' AND `activo` = 1")->fetchColumn()) <= 1;

$campos = [];
$valores = [':id' => $objetivoId];
$nuevoRol = null;
$nuevoActivo = null;

if (array_key_exists('nombre', $body)) {
    $nombre = textoLimpio($body['nombre'], 150);
    if ($nombre === '' || strlen($nombre) < 3) {
        jsonError('El nombre completo debe tener al menos 3 caracteres.', 400);
    }
    $campos[] = '`nombre` = :nombre';
    $valores[':nombre'] = $nombre;
}

if (array_key_exists('correo', $body)) {
    $correo = normalizarCorreo($body['correo']);
    if ($correo === null) {
        jsonError('El correo electrónico no tiene un formato válido.', 400);
    }
    $stmt = db()->prepare('SELECT `id` FROM `usuarios` WHERE `correo` = :correo AND `id` <> :id');
    $stmt->execute([':correo' => $correo, ':id' => $objetivoId]);
    if ($stmt->fetchColumn() !== false) {
        jsonError('Ya existe otra cuenta con ese correo electrónico.', 409);
    }
    $campos[] = '`correo` = :correo';
    $valores[':correo'] = $correo;
}

if (array_key_exists('rol', $body)) {
    $nuevoRol = strtolower(trim((string) $body['rol']));
    if (!esRolValido($nuevoRol)) {
        jsonError('Rol no válido. Use: ' . implode(', ', ROLES_SISTEMA) . '.', 400);
    }
    if ($esUltimoAdmin && $nuevoRol !== ROL_ADMIN) {
        jsonError('No se puede quitar el rol de Administrador al único administrador activo del sistema.', 409);
    }
    $campos[] = '`rol` = :rol';
    $valores[':rol'] = $nuevoRol;
}

if (array_key_exists('contrasena', $body) || array_key_exists('contraseña', $body)) {
    $clave = (string) ($body['contrasena'] ?? $body['contraseña']);
    $problema = validarContrasena($clave);
    if ($problema !== null) {
        jsonError($problema, 400);
    }
    $campos[] = '`contrasena_hash` = :hash';
    $valores[':hash'] = hashContrasena($clave);
}

if (array_key_exists('activo', $body)) {
    $activo = entradaBooleana($body['activo']);
    if ($activo === null) {
        jsonError('El campo `activo` debe ser booleano.', 400);
    }
    if ($esUltimoAdmin && $activo === false) {
        jsonError('No se puede dar de baja al único administrador activo del sistema.', 409);
    }
    $nuevoActivo = $activo ? 1 : 0;
    $campos[] = '`activo` = :activo';
    $valores[':activo'] = $nuevoActivo;
}

if (empty($campos)) {
    jsonError('No se envió ningún campo editable.', 400);
}

try {
    $stmt = db()->prepare('UPDATE `usuarios` SET ' . implode(', ', $campos) . ' WHERE `id` = :id');
    $stmt->execute($valores);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        jsonError('Ya existe otra cuenta con ese correo electrónico.', 409);
    }
    error_log('usuarios (PUT): ' . $e->getMessage());
    jsonError('No se pudo actualizar el usuario.', 500);
}

if ($nuevoActivo === 0 || ($nuevoRol !== null && $nuevoRol !== $objetivo['rol']) || isset($valores[':hash'])) {
    revocarSesionesDeUsuario($objetivoId);
}

$stmt = db()->prepare('SELECT `id`, `nombre`, `correo`, `rol`, `activo`, `creado_en` FROM `usuarios` WHERE `id` = :id');
$stmt->execute([':id' => $objetivoId]);
$actualizado = $stmt->fetch() ?: [];

$estadoAntes = [
    'nombre' => (string) ($objetivo['nombre'] ?? ''),
    'correo' => (string) ($objetivo['correo'] ?? ''),
    'rol' => (string) ($objetivo['rol'] ?? ''),
    'activo' => (int) ($objetivo['activo'] ?? 1) === 1,
];
$estadoDespues = [
    'nombre' => (string) ($actualizado['nombre'] ?? ''),
    'correo' => (string) ($actualizado['correo'] ?? ''),
    'rol' => (string) ($actualizado['rol'] ?? ''),
    'activo' => (int) ($actualizado['activo'] ?? 1) === 1,
];

$cambiosRegistro = [
    'before' => $estadoAntes,
    'after' => $estadoDespues,
];
if (isset($valores[':hash'])) {
    // El hash de la contraseña jamás se audita; se deja la evidencia del cambio.
    $cambiosRegistro['after']['contrasena'] = AUDIT_REDACTADO;
}

auditRegistrar([
    'category' => AUDIT_CATEGORIA_APLICACION,
    'action' => 'record.updated',
    'status' => 'success',
    'resource' => 'Usuario: ' . $objetivoId,
    'actor' => auditActorDeUsuario($actor),
    'changes' => $cambiosRegistro,
]);

if ($nuevoRol !== null && $nuevoRol !== $objetivo['rol']) {
    $permisosAntes = permisosDeRol((string) $objetivo['rol']);
    $permisosDespues = permisosDeRol($nuevoRol);
    $accionRol = count($permisosDespues) >= count($permisosAntes)
        ? 'role.permission.granted'
        : 'role.permission.revoked';

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_SEGURIDAD,
        'action' => $accionRol,
        'status' => 'success',
        'resource' => 'Usuario: ' . $objetivoId,
        'actor' => auditActorDeUsuario($actor),
        'changes' => [
            'before' => ['rol' => (string) $objetivo['rol'], 'permisos' => $permisosAntes],
            'after' => ['rol' => $nuevoRol, 'permisos' => $permisosDespues],
        ],
    ]);
}

if ($nuevoActivo !== null && (int) $nuevoActivo !== (int) $objetivo['activo']) {
    auditRegistrar([
        'category' => AUDIT_CATEGORIA_SEGURIDAD,
        'action' => (int) $nuevoActivo === 1 ? 'role.permission.granted' : 'role.permission.revoked',
        'status' => 'success',
        'resource' => 'Usuario: ' . $objetivoId,
        'actor' => auditActorDeUsuario($actor),
        'changes' => [
            'before' => ['activo' => (int) $objetivo['activo'] === 1],
            'after' => ['activo' => (int) $nuevoActivo === 1],
        ],
    ]);
}

jsonResponse([
    'ok'      => true,
    'usuario' => usuarioPublico($actualizado),
    'mensaje' => 'Usuario actualizado correctamente.',
]);

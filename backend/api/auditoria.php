<?php
/**
 * ============================================================================
 *  GET /api/auditoria      (también /api/audit)
 * ============================================================================
 *  Consulta de los Logs de Seguridad y de Aplicación.
 *
 *  ACCESO EXCLUSIVO DEL ROL `osi`. Cualquier otro rol —incluido `admin`,
 *  socios o visitantes sin sesión— recibe 401/403 y el intento queda
 *  registrado automáticamente como `audit.access.denied` (status `denied`).
 *
 *  Este endpoint es de SOLO LECTURA. No existe —ni debe existir— PUT, PATCH ni
 *  DELETE sobre `audit_logs`: el registro es inmutable (append-only).
 *
 *  Parámetros GET admitidos:
 *    categoria  security | application | all
 *    estado     success | failure | denied | all
 *    desde      YYYY-MM-DD o ISO 8601
 *    hasta      YYYY-MM-DD o ISO 8601
 *    q          texto libre (actor, acción, recurso, IP)
 *    limite     1..2000 (por defecto 500)
 *    offset     desplazamiento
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

$usuario = usuarioActual();
$esOsi = $usuario !== null && (string) $usuario['rol'] === ROL_OSI;

if (!$esOsi) {
    auditRegistrarAccesoDenegado($usuario, 'Módulo de Auditoría OSI', [
        'metodo' => metodoHttp(),
        'ruta' => '/api/auditoria',
    ]);
    if ($usuario === null) {
        jsonError('Debe iniciar sesión como Oficial de Seguridad de la Información (OSI).', 401);
    }
    jsonError('Acceso denegado: el módulo de Auditoría es exclusivo del rol OSI.', 403);
}

$metodo = metodoHttp();
if ($metodo !== 'GET') {
    header('Allow: GET, OPTIONS');
    jsonError(
        'El registro de auditoría es inmutable (append-only): solo se admite lectura. '
        . 'No existen operaciones de actualización ni eliminación.',
        405
    );
}

/* -------------------------------------------------------------------------- */
/* Filtros                                                                     */
/* -------------------------------------------------------------------------- */

/** Convierte un filtro de fecha a DATETIME local de Bolivia. */
function fechaFiltroAuditoria(string $valor, bool $finDeDia = false): ?string
{
    $valor = trim($valor);
    if ($valor === '') {
        return null;
    }

    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) === 1) {
        return $valor . ($finDeDia ? ' 23:59:59' : ' 00:00:00');
    }

    $normalizado = str_replace('T', ' ', $valor);
    if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?/', $normalizado, $coincidencias) === 1) {
        return $coincidencias[0];
    }

    return null;
}

$categoria = strtolower(trim((string) ($_GET['categoria'] ?? ($_GET['category'] ?? 'all'))));
if (!in_array($categoria, array_merge(AUDIT_CATEGORIAS, ['all']), true)) {
    $categoria = 'all';
}

$estado = strtolower(trim((string) ($_GET['estado'] ?? ($_GET['status'] ?? 'all'))));
if (!in_array($estado, array_merge(AUDIT_ESTADOS, ['all']), true)) {
    $estado = 'all';
}

$desde = fechaFiltroAuditoria((string) ($_GET['desde'] ?? ($_GET['from'] ?? '')), false);
$hasta = fechaFiltroAuditoria((string) ($_GET['hasta'] ?? ($_GET['to'] ?? '')), true);
$busqueda = trim((string) ($_GET['q'] ?? ($_GET['busqueda'] ?? ($_GET['search'] ?? ''))));

$limite = (int) ($_GET['limite'] ?? ($_GET['limit'] ?? 500));
$limite = max(1, min($limite, 2000));
$offset = max(0, (int) ($_GET['offset'] ?? 0));

$condiciones = [];
$valores = [];

if ($categoria !== 'all') {
    $condiciones[] = '`category` = :categoria';
    $valores[':categoria'] = $categoria;
}
if ($estado !== 'all') {
    $condiciones[] = '`status` = :estado';
    $valores[':estado'] = $estado;
}
if ($desde !== null) {
    $condiciones[] = '`ocurrido_en` >= :desde';
    $valores[':desde'] = $desde;
}
if ($hasta !== null) {
    $condiciones[] = '`ocurrido_en` <= :hasta';
    $valores[':hasta'] = $hasta;
}
if ($busqueda !== '') {
    // PDO::ATTR_EMULATE_PREPARES está desactivado: cada marcador debe ser
    // único, de ahí `:q1`…`:q5` en lugar de repetir `:q`.
    $condiciones[] = '(`actor_name` LIKE :q1 OR `actor_role` LIKE :q2 OR `action` LIKE :q3
                      OR `resource` LIKE :q4 OR `actor_ip` LIKE :q5 OR CAST(`actor_id` AS CHAR) = :qid)';
    foreach ([':q1', ':q2', ':q3', ':q4', ':q5'] as $marcador) {
        $valores[$marcador] = '%' . $busqueda . '%';
    }
    $valores[':qid'] = $busqueda;
}

$where = $condiciones === [] ? '' : ' WHERE ' . implode(' AND ', $condiciones);

/* -------------------------------------------------------------------------- */
/* Consulta                                                                    */
/* -------------------------------------------------------------------------- */

try {
    $pdo = db();

    $stmt = $pdo->prepare('SELECT COUNT(*) FROM `audit_logs`' . $where);
    $stmt->execute($valores);
    $totalFiltrado = (int) $stmt->fetchColumn();

    $sql = 'SELECT * FROM `audit_logs`' . $where . ' ORDER BY `id` DESC LIMIT ' . $limite . ' OFFSET ' . $offset;
    $stmt = $pdo->prepare($sql);
    $stmt->execute($valores);
    $logs = array_map('auditFilaAJson', $stmt->fetchAll());

    $totales = $pdo->query(
        'SELECT COUNT(*) AS total,
                COALESCE(SUM(`category` = \'security\'), 0) AS seguridad,
                COALESCE(SUM(`category` = \'application\'), 0) AS aplicacion,
                COALESCE(SUM(`status` = \'denied\'), 0) AS denegados,
                COALESCE(SUM(`status` = \'failure\'), 0) AS fallidos
           FROM `audit_logs`'
    )->fetch();

    $integridad = auditVerificarIntegridad(500);

    jsonResponse([
        'ok' => true,
        'logs' => $logs,
        'total' => $totalFiltrado,
        'limite' => $limite,
        'offset' => $offset,
        'totales' => [
            'total' => (int) ($totales['total'] ?? 0),
            'seguridad' => (int) ($totales['seguridad'] ?? 0),
            'aplicacion' => (int) ($totales['aplicacion'] ?? 0),
            'denegados' => (int) ($totales['denegados'] ?? 0),
            'fallidos' => (int) ($totales['fallidos'] ?? 0),
        ],
        'integridad' => $integridad,
        'catalogo' => [
            'categorias' => AUDIT_CATEGORIAS,
            'accionesSeguridad' => AUDIT_ACCIONES_SEGURIDAD,
            'accionesAplicacion' => AUDIT_ACCIONES_APLICACION,
            'estados' => AUDIT_ESTADOS,
        ],
    ]);
} catch (Throwable $e) {
    error_log('auditoria (GET): ' . $e->getMessage());
    jsonError('No se pudo consultar el registro de auditoría.', 500);
}

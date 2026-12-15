<?php
/**
 * ============================================================================
 *  LIBRERÍA DE AUDITORÍA — Cooperativa Minera Nevado Chachacomani R.L.
 * ============================================================================
 *  Registro APPEND-ONLY de eventos de seguridad y de aplicación.
 *
 *  Reglas de oro
 *  -------------
 *   · Solo se exponen operaciones de INSERCIÓN (`auditRegistrar`) y LECTURA
 *     (`auditoria.php`). No existe —ni debe existir— ninguna función, endpoint
 *     o botón para UPDATE o DELETE sobre `audit_logs`.
 *   · La zona horaria es siempre Bolivia (-04:00) y el `timestamp` se guarda
 *     en ISO 8601 con el offset explícito.
 *   · Todo `changes` / metadato pasa por `sanitizeAuditPayload()` antes de
 *     persistirse: contraseñas, tokens, cookies, tarjetas y documentos
 *     privados se enmascaran como "[REDACTED]".
 *   · Cada registro encadena un SHA-256 con el hash del registro anterior
 *     (`integrityHash`), de modo que alterar una fila rompe la cadena.
 * ============================================================================
 */
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/helpers.php';

/* -------------------------------------------------------------------------- */
/* Catálogos                                                                   */
/* -------------------------------------------------------------------------- */

const AUDIT_CATEGORIA_SEGURIDAD = 'security';
const AUDIT_CATEGORIA_APLICACION = 'application';

const AUDIT_CATEGORIAS = [AUDIT_CATEGORIA_SEGURIDAD, AUDIT_CATEGORIA_APLICACION];

const AUDIT_ACCIONES_SEGURIDAD = [
    'user.login.success',
    'user.login.failed',
    'user.logout',
    'role.permission.granted',
    'role.permission.revoked',
    'drm.protection.toggled',
    'audit.access.denied',
    'audit.report.exported',
];

const AUDIT_ACCIONES_APLICACION = [
    'document.viewed',
    'article.tts.played',
    'article.search.executed',
    'record.created',
    'record.updated',
    'record.deleted',
    'config.system.updated',
];

const AUDIT_ESTADOS = ['success', 'failure', 'denied'];

/**
 * Campos que JAMÁS deben quedar visibles en un log. La comparación se hace
 * sobre la clave normalizada (minúsculas, sin acentos ni separadores), por lo
 * que también cubre variantes como `contrasena_hash`, `access_token`,
 * `apiKey`, `x-authorization`, `cookie_sesion`, etc.
 */
const AUDIT_CAMPOS_SENSIBLES = [
    'password',
    'contrasena',
    'token',
    'secret',
    'apikey',
    'authorization',
    'cookie',
    'tarjeta',
    'ci_documento_privado',
    'cvv',
    'pin',
];

/** Valor con el que se sustituye cualquier dato sensible. */
const AUDIT_REDACTADO = '[REDACTED]';

/** Profundidad máxima al sanitizar objetos anidados. */
const AUDIT_PROFUNDIDAD_MAXIMA = 8;

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                  */
/* -------------------------------------------------------------------------- */

/** Zona horaria oficial de Bolivia (UTC-04:00, sin horario de verano). */
function auditZonaBolivia(): DateTimeZone
{
    return new DateTimeZone('-04:00');
}

/**
 * Devuelve el instante actual en los dos formatos que usa la tabla:
 *   · `iso` -> ISO 8601 con offset -04:00 (el que consume la UI y las exportaciones)
 *   · `sql` -> DATETIME local para indexar y filtrar por rango
 *
 * @return array{iso:string, sql:string}
 */
function auditAhora(): array
{
    $ahora = new DateTimeImmutable('now', auditZonaBolivia());
    return [
        'iso' => $ahora->format('Y-m-d\TH:i:s.vP'),
        'sql' => $ahora->format('Y-m-d H:i:s'),
    ];
}

/** ¿La acción pertenece al catálogo de su categoría? */
function auditAccionValida(string $categoria, string $accion): bool
{
    if ($categoria === AUDIT_CATEGORIA_SEGURIDAD) {
        return in_array($accion, AUDIT_ACCIONES_SEGURIDAD, true);
    }
    if ($categoria === AUDIT_CATEGORIA_APLICACION) {
        return in_array($accion, AUDIT_ACCIONES_APLICACION, true);
    }
    return false;
}

/** Normaliza una clave para compararla con el catálogo de campos sensibles. */
function auditClaveNormalizada(string $clave): string
{
    $clave = strtolower($clave);
    $clave = strtr($clave, [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u',
        'à' => 'a', 'è' => 'e', 'ì' => 'i', 'ò' => 'o', 'ù' => 'u',
        'ä' => 'a', 'ë' => 'e', 'ï' => 'i', 'ö' => 'o', 'ü' => 'u',
        'ñ' => 'n',
    ]);
    return preg_replace('/[^a-z0-9]/', '', $clave) ?? '';
}

/** ¿La clave corresponde a un dato sensible? */
function auditClaveSensible(string $clave): bool
{
    $normalizada = auditClaveNormalizada($clave);
    if ($normalizada === '') {
        return false;
    }
    foreach (AUDIT_CAMPOS_SENSIBLES as $sensible) {
        if (strpos($normalizada, $sensible) !== false) {
            return true;
        }
    }
    return false;
}

/**
 * SANITIZACIÓN AUTOMÁTICA de payloads de auditoría.
 *
 * Recorre recursivamente arreglos y objetos, sustituye por `"[REDACTED]"`
 * cualquier campo sensible y acota el tamaño de las cadenas para que un log
 * no se convierta en un vector de denegación de servicio.
 *
 * @param mixed $valor
 * @return mixed
 */
function sanitizeAuditPayload($valor, int $profundidad = 0)
{
    if ($profundidad > AUDIT_PROFUNDIDAD_MAXIMA) {
        return '[TRUNCATED]';
    }

    if (is_array($valor)) {
        $limpio = [];
        $contador = 0;
        foreach ($valor as $clave => $contenido) {
            if ($contador >= 100) {
                $limpio['_truncado'] = '[TRUNCATED]';
                break;
            }
            if (is_string($clave) && auditClaveSensible($clave)) {
                $limpio[$clave] = AUDIT_REDACTADO;
            } else {
                $limpio[$clave] = sanitizeAuditPayload($contenido, $profundidad + 1);
            }
            $contador++;
        }
        return $limpio;
    }

    if (is_object($valor)) {
        return sanitizeAuditPayload((array) $valor, $profundidad + 1);
    }

    if (is_string($valor)) {
        // Se eliminan caracteres de control y se recorta a 2000 caracteres.
        return textoLimpio($valor, 2000);
    }

    if (is_bool($valor) || $valor === null || is_int($valor) || is_float($valor)) {
        return $valor;
    }

    return textoLimpio((string) $valor, 2000);
}

/* -------------------------------------------------------------------------- */
/* Actores                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Construye el objeto `actor` exigido por la especificación a partir del
 * usuario autenticado. La IP se captura de `x-forwarded-for` / socket.
 *
 * @param array|null $usuario Fila de `usuarios` o null para eventos de sistema.
 */
function auditActorDeUsuario(?array $usuario): array
{
    if ($usuario === null) {
        return [
            'id' => 0,
            'name' => 'Sistema',
            'role' => 'system',
            'type' => 'system',
            'ip' => ipVisitante(),
        ];
    }

    return [
        'id' => (int) ($usuario['id'] ?? 0),
        'name' => textoLimpio($usuario['nombre'] ?? '', 150),
        'role' => textoLimpio($usuario['rol'] ?? '', 30),
        'type' => 'user',
        'ip' => ipVisitante(),
    ];
}

/** Actor para un visitante sin sesión (intento denegado, login fallido, etc.). */
function auditActorInvitado(string $nombre = 'Visitante no autenticado'): array
{
    return [
        'id' => 0,
        'name' => textoLimpio($nombre, 150),
        'role' => 'invitado',
        'type' => 'system',
        'ip' => ipVisitante(),
    ];
}

/* -------------------------------------------------------------------------- */
/* Persistencia (append-only)                                                  */
/* -------------------------------------------------------------------------- */

/** ¿La tabla `audit_logs` ya fue creada por la migración? */
function auditDisponible(): bool
{
    return tablaTieneColumna('audit_logs', 'id');
}

/**
 * Representación canónica usada tanto para calcular el hash como para
 * verificarlo después. No debe cambiar si no se migra la cadena completa.
 */
function auditCanonico(array $evento): string
{
    $json = json_encode([
        'category' => $evento['category'],
        'timestamp' => $evento['timestamp'],
        'actor' => $evento['actor'],
        'action' => $evento['action'],
        'status' => $evento['status'],
        'resource' => $evento['resource'],
        'changes' => $evento['changes'],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    return $json === false ? '{}' : $json;
}

/**
 * REGISTRA un evento de auditoría (única operación de escritura permitida).
 *
 * Es tolerante a fallos: si la tabla aún no existe o la inserción falla, deja
 * constancia en `error_log` y devuelve null para no romper el flujo de negocio.
 *
 * @param array{
 *   category:string, action:string, status?:string, resource?:string,
 *   changes?:mixed, actor?:array, timestamp?:string
 * } $evento
 * @return array|null Registro insertado ya serializado, o null si falló.
 */
function auditRegistrar(array $evento): ?array
{
    if (!auditDisponible()) {
        error_log('audit_lib: la tabla audit_logs no existe; ejecute backend/migrar.php');
        return null;
    }

    $categoria = (string) ($evento['category'] ?? '');
    $accion = (string) ($evento['action'] ?? '');
    $estado = (string) ($evento['status'] ?? 'success');

    if (!in_array($categoria, AUDIT_CATEGORIAS, true)) {
        error_log('audit_lib: categoría inválida «' . $categoria . '»');
        return null;
    }
    if (!auditAccionValida($categoria, $accion)) {
        error_log('audit_lib: acción inválida «' . $accion . '» para ' . $categoria);
        return null;
    }
    if (!in_array($estado, AUDIT_ESTADOS, true)) {
        $estado = 'success';
    }

    $momento = auditAhora();
    $timestamp = isset($evento['timestamp']) && is_string($evento['timestamp']) && $evento['timestamp'] !== ''
        ? textoLimpio($evento['timestamp'], 40)
        : $momento['iso'];

    $actorCrudo = is_array($evento['actor'] ?? null) ? $evento['actor'] : auditActorDeUsuario(null);
    $actor = [
        'id' => (int) ($actorCrudo['id'] ?? 0),
        'name' => textoLimpio($actorCrudo['name'] ?? '', 150),
        'role' => textoLimpio($actorCrudo['role'] ?? '', 30),
        'type' => in_array(($actorCrudo['type'] ?? 'user'), ['user', 'system'], true)
            ? (string) $actorCrudo['type']
            : 'user',
        'ip' => textoLimpio($actorCrudo['ip'] ?? ipVisitante(), 45),
    ];

    $cambios = $evento['changes'] ?? null;
    if ($cambios !== null) {
        $cambios = sanitizeAuditPayload($cambios);
    }

    // Se serializa ANTES de calcular el hash: si el payload no se puede
    // codificar (p. ej. bytes inválidos), se registra `changes = null` para
    // que la cadena de integridad siga siendo verificable.
    $cambiosJson = $cambios === null
        ? null
        : json_encode($cambios, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($cambiosJson === false) {
        $cambiosJson = null;
        $cambios = null;
    }

    $registro = [
        'category' => $categoria,
        'timestamp' => $timestamp,
        'actor' => $actor,
        'action' => $accion,
        'status' => $estado,
        'resource' => textoLimpio($evento['resource'] ?? '', 255),
        'changes' => $cambios,
    ];

    $pdo = db();
    $propiaTransaccion = !$pdo->inTransaction();

    try {
        if ($propiaTransaccion) {
            $pdo->beginTransaction();
        }

        // Hash encadenado: se toma el último registro (FOR UPDATE evita que dos
        // inserciones concurrentes encadenen el mismo hash anterior).
        $stmt = $pdo->query('SELECT `integrity_hash` FROM `audit_logs` ORDER BY `id` DESC LIMIT 1 FOR UPDATE');
        $hashAnterior = $stmt ? $stmt->fetchColumn() : false;
        if ($hashAnterior === false || $hashAnterior === null) {
            $hashAnterior = str_repeat('0', 64);
        }

        $hash = hash('sha256', (string) $hashAnterior . '|' . auditCanonico($registro));

        $insertar = $pdo->prepare(
            'INSERT INTO `audit_logs`
                (`category`, `ocurrido_en`, `timestamp_iso`, `actor_id`, `actor_name`,
                 `actor_role`, `actor_type`, `actor_ip`, `action`, `status`,
                 `resource`, `changes_json`, `integrity_hash`)
             VALUES
                (:category, :ocurrido_en, :timestamp_iso, :actor_id, :actor_name,
                 :actor_role, :actor_type, :actor_ip, :action, :status,
                 :resource, :changes_json, :integrity_hash)'
        );
        $insertar->execute([
            ':category' => $registro['category'],
            ':ocurrido_en' => $momento['sql'],
            ':timestamp_iso' => $registro['timestamp'],
            ':actor_id' => $registro['actor']['id'] > 0 ? $registro['actor']['id'] : null,
            ':actor_name' => $registro['actor']['name'],
            ':actor_role' => $registro['actor']['role'],
            ':actor_type' => $registro['actor']['type'],
            ':actor_ip' => $registro['actor']['ip'],
            ':action' => $registro['action'],
            ':status' => $registro['status'],
            ':resource' => $registro['resource'],
            ':changes_json' => $cambiosJson,
            ':integrity_hash' => $hash,
        ]);

        $nuevoId = (int) $pdo->lastInsertId();

        if ($propiaTransaccion) {
            $pdo->commit();
        }

        return [
            'id' => $nuevoId,
            'category' => $registro['category'],
            'timestamp' => $registro['timestamp'],
            'actor' => $registro['actor'],
            'action' => $registro['action'],
            'status' => $registro['status'],
            'resource' => $registro['resource'],
            'changes' => $registro['changes'],
            'integrityHash' => $hash,
        ];
    } catch (Throwable $e) {
        if ($propiaTransaccion && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('audit_lib (registrar): ' . $e->getMessage());
        return null;
    }
}

/**
 * Registra un intento de acceso al módulo de auditoría por parte de un actor
 * sin el rol OSI. Es la salvaguarda solicitada en la especificación.
 */
function auditRegistrarAccesoDenegado(?array $usuario, string $recurso = 'Módulo de Auditoría OSI', array $detalle = []): void
{
    $actor = $usuario !== null ? auditActorDeUsuario($usuario) : auditActorInvitado();

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_SEGURIDAD,
        'action' => 'audit.access.denied',
        'status' => 'denied',
        'resource' => $recurso,
        'actor' => $actor,
        'changes' => [
            'before' => null,
            'after' => array_merge([
                'rol' => $actor['role'],
                'ip' => $actor['ip'],
            ], $detalle),
        ],
    ]);
}

/** Convierte una fila de `audit_logs` al JSON público de la especificación. */
function auditFilaAJson(array $fila): array
{
    $cambios = null;
    if (isset($fila['changes_json']) && $fila['changes_json'] !== null && $fila['changes_json'] !== '') {
        $decodificado = json_decode((string) $fila['changes_json'], true);
        $cambios = is_array($decodificado) ? $decodificado : null;
    }

    return [
        'id' => (int) ($fila['id'] ?? 0),
        'category' => (string) ($fila['category'] ?? ''),
        'timestamp' => (string) ($fila['timestamp_iso'] ?? ''),
        'actor' => [
            'id' => (int) ($fila['actor_id'] ?? 0),
            'name' => (string) ($fila['actor_name'] ?? ''),
            'role' => (string) ($fila['actor_role'] ?? ''),
            'type' => (string) ($fila['actor_type'] ?? 'user'),
            'ip' => (string) ($fila['actor_ip'] ?? ''),
        ],
        'action' => (string) ($fila['action'] ?? ''),
        'status' => (string) ($fila['status'] ?? ''),
        'resource' => (string) ($fila['resource'] ?? ''),
        'changes' => $cambios,
        'integrityHash' => (string) ($fila['integrity_hash'] ?? ''),
    ];
}

/**
 * Verifica la cadena de integridad de los últimos N registros.
 *
 * @return array{valida:bool, revisados:int, sello:string}
 */
function auditVerificarIntegridad(int $limite = 500): array
{
    $resultado = ['valida' => false, 'revisados' => 0, 'sello' => ''];

    if (!auditDisponible()) {
        return $resultado;
    }

    $limite = max(1, min($limite, 5000));

    try {
        $max = (int) db()->query('SELECT COALESCE(MAX(`id`), 0) FROM `audit_logs`')->fetchColumn();
        if ($max <= 0) {
            return ['valida' => true, 'revisados' => 0, 'sello' => ''];
        }

        $desde = max(1, $max - $limite + 1);
        $previo = str_repeat('0', 64);
        $stmt = db()->prepare('SELECT `integrity_hash` FROM `audit_logs` WHERE `id` < :desde ORDER BY `id` DESC LIMIT 1');
        $stmt->execute([':desde' => $desde]);
        $anterior = $stmt->fetchColumn();
        if ($anterior !== false && $anterior !== null) {
            $previo = (string) $anterior;
        }

        $stmt = db()->prepare('SELECT * FROM `audit_logs` WHERE `id` >= :desde ORDER BY `id` ASC');
        $stmt->execute([':desde' => $desde]);
        $filas = $stmt->fetchAll();

        $revisados = 0;
        $sello = '';
        foreach ($filas as $fila) {
            $json = auditFilaAJson($fila);
            $esperado = hash('sha256', $previo . '|' . auditCanonico($json));
            if (!hash_equals((string) ($fila['integrity_hash'] ?? ''), $esperado)) {
                return ['valida' => false, 'revisados' => $revisados, 'sello' => (string) ($fila['integrity_hash'] ?? '')];
            }
            $previo = $esperado;
            $sello = $esperado;
            $revisados++;
        }

        return ['valida' => true, 'revisados' => $revisados, 'sello' => $sello];
    } catch (Throwable $e) {
        error_log('audit_lib (integridad): ' . $e->getMessage());
        return $resultado;
    }
}

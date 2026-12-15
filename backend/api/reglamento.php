<?php
/**
 * ============================================================================
 *  REGLAMENTO INTERNO EDITABLE — C.M. Nevado Chachacomani R.L.
 * ============================================================================
 *  GET    /backend/api/reglamento.php
 *         Devuelve los artículos agrupados por capítulo. Es público: lo
 *         consumen el lector normativo y cualquier visitante.
 *
 *  POST   /backend/api/reglamento.php
 *  PUT    /backend/api/reglamento.php
 *  DELETE /backend/api/reglamento.php
 *         Exclusivos del rol `admin`. Permiten crear, editar y eliminar
 *         artículos del Reglamento Interno.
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

$metodo = metodoHttp();
if (!in_array($metodo, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    jsonError('Método no permitido. Use GET, POST, PUT o DELETE.', 405);
}

/**
 * Convierte un número de capítulo (arábigo o romano) a su entero limpio.
 * Devuelve '' cuando el valor no se puede interpretar.
 * @param mixed $valor
 */
function normalizarCapituloNumero($valor): string
{
    $texto = trim((string) $valor);
    if ($texto === '') {
        return '';
    }

    $texto = strtr($texto, [
        'á' => 'a',
        'é' => 'e',
        'í' => 'i',
        'ó' => 'o',
        'ú' => 'u',
        'ü' => 'u',
        'Á' => 'A',
        'É' => 'E',
        'Í' => 'I',
        'Ó' => 'O',
        'Ú' => 'U',
        'Ü' => 'U',
    ]);
    $texto = strtoupper($texto);

    $texto = preg_replace('/^CAPITULO\s*/u', '', $texto) ?? $texto;
    $texto = preg_replace('/^CAP\.?\s*/u', '', $texto) ?? $texto;
    $texto = preg_replace('/^(?:N[°º]?|NUMERO|NRO\.?)\s*/u', '', $texto) ?? $texto;
    $texto = trim($texto, " \t\n\r\0\x0B.:-#");

    if ($texto === '') {
        return '';
    }

    if (is_numeric($texto)) {
        $numero = (int) $texto;
        return $numero >= 0 ? (string) $numero : '';
    }

    if (preg_match('/^[IVXLCDM]+$/', $texto) !== 1) {
        return '';
    }

    $numero = romanoAEntero($texto);
    return $numero > 0 ? (string) $numero : '';
}

/** Convierte un número romano válido a entero. */
function romanoAEntero(string $romano): int
{
    $valores = [
        'I' => 1,
        'V' => 5,
        'X' => 10,
        'L' => 50,
        'C' => 100,
        'D' => 500,
        'M' => 1000,
    ];

    $total = 0;
    $anterior = 0;
    for ($i = strlen($romano) - 1; $i >= 0; $i--) {
        $actual = $valores[$romano[$i]] ?? 0;
        if ($actual < $anterior) {
            $total -= $actual;
        } else {
            $total += $actual;
            $anterior = $actual;
        }
    }

    return $total;
}

/** Devuelve la representación romana de un entero (para mostrar el capítulo). */
function enteroARomano(int $numero): string
{
    if ($numero <= 0) {
        return (string) $numero;
    }

    $mapa = [
        1000 => 'M',
        900 => 'CM',
        500 => 'D',
        400 => 'CD',
        100 => 'C',
        90 => 'XC',
        50 => 'L',
        40 => 'XL',
        10 => 'X',
        9 => 'IX',
        5 => 'V',
        4 => 'IV',
        1 => 'I',
    ];

    $resultado = '';
    foreach ($mapa as $valor => $romano) {
        while ($numero >= $valor) {
            $resultado .= $romano;
            $numero -= $valor;
        }
    }

    return $resultado;
}

/** Convierte una fila de `reglamento_articulos` al formato público. */
function articuloReglamentoPublico(array $fila): array
{
    $capituloNumero = normalizarCapituloNumero($fila['capitulo_numero']);
    $capituloEntero = (int) $capituloNumero;

    return [
        'id' => (int) $fila['id'],
        'capitulo_numero' => $capituloNumero,
        'capituloNumero' => $capituloNumero,
        'capituloRomano' => enteroARomano($capituloEntero),
        'capituloTitulo' => (string) $fila['capitulo_titulo'],
        'numero' => (string) $fila['articulo_numero'],
        'denominacion' => (string) $fila['titulo'],
        'contenido' => (string) $fila['contenido'],
        'orden' => (int) $fila['orden'],
    ];
}

/** Agrupa artículos ya normalizados en la estructura que consume el lector. */
function capitulosReglamento(array $articulos): array
{
    $capitulos = [];
    $porNumero = [];

    foreach ($articulos as $articulo) {
        $numero = (string) $articulo['capitulo_numero'];

        if (!isset($porNumero[$numero])) {
            $indice = count($capitulos);
            $porNumero[$numero] = $indice;
            $capitulos[] = [
                'id' => (int) $numero > 0 ? (int) $numero : $indice + 1,
                'numero' => $numero,
                'numero_romano' => (string) $articulo['capituloRomano'],
                'titulo' => (string) $articulo['capituloTitulo'],
                'descripcion' => '',
                'articulos' => [],
            ];
        }

        $capitulos[$porNumero[$numero]]['articulos'][] = $articulo;
    }

    return $capitulos;
}

/**
 * Importa la semilla una sola vez, dentro de una transacción, cuando la tabla
 * está vacía. La semilla usa números romanos; aquí se normalizan a entero.
 */
function importarSemillaReglamento(): void
{
    $pdo = db();
    $total = (int) $pdo->query('SELECT COUNT(*) FROM `reglamento_articulos`')->fetchColumn();
    if ($total > 0) {
        return;
    }

    $ruta = __DIR__ . '/../data/reglamento_seed.json';
    $contenido = @file_get_contents($ruta);
    if ($contenido === false) {
        throw new RuntimeException('No se encontró la semilla del Reglamento Interno.');
    }

    $filas = json_decode($contenido, true);
    if (!is_array($filas) || $filas === []) {
        throw new RuntimeException('La semilla del Reglamento Interno no es válida.');
    }

    $pdo->beginTransaction();
    try {
        $total = (int) $pdo->query('SELECT COUNT(*) FROM `reglamento_articulos`')->fetchColumn();
        if ($total > 0) {
            $pdo->commit();
            return;
        }

        $stmt = $pdo->prepare(
            'INSERT INTO `reglamento_articulos`
                (`capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`)
             VALUES
                (:capitulo_numero, :capitulo_titulo, :articulo_numero, :titulo, :contenido, :orden)'
        );

        $orden = 0;
        foreach ($filas as $fila) {
            $capituloNumero = normalizarCapituloNumero($fila['capitulo_numero'] ?? '');
            if ($capituloNumero === '') {
                throw new RuntimeException('La semilla contiene un capítulo inválido.');
            }

            $stmt->execute([
                ':capitulo_numero' => $capituloNumero,
                ':capitulo_titulo' => (string) ($fila['capitulo_titulo'] ?? ''),
                ':articulo_numero' => (string) ($fila['articulo_numero'] ?? ''),
                ':titulo' => (string) ($fila['titulo'] ?? ''),
                ':contenido' => (string) ($fila['contenido'] ?? ''),
                ':orden' => (int) ($fila['orden'] ?? $orden++),
            ]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/** Migra filas antiguas con capítulos romanos a su entero limpio. */
function normalizarCapitulosExistentes(): void
{
    $pdo = db();
    $filas = $pdo->query('SELECT `id`, `capitulo_numero` FROM `reglamento_articulos`')->fetchAll();
    $cambios = [];

    foreach ($filas as $fila) {
        $actual = (string) $fila['capitulo_numero'];
        $normalizado = normalizarCapituloNumero($actual);
        if ($normalizado !== '' && $normalizado !== $actual) {
            $cambios[] = ['id' => (int) $fila['id'], 'numero' => $normalizado];
        }
    }

    if ($cambios === []) {
        return;
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'UPDATE `reglamento_articulos` SET `capitulo_numero` = :numero WHERE `id` = :id'
        );
        foreach ($cambios as $cambio) {
            $stmt->execute([':numero' => $cambio['numero'], ':id' => $cambio['id']]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Elimina duplicados exactos conservando el registro más antiguo (MIN(id)).
 * Se ejecuta automáticamente antes de leer el Reglamento.
 */
function limpiarDuplicadosReglamento(): void
{
    db()->exec(
        'DELETE r1
           FROM `reglamento_articulos` r1
           INNER JOIN `reglamento_articulos` r2
              ON r1.`capitulo_numero` = r2.`capitulo_numero`
             AND r1.`articulo_numero` = r2.`articulo_numero`
             AND r1.`titulo` = r2.`titulo`
             AND r1.`id` > r2.`id`'
    );
}

/** Deja la tabla lista antes de cualquier lectura. */
function prepararTablaReglamento(): void
{
    importarSemillaReglamento();
    normalizarCapitulosExistentes();
    limpiarDuplicadosReglamento();
}

/** Devuelve un artículo por id, o null si no existe. */
function buscarArticuloReglamento(int $id): ?array
{
    $stmt = db()->prepare(
        'SELECT `id`, `capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`
           FROM `reglamento_articulos` WHERE `id` = :id'
    );
    $stmt->execute([':id' => $id]);
    $fila = $stmt->fetch();
    return $fila === false ? null : $fila;
}

/** Valida y normaliza los campos editables enviados en el cuerpo. */
function validarCamposReglamento(array $body, bool $esCreacion): array
{
    $datos = [];

    if ($esCreacion || array_key_exists('capitulo_numero', $body) || array_key_exists('capituloNumero', $body)) {
        $numero = normalizarCapituloNumero($body['capitulo_numero'] ?? $body['capituloNumero'] ?? '');
        if ($numero === '') {
            jsonError('El número de capítulo debe ser un entero o un número romano válido.', 400);
        }
        $datos['capitulo_numero'] = $numero;
    }

    if ($esCreacion || array_key_exists('capitulo_titulo', $body) || array_key_exists('capituloTitulo', $body)) {
        $titulo = textoLimpio($body['capitulo_titulo'] ?? $body['capituloTitulo'] ?? '', 255);
        if ($titulo === '') {
            jsonError('El título del capítulo es obligatorio.', 400);
        }
        $datos['capitulo_titulo'] = $titulo;
    }

    if ($esCreacion || array_key_exists('articulo_numero', $body) || array_key_exists('numero', $body)) {
        $numero = textoLimpio($body['articulo_numero'] ?? $body['numero'] ?? '', 20);
        if ($numero === '') {
            jsonError('El número de artículo es obligatorio.', 400);
        }
        $datos['articulo_numero'] = $numero;
    }

    if ($esCreacion || array_key_exists('titulo', $body) || array_key_exists('denominacion', $body)) {
        $titulo = textoLimpio($body['titulo'] ?? $body['denominacion'] ?? '', 255);
        if ($titulo === '') {
            jsonError('El título del artículo es obligatorio.', 400);
        }
        $datos['titulo'] = $titulo;
    }

    if ($esCreacion || array_key_exists('contenido', $body)) {
        $contenido = textoLimpio($body['contenido'] ?? '', 60000);
        if ($contenido === '') {
            jsonError('El contenido del artículo es obligatorio.', 400);
        }
        $datos['contenido'] = $contenido;
    }

    if (array_key_exists('orden', $body)) {
        $datos['orden'] = max(0, (int) $body['orden']);
    }

    return $datos;
}

/* -------------------------------------------------------------------------- */
/* GET — lectura pública                                                       */
/* -------------------------------------------------------------------------- */

if ($metodo === 'GET') {
    try {
        prepararTablaReglamento();

        $filas = db()->query(
            'SELECT `id`, `capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`
               FROM `reglamento_articulos`
              ORDER BY CAST(`capitulo_numero` AS UNSIGNED) ASC, `orden` ASC, `id` ASC'
        )->fetchAll();
    } catch (Throwable $e) {
        error_log('reglamento GET: ' . $e->getMessage());
        jsonError('No se pudo cargar el Reglamento Interno.', 500);
    }

    $articulos = [];
    foreach ($filas as $fila) {
        $articulos[] = articuloReglamentoPublico($fila);
    }

    jsonResponse([
        'ok' => true,
        'articulos' => $articulos,
        'capitulos' => capitulosReglamento($articulos),
        'totalArticulos' => count($articulos),
    ]);
}

/* -------------------------------------------------------------------------- */
/* POST / PUT / DELETE — sólo Administrador                                    */
/* -------------------------------------------------------------------------- */

$administrador = exigirRol([ROL_ADMIN]);

/* ---------------------------- POST: crear -------------------------------- */
if ($metodo === 'POST') {
    $body = leerBodyJson();
    $datos = validarCamposReglamento($body, true);

    if (!isset($datos['orden'])) {
        $datos['orden'] = (int) db()->query('SELECT COALESCE(MAX(`orden`), -1) + 1 FROM `reglamento_articulos`')->fetchColumn();
    }

    try {
        $stmt = db()->prepare(
            'INSERT INTO `reglamento_articulos`
                (`capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`)
             VALUES
                (:capitulo_numero, :capitulo_titulo, :articulo_numero, :titulo, :contenido, :orden)'
        );
        $stmt->execute($datos);
        $id = (int) db()->lastInsertId();
    } catch (Throwable $e) {
        error_log('reglamento POST: ' . $e->getMessage());
        jsonError('No se pudo crear el artículo del Reglamento.', 500);
    }

    $creado = buscarArticuloReglamento($id);

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'record.created',
        'status' => 'success',
        'resource' => 'Reglamento Interno — Artículo ' . $id,
        'actor' => auditActorDeUsuario($administrador),
        'changes' => [
            'before' => null,
            'after' => [
                'id' => $id,
                'capitulo' => $datos['capitulo_numero'] ?? null,
                'articulo' => $datos['articulo_numero'] ?? null,
                'titulo' => $datos['titulo'] ?? null,
            ],
        ],
    ]);

    jsonResponse([
        'ok' => true,
        'articulo' => articuloReglamentoPublico($creado ?? []),
        'mensaje' => 'Artículo creado correctamente.',
    ], 201);
}

/* ---------------------------- PUT: editar -------------------------------- */
if ($metodo === 'PUT') {
    $body = leerBodyJson();
    $id = (int) ($body['id'] ?? 0);
    if ($id <= 0) {
        jsonError('Debe indicar el `id` del artículo.', 400);
    }

    $datos = validarCamposReglamento($body, false);
    if ($datos === []) {
        jsonError('No se enviaron campos para actualizar.', 400);
    }

    $anterior = buscarArticuloReglamento($id);
    if ($anterior === null) {
        jsonError('El artículo indicado no existe.', 404);
    }

    try {
        $sets = [];
        $valores = [':id' => $id];
        foreach ($datos as $campo => $valor) {
            $sets[] = '`' . $campo . '` = :' . $campo;
            $valores[':' . $campo] = $valor;
        }
        $stmt = db()->prepare(
            'UPDATE `reglamento_articulos` SET ' . implode(', ', $sets) . ' WHERE `id` = :id'
        );
        $stmt->execute($valores);
    } catch (Throwable $e) {
        error_log('reglamento PUT: ' . $e->getMessage());
        jsonError('No se pudo actualizar el artículo del Reglamento.', 500);
    }

    $actualizado = buscarArticuloReglamento($id);
    if ($actualizado === null) {
        jsonError('El artículo indicado no existe.', 404);
    }

    auditRegistrar([
        'category' => AUDIT_CATEGORIA_APLICACION,
        'action' => 'record.updated',
        'status' => 'success',
        'resource' => 'Reglamento Interno — Artículo ' . $id,
        'actor' => auditActorDeUsuario($administrador),
        'changes' => [
            'before' => [
                'capitulo' => $anterior['capitulo_numero'] ?? null,
                'articulo' => $anterior['articulo_numero'] ?? null,
                'titulo' => $anterior['titulo'] ?? null,
            ],
            'after' => [
                'capitulo' => $actualizado['capitulo_numero'] ?? null,
                'articulo' => $actualizado['articulo_numero'] ?? null,
                'titulo' => $actualizado['titulo'] ?? null,
            ],
        ],
    ]);

    jsonResponse([
        'ok' => true,
        'articulo' => articuloReglamentoPublico($actualizado),
        'mensaje' => 'Artículo actualizado correctamente.',
    ]);
}

/* ---------------------------- DELETE: eliminar --------------------------- */
$body = cuerpoJsonOpcional();
$id = (int) ($_GET['id'] ?? ($body['id'] ?? 0));
if ($id <= 0) {
    jsonError('Debe indicar el `id` del artículo a eliminar.', 400);
}

try {
    $eliminado = buscarArticuloReglamento($id);
    db()->prepare('DELETE FROM `reglamento_articulos` WHERE `id` = :id')->execute([':id' => $id]);
} catch (Throwable $e) {
    error_log('reglamento DELETE: ' . $e->getMessage());
    jsonError('No se pudo eliminar el artículo del Reglamento.', 500);
}

auditRegistrar([
    'category' => AUDIT_CATEGORIA_APLICACION,
    'action' => 'record.deleted',
    'status' => 'success',
    'resource' => 'Reglamento Interno — Artículo ' . $id,
    'actor' => auditActorDeUsuario($administrador),
    'changes' => [
        'before' => $eliminado === null ? null : [
            'id' => $id,
            'capitulo' => $eliminado['capitulo_numero'] ?? null,
            'articulo' => $eliminado['articulo_numero'] ?? null,
            'titulo' => $eliminado['titulo'] ?? null,
        ],
        'after' => null,
    ],
]);

jsonResponse([
    'ok' => true,
    'eliminado' => true,
    'id' => $id,
    'mensaje' => 'Artículo eliminado correctamente.',
]);

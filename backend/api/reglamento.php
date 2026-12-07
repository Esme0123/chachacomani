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

enviarCors();
manejarPreflight();

$metodo = metodoHttp();
if (!in_array($metodo, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    jsonError('Método no permitido. Use GET, POST, PUT o DELETE.', 405);
}

/** Convierte una fila de `reglamento_articulos` al formato público. */
function articuloReglamentoPublico(array $fila): array
{
    return [
        'id' => (int) $fila['id'],
        'capituloNumero' => (string) $fila['capitulo_numero'],
        'capituloTitulo' => (string) $fila['capitulo_titulo'],
        'numero' => (string) $fila['articulo_numero'],
        'denominacion' => (string) $fila['titulo'],
        'contenido' => (string) $fila['contenido'],
        'orden' => (int) $fila['orden'],
    ];
}

/** Agrupa las filas en la estructura que consume NormativaReaderView. */
function capitulosReglamento(array $filas): array
{
    $capitulos = [];
    $porNumero = [];

    foreach ($filas as $fila) {
        $numeroRomano = (string) $fila['capitulo_numero'];

        if (!isset($porNumero[$numeroRomano])) {
            $indice = count($capitulos);
            $porNumero[$numeroRomano] = $indice;
            $capitulos[] = [
                'id' => $indice + 1,
                'numero' => $indice + 1,
                'numero_romano' => $numeroRomano,
                'titulo' => (string) $fila['capitulo_titulo'],
                'descripcion' => '',
                'articulos' => [],
            ];
        }

        $capitulos[$porNumero[$numeroRomano]]['articulos'][] = [
            'id' => (int) $fila['id'],
            'numero' => (string) $fila['articulo_numero'],
            'denominacion' => (string) $fila['titulo'],
            'contenido' => (string) $fila['contenido'],
            'capituloNumero' => $numeroRomano,
            'capituloTitulo' => (string) $fila['capitulo_titulo'],
            'orden' => (int) $fila['orden'],
        ];
    }

    return $capitulos;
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
        $numero = textoLimpio($body['capitulo_numero'] ?? $body['capituloNumero'] ?? '', 20);
        if ($numero === '') {
            jsonError('El número de capítulo es obligatorio.', 400);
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
    $filas = db()->query(
        'SELECT `id`, `capitulo_numero`, `capitulo_titulo`, `articulo_numero`, `titulo`, `contenido`, `orden`
           FROM `reglamento_articulos`
          ORDER BY `orden` ASC, `id` ASC'
    )->fetchAll();

    $capitulos = capitulosReglamento($filas);
    $totalArticulos = 0;
    foreach ($capitulos as $capitulo) {
        $totalArticulos += count($capitulo['articulos']);
    }

    jsonResponse([
        'ok' => true,
        'capitulos' => $capitulos,
        'totalArticulos' => $totalArticulos,
    ]);
}

/* -------------------------------------------------------------------------- */
/* POST / PUT / DELETE — sólo Administrador                                    */
/* -------------------------------------------------------------------------- */

exigirRol([ROL_ADMIN]);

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

    jsonResponse([
        'ok' => true,
        'articulo' => articuloReglamentoPublico(buscarArticuloReglamento($id) ?? []),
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

    if (buscarArticuloReglamento($id) === null) {
        jsonError('El artículo indicado no existe.', 404);
    }

    $datos = validarCamposReglamento($body, false);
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
            'UPDATE `reglamento_articulos` SET ' . implode(', ', $sets) . ' WHERE `id` = :id'
        );
        $stmt->execute($valores);
    } catch (Throwable $e) {
        error_log('reglamento PUT: ' . $e->getMessage());
        jsonError('No se pudo actualizar el artículo del Reglamento.', 500);
    }

    jsonResponse([
        'ok' => true,
        'articulo' => articuloReglamentoPublico(buscarArticuloReglamento($id) ?? []),
        'mensaje' => 'Artículo actualizado correctamente.',
    ]);
}

/* ---------------------------- DELETE: eliminar --------------------------- */
$body = cuerpoJsonOpcional();
$id = (int) ($_GET['id'] ?? ($body['id'] ?? 0));
if ($id <= 0) {
    jsonError('Debe indicar el `id` del artículo a eliminar.', 400);
}

if (buscarArticuloReglamento($id) === null) {
    jsonError('El artículo indicado no existe.', 404);
}

try {
    db()->prepare('DELETE FROM `reglamento_articulos` WHERE `id` = :id')->execute([':id' => $id]);
} catch (Throwable $e) {
    error_log('reglamento DELETE: ' . $e->getMessage());
    jsonError('No se pudo eliminar el artículo del Reglamento.', 500);
}

jsonResponse([
    'ok' => true,
    'mensaje' => 'Artículo eliminado correctamente.',
]);

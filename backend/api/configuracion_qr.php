<?php
/**
 * ============================================================================
 *  CONFIGURACIÓN DEL QR DE COBRO — Cooperativa Minera Nevado Chachacomani R.L.
 * ============================================================================
 *  GET  /backend/api/configuracion_qr.php
 *       Devuelve la URL vigente del QR oficial y los datos de la cuenta
 *       bancaria (Banco, N° de cuenta, Titular y teléfono de Tesorería).
 *       Es de lectura pública para que cualquier modal de pago pueda mostrar
 *       el QR aunque el socio no tenga sesión iniciada.
 *
 *  POST /backend/api/configuracion_qr.php
 *       Exclusivo del rol `admin`. Acepta multipart/form-data (para subir la
 *       imagen del QR en JPG, PNG o WEBP) o JSON (para editar sólo los datos
 *       de la cuenta). Guarda la imagen en `backend/uploads/qr/` y persiste:
 *         · `qr_cobro_url`     -> URL pública de la imagen.
 *         · `qr_datos_cuenta`  -> JSON con los datos bancarios.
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
if (!in_array($metodo, ['GET', 'POST'], true)) {
    jsonError('Método no permitido. Use GET o POST.', 405);
}

const CLAVE_QR_URL = 'qr_cobro_url';
const CLAVE_QR_DATOS = 'qr_datos_cuenta';
const CLAVE_QR_TIPO_CUENTA = 'qr_tipo_cuenta';
const TAMANO_MAXIMO_QR = 4 * 1024 * 1024; // 4 MB

/** Devuelve el valor de una clave de `configuraciones`, o null si no existe. */
function leerConfiguracionQr(string $clave): ?string
{
    try {
        $stmt = db()->prepare('SELECT `valor` FROM `configuraciones` WHERE `clave` = :clave');
        $stmt->execute([':clave' => $clave]);
        $valor = $stmt->fetchColumn();
        return $valor === false ? null : (string) $valor;
    } catch (Throwable $e) {
        error_log('configuracion_qr (lectura): ' . $e->getMessage());
        return null;
    }
}

/** Datos bancarios por defecto cuando aún no se configuró nada. */
function datosCuentaVacios(): array
{
    return [
        'banco' => '',
        'numeroCuenta' => '',
        'titular' => '',
        'telefono' => '',
        'tipoCuenta' => '',
    ];
}

/** Convierte el JSON almacenado en un arreglo de datos bancarios. */
function datosCuentaDesdeTexto(?string $texto): array
{
    $datos = datosCuentaVacios();
    if ($texto === null || trim($texto) === '') {
        return $datos;
    }

    $json = json_decode($texto, true);
    if (is_array($json)) {
        $datos['banco'] = (string) ($json['banco'] ?? '');
        $datos['numeroCuenta'] = (string) ($json['numeroCuenta'] ?? ($json['numero_cuenta'] ?? ''));
        $datos['titular'] = (string) ($json['titular'] ?? '');
        $datos['telefono'] = (string) ($json['telefono'] ?? '');
        $datos['tipoCuenta'] = (string) ($json['tipoCuenta'] ?? ($json['tipo_cuenta'] ?? ''));
    }
    return $datos;
}

/** Valida y normaliza el tipo de cuenta bancaria ('ahorro'|'corriente'). */
function tipoCuentaValido(string $tipo): string
{
    $tipo = strtolower(trim($tipo));
    return in_array($tipo, ['ahorro', 'corriente'], true) ? $tipo : '';
}

/** Respuesta pública con el estado actual de la configuración. */
function configuracionQrPublica(): array
{
    $url = leerConfiguracionQr(CLAVE_QR_URL);
    $datos = datosCuentaDesdeTexto(leerConfiguracionQr(CLAVE_QR_DATOS));
    $datos['tipoCuenta'] = tipoCuentaValido((string) (leerConfiguracionQr(CLAVE_QR_TIPO_CUENTA) ?? ''));
    return [
        'ok' => true,
        'qrCobroUrl' => ($url !== null && trim($url) !== '') ? $url : null,
        'datosCuenta' => $datos,
    ];
}

/** Inserta o actualiza una clave de `configuraciones`. */
function guardarConfiguracionQr(string $clave, string $valor, int $usuarioId): void
{
    db()->prepare(
        'INSERT INTO `configuraciones` (`clave`, `valor`, `actualizado_por`)
         VALUES (:clave, :valor, :usuario)
         ON DUPLICATE KEY UPDATE `valor` = VALUES(`valor`), `actualizado_por` = VALUES(`actualizado_por`)'
    )->execute([
        ':clave' => $clave,
        ':valor' => $valor,
        ':usuario' => $usuarioId,
    ]);
}

/** URL absoluta del archivo del QR recién guardado (compatible dev/GoDaddy). */
function urlArchivoQr(string $nombre): string
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
    $script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? '/api/configuracion_qr.php'));
    $base = rtrim(str_replace('\\', '/', dirname(dirname($script))), '/');
    return ($https ? 'https' : 'http') . '://' . $host . $base
        . '/uploads/qr/' . rawurlencode($nombre);
}

/**
 * Guarda la imagen del QR en `backend/uploads/qr/` y devuelve su URL.
 * @param array $archivo Elemento de $_FILES.
 */
function guardarImagenQr(array $archivo): string
{
    $error = $archivo['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_NO_FILE) {
        jsonError('No se recibió ninguna imagen de QR.', 400);
    }
    if ($error !== UPLOAD_ERR_OK) {
        jsonError('No se pudo subir la imagen del QR. Intente nuevamente.', 400);
    }

    $tamano = (int) ($archivo['size'] ?? 0);
    if ($tamano <= 0 || $tamano > TAMANO_MAXIMO_QR) {
        jsonError('La imagen del QR no debe superar los 4 MB.', 400);
    }

    $mime = '';
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo !== false) {
            $mime = (string) finfo_file($finfo, (string) $archivo['tmp_name']);
            finfo_close($finfo);
        }
    }
    if ($mime === '') {
        $porExtension = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
        ];
        $ext = strtolower(pathinfo((string) ($archivo['name'] ?? ''), PATHINFO_EXTENSION));
        $mime = $porExtension[$ext] ?? '';
    }

    $extensiones = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
    if (!isset($extensiones[$mime])) {
        jsonError('Formato no admitido. Suba una imagen JPG, PNG o WEBP.', 400);
    }

    $directorio = dirname(__DIR__) . '/uploads/qr';
    if (!is_dir($directorio) && !mkdir($directorio, 0755, true) && !is_dir($directorio)) {
        error_log('configuracion_qr: no se pudo crear ' . $directorio);
        jsonError('No se pudo preparar el directorio de almacenamiento del QR.', 500);
    }

    $nombre = 'qr_' . time() . '_' . bin2hex(random_bytes(6)) . '.' . $extensiones[$mime];
    $destino = $directorio . '/' . $nombre;
    if (!move_uploaded_file((string) $archivo['tmp_name'], $destino)) {
        error_log('configuracion_qr: no se pudo mover a ' . $destino);
        jsonError('No se pudo guardar la imagen del QR.', 500);
    }

    return urlArchivoQr($nombre);
}

/* -------------------------------------------------------------------------- */
/* GET — lectura pública                                                       */
/* -------------------------------------------------------------------------- */

if ($metodo === 'GET') {
    jsonResponse(configuracionQrPublica());
}

/* -------------------------------------------------------------------------- */
/* POST — sólo Administrador                                                   */
/* -------------------------------------------------------------------------- */

$admin = exigirRol([ROL_ADMIN]);

$esMultipart = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') !== false
    || !empty($_FILES);

if ($esMultipart) {
    $body = $_POST;
} else {
    $body = cuerpoJsonOpcional();
    if ($body === []) {
        jsonError('Se esperaba un cuerpo JSON o multipart/form-data.', 400);
    }
}

$tieneDatosCuenta = array_key_exists('banco', $body)
    || array_key_exists('numero_cuenta', $body)
    || array_key_exists('numeroCuenta', $body)
    || array_key_exists('titular', $body)
    || array_key_exists('telefono', $body)
    || array_key_exists('tipo_cuenta', $body)
    || array_key_exists('tipoCuenta', $body);

$archivo = $_FILES['qr'] ?? ($_FILES['imagen'] ?? ($_FILES['archivo'] ?? null));
if (is_array($archivo) && ($archivo['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
    $archivo = null;
}
if (!is_array($archivo) && !$tieneDatosCuenta) {
    jsonError('Adjunte una imagen de QR o envíe los datos de la cuenta bancaria.', 400);
}

$datosActuales = datosCuentaDesdeTexto(leerConfiguracionQr(CLAVE_QR_DATOS));
$tipoCuentaActual = tipoCuentaValido((string) (leerConfiguracionQr(CLAVE_QR_TIPO_CUENTA) ?? ''));
$tipoCuenta = $tieneDatosCuenta
    ? tipoCuentaValido((string) ($body['tipo_cuenta'] ?? ($body['tipoCuenta'] ?? $tipoCuentaActual)))
    : $tipoCuentaActual;
$datosCuenta = [
    'banco' => $tieneDatosCuenta
        ? textoLimpio($body['banco'] ?? $datosActuales['banco'], 60)
        : $datosActuales['banco'],
    'numeroCuenta' => $tieneDatosCuenta
        ? textoLimpio($body['numero_cuenta'] ?? ($body['numeroCuenta'] ?? $datosActuales['numeroCuenta']), 40)
        : $datosActuales['numeroCuenta'],
    'titular' => $tieneDatosCuenta
        ? textoLimpio($body['titular'] ?? $datosActuales['titular'], 80)
        : $datosActuales['titular'],
    'telefono' => $tieneDatosCuenta
        ? textoLimpio($body['telefono'] ?? $datosActuales['telefono'], 30)
        : $datosActuales['telefono'],
];

$jsonDatos = json_encode($datosCuenta, JSON_UNESCAPED_UNICODE);
if ($jsonDatos === false) {
    jsonError('No se pudieron serializar los datos de la cuenta.', 400);
}
if (strlen($jsonDatos) > 255) {
    jsonError('Los datos de la cuenta son demasiado largos; reduzca el nombre del titular o del banco.', 400);
}

$urlQr = null;
if (is_array($archivo)) {
    $urlQr = guardarImagenQr($archivo);
}

$pdo = db();
try {
    $pdo->beginTransaction();
    guardarConfiguracionQr(CLAVE_QR_DATOS, $jsonDatos, (int) $admin['id']);
    if ($tieneDatosCuenta) {
        guardarConfiguracionQr(CLAVE_QR_TIPO_CUENTA, $tipoCuenta, (int) $admin['id']);
    }
    if ($urlQr !== null) {
        guardarConfiguracionQr(CLAVE_QR_URL, $urlQr, (int) $admin['id']);
    }
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('configuracion_qr (guardar): ' . $e->getMessage());
    jsonError('No se pudo guardar la configuración del QR.', 500);
}

$configuracion = configuracionQrPublica();
$configuracion['mensaje'] = $urlQr !== null
    ? 'Imagen del QR y datos de la cuenta actualizados.'
    : 'Datos de la cuenta bancaria actualizados.';

auditRegistrar([
    'category' => AUDIT_CATEGORIA_APLICACION,
    'action' => 'config.system.updated',
    'status' => 'success',
    'resource' => 'Configuración QR / Pagos',
    'actor' => auditActorDeUsuario($admin),
    'changes' => [
        'before' => [
            'banco' => (string) ($datosActuales['banco'] ?? ''),
            'tipoCuenta' => $tipoCuentaActual,
            'qrUrl' => leerConfiguracionQr(CLAVE_QR_URL),
        ],
        'after' => [
            'banco' => (string) ($datosCuenta['banco'] ?? ''),
            'tipoCuenta' => $tipoCuenta,
            'qrUrl' => $configuracion['qrCobroUrl'] ?? null,
        ],
    ],
]);

jsonResponse($configuracion);

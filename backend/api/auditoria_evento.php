<?php
/**
 * ============================================================================
 *  POST /api/auditoria/evento
 * ============================================================================
 *  Ingesta de eventos de APLICACIÓN generados por la interacción real del
 *  usuario (lectura de normativa, TTS, búsquedas, altas/bajas de registros y
 *  cambios de configuración).
 *
 *  · Exige sesión válida: el actor SIEMPRE se resuelve en el servidor a partir
 *    del token Bearer; el cliente no puede falsificar id, rol ni IP.
 *  · Los eventos de SEGURIDAD solo pueden originarse aquí para
 *    `audit.report.exported` (y únicamente si el actor es OSI). El resto de
 *    acciones de seguridad las emite el propio backend.
 *  · `audit.access.denied` NUNCA se acepta desde el cliente: lo registra el
 *    backend al bloquear un acceso.
 *  · Solo INSERT: no hay endpoints de actualización ni borrado.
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

if (metodoHttp() !== 'POST') {
    header('Allow: POST, OPTIONS');
    jsonError('Método no permitido. Use POST.', 405);
}

$usuario = exigirUsuario();

$body = leerBodyJson();

$categoria = strtolower(trim((string) ($body['category'] ?? ($body['categoria'] ?? ''))));
$accion = strtolower(trim((string) ($body['action'] ?? ($body['accion'] ?? ''))));
$estado = strtolower(trim((string) ($body['status'] ?? ($body['estado'] ?? 'success'))));
$recurso = (string) ($body['resource'] ?? ($body['recurso'] ?? ''));
$cambios = $body['changes'] ?? ($body['cambios'] ?? null);

if (!in_array($categoria, AUDIT_CATEGORIAS, true)) {
    jsonError('Categoría de auditoría no válida. Use "security" o "application".', 400);
}
if (!auditAccionValida($categoria, $accion)) {
    jsonError('Acción de auditoría no válida para la categoría indicada.', 400);
}
if (!in_array($estado, AUDIT_ESTADOS, true)) {
    jsonError('Estado de auditoría no válido. Use success, failure o denied.', 400);
}

$esOsi = (string) $usuario['rol'] === ROL_OSI;

if ($categoria === AUDIT_CATEGORIA_SEGURIDAD) {
    if ($accion === 'audit.access.denied') {
        jsonError('Los intentos de acceso denegado los registra automáticamente el servidor.', 403);
    }
    if ($accion !== 'audit.report.exported') {
        jsonError('Los eventos de seguridad solo pueden originarse en el servidor.', 403);
    }
    if (!$esOsi) {
        auditRegistrarAccesoDenegado($usuario, 'Exportación de reportes de auditoría', [
            'metodo' => metodoHttp(),
            'ruta' => '/api/auditoria/evento',
        ]);
        jsonError('Solo el Oficial de Seguridad de la Información (OSI) puede exportar auditoría.', 403);
    }
}

if (is_string($cambios)) {
    $decodificado = json_decode($cambios, true);
    $cambios = is_array($decodificado) ? $decodificado : null;
}

$registro = auditRegistrar([
    'category' => $categoria,
    'action' => $accion,
    'status' => $estado,
    'resource' => $recurso,
    'changes' => $cambios,
    'actor' => auditActorDeUsuario($usuario),
]);

if ($registro === null) {
    jsonError('No se pudo registrar el evento de auditoría. Verifique que la migración esté aplicada.', 500);
}

jsonResponse([
    'ok' => true,
    'log' => $registro,
    'mensaje' => 'Evento de auditoría registrado.',
], 201);

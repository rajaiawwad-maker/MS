<?php
require_once __DIR__ . '/../../../config.php';

// The API is served from /api/v1 (or /api), so config.php's SITE_URL points at this
// folder. Derive the public site root so links to confirm.php / invoice.php are valid.
if (!defined('SITE_ROOT_URL')) {
    $apiScriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/v1/index.php'));
    $apiScriptDir = preg_replace('#/api(?:/v\d+)?$#', '', $apiScriptDir);
    $apiSecure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443);
    define('SITE_ROOT_URL', rtrim(($apiSecure ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? 'localhost') . $apiScriptDir, '/'));
}

define('API_ROOT', __DIR__ . '/..');
require_once API_ROOT . '/includes/response.php';
require_once API_ROOT . '/includes/auth.php';
require_once API_ROOT . '/includes/pagination.php';
require_once API_ROOT . '/includes/validation.php';
require_once API_ROOT . '/includes/routes.php';

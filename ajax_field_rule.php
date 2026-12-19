<?php
require_once __DIR__ . '/config.php';
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

$out = ['ok' => false];

// Only administrators / users who can manage settings may read or change field rules.
if (!isLoggedIn()) { http_response_code(401); $out['error'] = 'auth'; echo json_encode($out); exit; }
if (!hasPermission('manage_settings')) { http_response_code(403); $out['error'] = 'forbidden'; echo json_encode($out); exit; }

$page = trim($_GET['page'] ?? $_POST['page'] ?? '');
if ($page === '' || strlen($page) > 64 || !preg_match('/^[A-Za-z0-9_\-]+$/', $page)) {
    $out['error'] = 'bad_page';
    echo json_encode($out);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    if (!validate_csrf(false)) { http_response_code(403); $out['error'] = 'csrf'; echo json_encode($out); exit; }

    $field = trim($_POST['field'] ?? '');
    if ($field === '' || strlen($field) > 150 || !preg_match('/^[A-Za-z0-9_\[\]\-]+$/', $field)) {
        $out['error'] = 'bad_field';
        echo json_encode($out);
        exit;
    }
    $required = !empty($_POST['required']) ? 1 : 0;

    ensureFieldRulesTable();
    try {
        $stmt = $conn->prepare("INSERT INTO field_rules (page, field_name, is_required, updated_by)
            VALUES (?,?,?,?)
            ON DUPLICATE KEY UPDATE is_required = VALUES(is_required), updated_by = VALUES(updated_by), updated_at = NOW()");
        $stmt->execute([$page, $field, $required, $_SESSION['user_id'] ?? null]);
        $out = ['ok' => true, 'required' => (bool)$required];
    } catch (Throwable $e) {
        error_log('ajax_field_rule save failed: ' . $e->getMessage());
        $out['error'] = 'save_failed';
    }
    // Audit logging must never turn a successful save into an error response.
    if (!empty($out['ok'])) {
        try {
            auditLog('update', 'FieldRule', null, null, ['page' => $page, 'field' => $field, 'required' => $required]);
        } catch (Throwable $e) {
            error_log('ajax_field_rule audit failed: ' . $e->getMessage());
        }
    }
    echo json_encode($out);
    exit;
}

// GET → list the fields currently flagged required on this page.
$required = [];
foreach (fieldRules($page) as $field => $isRequired) {
    if ($isRequired) $required[] = $field;
}
echo json_encode(['ok' => true, 'required' => $required]);

<?php
function e($string) {
    return htmlspecialchars((string)$string, ENT_QUOTES, 'UTF-8');
}

function redirect($url) {
    header('Location: ' . $url);
    exit;
}

function formatMoney($amount) {
    $symbol = (function_exists('getSetting') ? getSetting('currency_symbol', '') : '');
    if ($symbol === '' && defined('CURRENCY_SYMBOL')) $symbol = CURRENCY_SYMBOL;
    if ($symbol === '') $symbol = 'JOD';
    return $symbol . ' ' . number_format((float)$amount, 2);
}

function formatDate($date, $format = null) {
    if (!$date || $date === '0000-00-00') return '';
    $f = $format ?? (defined('DATE_FORMAT') ? DATE_FORMAT : 'd/m/Y');
    $ts = is_numeric($date) ? $date : strtotime($date);
    return date($f, $ts);
}

function formatDateTime($datetime, $format = null) {
    if (!$datetime || $datetime === '0000-00-00 00:00:00') return '';
    $f = $format ?? (defined('DATETIME_FORMAT') ? DATETIME_FORMAT : 'd/m/Y H:i');
    $ts = is_numeric($datetime) ? $datetime : strtotime($datetime);
    return date($f, $ts);
}

function isLoggedIn() {
    return isset($_SESSION['user_id']) && !empty($_SESSION['user_id']);
}

function currentUser() {
    global $conn;
    if (!isLoggedIn()) return null;
    static $user = null;
    if ($user === null && $conn) {
        $stmt = $conn->prepare('SELECT u.*, r.name as role_name FROM users u LEFT JOIN roles r ON u.role_id = r.id WHERE u.id = ?');
        $stmt->execute([$_SESSION['user_id']]);
        $user = $stmt->fetch();
    }
    return $user;
}

function hasPermission($permName) {
    global $conn;
    if (!isLoggedIn()) return false;
    $user = currentUser();
    if (!$user) return false;
    if ($user['role_name'] === 'Administrator') return true;
    static $perms = null;
    if ($perms === null && $conn) {
        $stmt = $conn->prepare('SELECT p.permission_name FROM permissions p
            INNER JOIN role_permissions rp ON rp.permission_id = p.id
            WHERE rp.role_id = ?');
        $stmt->execute([$user['role_id']]);
        $perms = array_column($stmt->fetchAll(), 'permission_name');
    }
    return is_array($perms) && in_array($permName, $perms);
}

function requirePermission($permName, $redirect = true) {
    if (!isLoggedIn()) {
        redirect(SITE_URL . '/login.php');
    }
    if (!hasPermission($permName)) {
        if ($redirect) {
            $_SESSION['error'] = 'You do not have permission to access this page.';
            redirect(SITE_URL . '/index.php');
        }
        return false;
    }
    return true;
}

function setFlash($type, $message) {
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function getFlash() {
    if (isset($_SESSION['flash'])) {
        $flash = $_SESSION['flash'];
        unset($_SESSION['flash']);
        return $flash;
    }
    return null;
}

function flashMessages() {
    $flash = getFlash();
    if (!$flash) return '';
    $class = $flash['type'] === 'success' ? 'alert-success' : ($flash['type'] === 'error' ? 'alert-danger' : 'alert-info');
    return '<div class="alert ' . $class . ' alert-dismissible fade show" role="alert">
        <button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        ' . e($flash['message']) . '
    </div>';
}

function sanitizePhone($phone, $countryCode = '966') {
    $phone = preg_replace('/[^0-9]/', '', $phone);
    if (strpos($phone, '00') === 0) $phone = substr($phone, 2);
    elseif (strpos($phone, '+') === 0) $phone = substr($phone, 1);
    if (strlen($phone) <= 10 && strpos($phone, '0') === 0) $phone = $countryCode . substr($phone, 1);
    if (strlen($phone) <= 9) $phone = $countryCode . $phone;
    return $phone;
}

function generateToken($length = 32) {
    return bin2hex(random_bytes($length / 2));
}

function generateBookingNumber() {
    global $conn;
    $default = defined('BOOKING_PREFIX') ? BOOKING_PREFIX : 'BK';
    $prefix = getSetting('booking_prefix', $default);
    if ($prefix === '') $prefix = $default;
    $year = date('Y');
    $month = date('m');
    $sql = "SELECT MAX(CAST(SUBSTRING(booking_number, LENGTH(?) + 7) AS UNSIGNED)) as max_num
            FROM bookings WHERE booking_number LIKE ?";
    $stmt = $conn->prepare($sql);
    $like = $prefix . $year . $month . '%';
    $stmt->execute([$prefix, $like]);
    $row = $stmt->fetch();
    $num = intval($row['max_num']) + 1;
    return $prefix . $year . $month . str_pad($num, 4, '0', STR_PAD_LEFT);
}

function loadSystemSettings() {
    global $conn;
    if (!$conn) return;
    static $loaded = false;
    if ($loaded) return;
    try {
        $stmt = $conn->query("SELECT setting_key, setting_value FROM system_settings");
        $settings = $stmt->fetchAll();
        foreach ($settings as $s) {
            if (!defined('SYS_' . strtoupper($s['setting_key']))) {
                define('SYS_' . strtoupper($s['setting_key']), $s['setting_value']);
            }
        }
        $loaded = true;
    } catch (Exception $e) {}
}

function getSetting($key, $default = '') {
    $c = 'SYS_' . strtoupper($key);
    return defined($c) ? constant($c) : $default;
}

function auditLog($action, $entityType, $entityId = null, $oldValue = null, $newValue = null) {
    global $conn;
    if (!isLoggedIn()) return;
    $userId = $_SESSION['user_id'];
    $ip = $_SERVER['REMOTE_ADDR'] ?? null;
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? null;
    $stmt = $conn->prepare("INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value, ip_address, user_agent) VALUES (?,?,?,?,?,?,?,?)");
    $stmt->execute([
        $userId, $action, $entityType, $entityId,
        $oldValue ? json_encode($oldValue, JSON_UNESCAPED_UNICODE) : null,
        $newValue ? json_encode($newValue, JSON_UNESCAPED_UNICODE) : null,
        $ip, $ua
    ]);
}

function getBookedQuantity($itemTypeId, $dateFrom, $dateTo, $excludeBookingId = null) {
    global $conn;
    $reserveStatuses = ['Quotation', 'Confirmed', 'Change Requested', 'Event Completed', 'Closed'];
    $placeholders = implode(',', array_fill(0, count($reserveStatuses), '?'));
    $sql = "SELECT COALESCE(SUM(bi.quantity), 0) as booked
            FROM booking_items bi
            INNER JOIN bookings b ON bi.booking_id = b.id
            WHERE bi.item_type_id = ?
            AND b.status IN ($placeholders)
            AND b.date_from <= ? AND b.date_to >= ?
            AND b.status != 'Canceled'";
    $params = array_merge([$itemTypeId], $reserveStatuses, [$dateTo, $dateFrom]);
    if ($excludeBookingId) {
        $sql .= " AND b.id != ?";
        $params[] = $excludeBookingId;
    }
    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();
    return (int)($row['booked'] ?? 0);
}

function getAvailableQuantity($itemTypeId, $dateFrom, $dateTo, $excludeBookingId = null) {
    global $conn;
    $stmt = $conn->prepare("SELECT quantity FROM item_types WHERE id = ?");
    $stmt->execute([$itemTypeId]);
    $row = $stmt->fetch();
    $total = (int)($row['quantity'] ?? 0);
    $booked = getBookedQuantity($itemTypeId, $dateFrom, $dateTo, $excludeBookingId);
    return max(0, $total - $booked);
}

function getTotalQuantity($itemTypeId) {
    global $conn;
    $stmt = $conn->prepare("SELECT quantity FROM item_types WHERE id = ?");
    $stmt->execute([$itemTypeId]);
    $row = $stmt->fetch();
    return (int)($row['quantity'] ?? 0);
}

function getBookingCollected($bookingId) { return getBookingCollectedAmount($bookingId); }
function getBookingPending($bookingId)   { return getBookingPendingAmount($bookingId); }

function getBookingCollectedAmount($bookingId) {
    global $conn;
    $stmt = $conn->prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE booking_id = ?");
    $stmt->execute([$bookingId]);
    $row = $stmt->fetch();
    return (float)($row['total'] ?? 0);
}

function getBookingPendingAmount($bookingId) {
    global $conn;
    $stmt = $conn->prepare("SELECT quoted_amount FROM bookings WHERE id = ?");
    $stmt->execute([$bookingId]);
    $row = $stmt->fetch();
    $quoted = (float)($row['quoted_amount'] ?? 0);
    $collected = getBookingCollectedAmount($bookingId);
    return max(0, $quoted - $collected);
}

function updateBookingPaymentStatus($bookingId) {
    global $conn;
    $stmt = $conn->prepare("SELECT quoted_amount FROM bookings WHERE id = ?");
    $stmt->execute([$bookingId]);
    $b = $stmt->fetch();
    if (!$b) return;
    $collected = getBookingCollectedAmount($bookingId);
    $quoted = (float)$b['quoted_amount'];
    if ($quoted <= 0) $status = 'Not Collected';
    elseif ($collected <= 0) $status = 'Not Collected';
    elseif ($collected >= $quoted) $status = 'Fully Collected';
    else $status = 'Partially Collected';
    $stmt = $conn->prepare("UPDATE bookings SET payment_status = ? WHERE id = ?");
    $stmt->execute([$status, $bookingId]);
}

function datesOverlap($startA, $endA, $startB, $endB) {
    return (strtotime($startA) <= strtotime($endB)) && (strtotime($endA) >= strtotime($startB));
}

function calcPaymentStatus($quoted, $collected, $bookingStatus = null) {
    if ($bookingStatus === 'Canceled') return 'Canceled';
    if ($quoted <= 0 || $collected <= 0) return 'Not Collected';
    if ($collected >= $quoted) return 'Fully Collected';
    return 'Partially Collected';
}

function buildWhatsAppMessage($booking, $clientName = '', $clientPhone = '') {
    $companyName = $booking['company_name'] ?? getSetting('company_name', 'DJ RAK');
    $currency = $booking['currency'] ?? getSetting('currency_symbol', 'SAR');
    $lines = [];
    if (!empty($clientName)) $lines[] = "Hello $clientName,";
    $lines[] = "";
    $lines[] = "Here is your DJ equipment rental quotation from $companyName:";
    $lines[] = "";
    if (!empty($booking['booking_number'])) $lines[] = "Booking #{$booking['booking_number']}";
    if (!empty($booking['event_date_display'])) $lines[] = "Date: {$booking['event_date_display']}";
    if (!empty($booking['location'])) $lines[] = "Location: {$booking['location']}";
    $lines[] = "";
    $lines[] = "Equipment:";
    $items = $booking['items'] ?? [];
    foreach ($items as $it) {
        $qty = $it['quantity'] ?? 1;
        $name = $it['item_type_name'] ?? $it['item_name'] ?? 'Item';
        // IMPORTANT: never show per-item / per-unit rate to customer (even qty=1 line total
        // looks like a default catalog rate, and mismatches w/ custom "Total Quoted" manual overrides).
        // Only the single "Total Quoted" figure is shown below.
        $lines[] = "- {$qty} × {$name}";
    }
    $lines[] = "";
    if (!empty($booking['quoted_amount'])) $lines[] = "*Total Quoted: {$currency} " . number_format((float)$booking['quoted_amount'], 2) . "*";
    if (!empty($booking['customer_confirm_url'])) {
        $lines[] = "";
        $lines[] = "Please confirm your booking by clicking the link below:";
        $lines[] = $booking['customer_confirm_url'];
    }
    $lines[] = "";
    $lines[] = "Thank you!";
    return implode("\n", $lines);
}

function buildWhatsAppReminder($booking, $clientName, $collected, $pending, $currency = 'SAR') {
    $companyName = getSetting('company_name', 'DJ RAK');
    $lines = ["Hello $clientName,", "", "This is a friendly reminder from $companyName about your booking {$booking['booking_number']}", ""];
    if (!empty($booking['event_date_display'])) $lines[] = "Event Date: {$booking['event_date_display']}";
    $lines[] = "Quoted: {$currency} " . number_format($booking['quoted_amount'] ?? 0, 2);
    $lines[] = "Collected: {$currency} " . number_format($collected, 2);
    $lines[] = "*Pending: {$currency} " . number_format($pending, 2) . "*";
    $lines[] = "";
    $lines[] = "Please arrange payment at your earliest convenience.\nThank you!";
    return implode("\n", $lines);
}

/* ======= I18N HELPERS ======= */
function getDefaultLang() {
    return 'en';
}
function getActiveLang() {
    $default = getDefaultLang();
    if (isset($_SESSION['lang']) && in_array($_SESSION['lang'], ['en', 'ar'], true)) {
        return $_SESSION['lang'];
    }
    $allowed = ['en', 'ar'];
    $browser = $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '';
    if ($browser) {
        $primary = strtolower(substr($browser, 0, 2));
        if (in_array($primary, $allowed, true)) return $primary;
    }
    return $default;
}
function setActiveLang($code) {
    if (in_array($code, ['en', 'ar'], true)) {
        $_SESSION['lang'] = $code;
    }
}
function isRtlLang($lang = null) {
    $l = $lang ?? getActiveLang();
    return $l === 'ar';
}

$GLOBALS['__LANG'] = null;
function loadLangDictionary($code) {
    $allowed = ['en', 'ar'];
    if (!in_array($code, $allowed, true)) $code = 'en';
    $path = SITE_PATH . '/lang/' . $code . '.php';
    if (!file_exists($path)) return [];
    $dict = include $path;
    return is_array($dict) ? $dict : [];
}
function initI18n() {
    $active = getActiveLang();
    $GLOBALS['__LANG_CODE'] = $active;
    $GLOBALS['__LANG_DICT'] = array_merge(loadLangDictionary('en'), loadLangDictionary($active));
    if ($active === 'ar') {
        setlocale(LC_TIME, ['ar_SA.UTF-8', 'ar_SA', 'Arabic_Saudi Arabia.1256']);
    } else {
        setlocale(LC_TIME, ['en_US.UTF-8', 'en_US', 'English_United States.1252']);
    }
}
function t($key, $params = []) {
    $dict = $GLOBALS['__LANG_DICT'] ?? [];
    $value = $dict[$key] ?? $key;
    if (is_array($value)) return $value;
    if (!empty($params)) {
        $replaced = [];
        foreach ($params as $i => $p) {
            if (is_int($i)) {
                $replaced['%' . ($i + 1) . '$s'] = $p;
                $replaced['%s'] = $p;
            } else {
                $replaced['{' . $i . '}'] = $p;
            }
        }
        $value = strtr($value, $replaced);
        if (strpos($value, '%s') !== false || strpos($value, '%1$s') !== false) {
            $value = vsprintf($value, array_values($params));
        }
    }
    return $value;
}
function te($key, $params = []) {
    return e(t($key, $params));
}
function t_month($idx0) {
    $months = t('cal.months');
    if (is_array($months)) {
        $i = intval($idx0);
        if ($i < 1) $i += 12;
        if ($i > 12) $i -= 12;
        return $months[$i - 1] ?? '';
    }
    return '';
}
function t_day($idx0) {
    $days = t('cal.days_short');
    if (is_array($days)) return $days[intval($idx0) % 7] ?? '';
    return '';
}
function t_booking_status($status) {
    $map = [
        'Draft' => 'status.draft', 'Quotation' => 'status.quotation',
        'Confirmed' => 'status.confirmed', 'Change Requested' => 'status.change_requested',
        'Event Completed' => 'status.event_completed', 'Closed' => 'status.closed',
        'Canceled' => 'status.canceled',
    ];
    $key = $map[$status] ?? null;
    return $key ? t($key) : $status;
}
function t_payment_status($status) {
    $map = [
        'Not Collected' => 'pay.not_collected',
        'Partially Collected' => 'pay.partially_collected',
        'Fully Collected' => 'pay.fully_collected',
        'Canceled' => 'status.canceled',
    ];
    $key = $map[$status] ?? null;
    return $key ? t($key) : $status;
}
function t_payment_method($m) {
    $map = ['Cash'=>'pm.cash','Transfer'=>'pm.transfer','CliQ'=>'pm.cliq','Bank Transfer'=>'pm.transfer','Other'=>'pm.other'];
    $key = $map[$m] ?? null;
    return $key ? t($key) : $m;
}
function t_inv_status($s) {
    $map = ['Active'=>'inv.status_active','Inactive'=>'inv.status_inactive','Rented'=>'inv.status_rented','Maintenance'=>'inv.status_maintenance'];
    $key = $map[$s] ?? null;
    return $key ? t($key) : $s;
}
function t_inv_condition($c) {
    $map = ['New'=>'inv.condition_new','Good'=>'inv.condition_good','Fair'=>'inv.condition_fair','Poor'=>'inv.condition_poor'];
    $key = $map[$c] ?? null;
    return $key ? t($key) : $c;
}
function buildWhatsAppMessageI18n($booking, $clientName = '', $clientPhone = '') {
    $companyName = $booking['company_name'] ?? getSetting('company_name', 'DJ RAK');
    $currency = $booking['currency'] ?? getSetting('currency_symbol', t('system.currency'));
    $lines = [];
    if (!empty($clientName)) $lines[] = t('wa.hello') . " $clientName,";
    $lines[] = "";
    $lines[] = t('wa.quotes_intro') . " $companyName:";
    $lines[] = "";
    if (!empty($booking['booking_number'])) $lines[] = t('cf.booking_number') . " #{$booking['booking_number']}";
    if (!empty($booking['event_date_display'])) $lines[] = t('wa.date_label') . ": {$booking['event_date_display']}";
    if (!empty($booking['location'])) $lines[] = t('wa.location_label') . ": {$booking['location']}";
    $lines[] = "";
    $lines[] = t('wa.equipment_label') . ":";
    $items = $booking['items'] ?? [];
    foreach ($items as $it) {
        $qty = $it['quantity'] ?? 1;
        $name = $it['item_type_name'] ?? $it['item_name'] ?? 'Item';
        // IMPORTANT: never show per-item / per-unit rate to customer (even qty=1 line totals
        // can look like default catalog rates, and cause confusion w/ manual "Total Quoted" overrides).
        // Only the single Total Quoted figure below carries the price.
        $lines[] = "- {$qty} × {$name}";
    }
    $lines[] = "";
    if (!empty($booking['quoted_amount'])) {
        $lines[] = "*" . t('wa.total_quoted_label') . ": {$currency} " . number_format((float)$booking['quoted_amount'], 2) . "*";
    }
    if (!empty($booking['customer_confirm_url'])) {
        $lines[] = "";
        $lines[] = t('wa.confirm_prompt');
        $lines[] = $booking['customer_confirm_url'];
    }
    $lines[] = "";
    $lines[] = t('wa.thanks');
    return implode("\n", $lines);
}
function buildWhatsAppReminderI18n($booking, $clientName, $collected, $pending, $currency = null) {
    if (!$currency) $currency = getSetting('currency_symbol', t('system.currency'));
    $companyName = getSetting('company_name', 'DJ RAK');
    $intro = vsprintf(t('wa.reminder_intro'), [$companyName, $booking['booking_number'] ?? '']);
    $lines = [t('wa.hello') . " $clientName,", "", $intro, ""];
    if (!empty($booking['event_date_display'])) $lines[] = t('wa.event_date') . ": {$booking['event_date_display']}";
    $lines[] = t('wa.quoted') . ": {$currency} " . number_format($booking['quoted_amount'] ?? 0, 2);
    $lines[] = t('wa.collected') . ": {$currency} " . number_format($collected, 2);
    $lines[] = "*" . t('wa.pending_bold') . ": {$currency} " . number_format($pending, 2) . "*";
    $lines[] = "";
    $lines[] = t('wa.arrange_payment') . "\n" . t('wa.thanks');
    return implode("\n", $lines);
}
function buildPendingBalanceWhatsAppI18n($client, $pendingAmount) {
    $intro = vsprintf(t('wa.pending_msg_intro'), [$client['name'] ?? 'Client']);
    return $intro . "\n*" . formatMoney($pendingAmount) . "*\n" . t('wa.pending_msg_thanks');
}

/* ========================================================================
 * OWASP Top 10 — Core Security Helpers
 * ====================================================================== */

function csrf_token() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = generateToken(32);
    }
    return $_SESSION['csrf_token'];
}

function csrf_field() {
    echo '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function validate_csrf($redirect = true) {
    $sent = $_POST['csrf_token'] ?? $_GET['csrf_token'] ?? '';
    $expected = $_SESSION['csrf_token'] ?? '';
    if ($expected === '' || !is_string($sent) || $sent === '' || !hash_equals($expected, $sent)) {
        auditSecurity('invalid_csrf', [
            'method' => $_SERVER['REQUEST_METHOD'] ?? '',
            'uri'    => $_SERVER['REQUEST_URI'] ?? '',
        ]);
        if ($redirect) {
            if (!headers_sent()) {
                http_response_code(403);
            }
            setFlash('error', t('err.csrf_invalid') ?: 'Security check failed. Please refresh and try again.');
            $back = $_SERVER['HTTP_REFERER'] ?? (SITE_URL . '/index.php');
            $backHost = parse_url($back, PHP_URL_HOST);
            $siteHost = parse_url(SITE_URL, PHP_URL_HOST);
            if ($backHost !== null && $siteHost !== null && strcasecmp($backHost, $siteHost) !== 0) {
                $back = SITE_URL . '/index.php';
            }
            redirect($back);
        }
        return false;
    }
    return true;
}

function emit_security_headers() {
    if (php_sapi_name() === 'cli' || headers_sent()) return;

    $nonce = bin2hex(random_bytes(16));
    $GLOBALS['CSP_NONCE'] = $nonce;

    header('X-Frame-Options: SAMEORIGIN');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: geolocation=(), microphone=(), camera=()');

    $isHttps =
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
        || (strpos(SITE_URL, 'https://') === 0);
    if ($isHttps) {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    }

    $csp = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com cdnjs.cloudflare.com",
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com cdnjs.cloudflare.com",
        "img-src 'self' data: https:",
        "font-src 'self' https://cdnjs.cloudflare.com cdnjs.cloudflare.com data:",
        "connect-src 'self'",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
    ];
    header('Content-Security-Policy: ' . implode('; ', $csp));
}

function csp_nonce() {
    if (empty($GLOBALS['CSP_NONCE'])) {
        $GLOBALS['CSP_NONCE'] = bin2hex(random_bytes(16));
    }
    return $GLOBALS['CSP_NONCE'];
}

function auditSecurity($action, $detail = []) {
    global $conn;
    if (!$conn) return;
    $userId = (isset($_SESSION['user_id']) && !empty($_SESSION['user_id'])) ? $_SESSION['user_id'] : null;
    $ip = $_SERVER['REMOTE_ADDR'] ?? null;
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? null;
    $newVal = !empty($detail) ? json_encode($detail, JSON_UNESCAPED_UNICODE) : null;
    try {
        $stmt = $conn->prepare("INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_value, ip_address, user_agent, created_at) VALUES (?, ?, 'SecurityEvent', NULL, ?, ?, ?, NOW())");
        $stmt->execute([$userId, $action, $newVal, $ip, $ua]);
    } catch (Exception $e) {
    }
}

function ensure_login_attempts_table() {
    global $conn;
    if (!$conn) return;
    static $ensured = false;
    if ($ensured) return;
    try {
        $conn->exec("CREATE TABLE IF NOT EXISTS login_attempts (
            username VARCHAR(150) NOT NULL,
            ip_address VARCHAR(45) NOT NULL,
            attempts INT(11) NOT NULL DEFAULT 1,
            last_attempt_at DATETIME NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (username, ip_address)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        $ensured = true;
    } catch (Exception $e) {}
}

function ensure_clients_country_code_column() {
    global $conn;
    if (!$conn) return;
    static $ensured = false;
    if ($ensured) return;
    try {
        $stmt = $conn->query("SHOW COLUMNS FROM clients LIKE 'country_code'");
        if (!$stmt->fetch()) {
            $conn->exec("ALTER TABLE clients ADD COLUMN country_code VARCHAR(8) DEFAULT NULL AFTER alt_phone");
        }
        $ensured = true;
    } catch (Exception $e) {}
}

function ensure_clients_serial_no_column() {
    global $conn;
    if (!$conn) return;
    static $ensured = false;
    if ($ensured) return;
    try {
        $stmt = $conn->query("SHOW COLUMNS FROM clients LIKE 'serial_no'");
        if (!$stmt->fetch()) {
            $conn->exec("ALTER TABLE clients ADD COLUMN serial_no CHAR(3) DEFAULT NULL AFTER id");
            try { $conn->exec("ALTER TABLE clients ADD UNIQUE KEY uniq_client_serial (serial_no)"); } catch (Exception $e) {}
            // Backfill a unique 3-digit serial for every existing client, in id order.
            $rows = $conn->query("SELECT id FROM clients WHERE serial_no IS NULL OR serial_no = '' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
            if ($rows) {
                $chk = $conn->prepare("SELECT COUNT(*) FROM clients WHERE serial_no = ?");
                $upd = $conn->prepare("UPDATE clients SET serial_no = ? WHERE id = ?");
                $next = 1;
                foreach ($rows as $cid) {
                    while ($next <= 999) {
                        $cand = str_pad((string)$next, 3, '0', STR_PAD_LEFT);
                        $next++;
                        $chk->execute([$cand]);
                        if (!$chk->fetchColumn()) { $upd->execute([$cand, $cid]); break; }
                    }
                }
            }
        }
        $ensured = true;
    } catch (Exception $e) {}
}

// Returns the first free 3-digit serial (e.g. "001"), or '' if none available.
function next_client_serial() {
    global $conn;
    if (!$conn) return '';
    try {
        $used = $conn->query("SELECT serial_no FROM clients WHERE serial_no IS NOT NULL AND serial_no <> ''")->fetchAll(PDO::FETCH_COLUMN);
        $set = array_flip($used);
        for ($n = 1; $n <= 999; $n++) {
            $cand = str_pad((string)$n, 3, '0', STR_PAD_LEFT);
            if (!isset($set[$cand])) return $cand;
        }
    } catch (Exception $e) {}
    return '';
}

// ====== STAFF (HR: names, salary, loans) ======
function ensure_staff_schema() {
    global $conn;
    if (!$conn) return;
    static $ensured = false;
    if ($ensured) return;
    try {
        $conn->exec("CREATE TABLE IF NOT EXISTS staff (
            id INT(11) NOT NULL AUTO_INCREMENT,
            name VARCHAR(150) NOT NULL,
            phone VARCHAR(30) DEFAULT NULL,
            position VARCHAR(100) DEFAULT NULL,
            monthly_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            notes TEXT DEFAULT NULL,
            active TINYINT(1) NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $conn->exec("CREATE TABLE IF NOT EXISTS staff_loans (
            id INT(11) NOT NULL AUTO_INCREMENT,
            staff_id INT(11) NOT NULL,
            amount DECIMAL(12,2) NOT NULL,
            installments INT(11) NOT NULL DEFAULT 1,
            repaid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            loan_date DATE NOT NULL,
            start_date DATE DEFAULT NULL,
            notes TEXT DEFAULT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'open',
            created_by INT(11) DEFAULT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_staff_loans_staff (staff_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        // expenses ↔ staff link columns
        $cols = [
            'staff_id'       => "ALTER TABLE expenses ADD COLUMN staff_id INT(11) DEFAULT NULL AFTER booking_id",
            'loan_deduction' => "ALTER TABLE expenses ADD COLUMN loan_deduction DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER amount",
            'salary_month'   => "ALTER TABLE expenses ADD COLUMN salary_month CHAR(7) DEFAULT NULL AFTER loan_deduction",
        ];
        foreach ($cols as $col => $sql) {
            $stmt = $conn->query("SHOW COLUMNS FROM expenses LIKE '" . $col . "'");
            if (!$stmt->fetch()) { $conn->exec($sql); }
        }
        try { $conn->exec("ALTER TABLE expenses ADD KEY idx_expenses_staff (staff_id)"); } catch (Exception $e) {}

        // staff_loans.installments (added after the table already existed)
        $stmt = $conn->query("SHOW COLUMNS FROM staff_loans LIKE 'installments'");
        if (!$stmt->fetch()) { $conn->exec("ALTER TABLE staff_loans ADD COLUMN installments INT(11) NOT NULL DEFAULT 1 AFTER amount"); }

        // staff_loans.start_date: month the first installment is deducted in.
        // Existing loans fall back to their loan date.
        $stmt = $conn->query("SHOW COLUMNS FROM staff_loans LIKE 'start_date'");
        if (!$stmt->fetch()) {
            $conn->exec("ALTER TABLE staff_loans ADD COLUMN start_date DATE DEFAULT NULL AFTER loan_date");
            $conn->exec("UPDATE staff_loans SET start_date = loan_date WHERE start_date IS NULL");
        }

        // Per-loan installment schedule: one row per installment with its own due date,
        // amount and paid amount. Loan totals are kept in sync from these rows.
        $conn->exec("CREATE TABLE IF NOT EXISTS staff_loan_installments (
            id INT(11) NOT NULL AUTO_INCREMENT,
            loan_id INT(11) NOT NULL,
            seq INT(11) NOT NULL,
            due_date DATE NOT NULL,
            amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            paid_date DATE DEFAULT NULL,
            method VARCHAR(20) DEFAULT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT NULL,
            PRIMARY KEY (id),
            KEY idx_sli_loan (loan_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        // Backfill a schedule for any loan that does not have one yet.
        $missing = $conn->query("SELECT l.id FROM staff_loans l LEFT JOIN staff_loan_installments i ON i.loan_id = l.id WHERE i.id IS NULL GROUP BY l.id")->fetchAll();
        foreach ($missing as $row) { staff_loan_build_installments((int)$row['id']); }

        foreach ([['manage_staff', 'Manage staff, salaries and loans'], ['view_staff', 'View staff portal']] as $p) {
            $stmt = $conn->prepare("SELECT id FROM permissions WHERE permission_name = ?");
            $stmt->execute([$p[0]]);
            if (!$stmt->fetch()) {
                $conn->prepare("INSERT INTO permissions (permission_name, description) VALUES (?,?)")->execute([$p[0], $p[1]]);
            }
        }
        $ensured = true;
    } catch (Exception $e) {}
}

// Seeds the delete_bookings permission on first use and grants it to every role
// that already has cancel_bookings. Runs once, so later changes in the roles
// screen are not overwritten.
function ensure_booking_delete_permission() {
    global $conn;
    static $done = false;
    if ($done || !$conn) return;
    $done = true;
    try {
        $stmt = $conn->prepare("SELECT id FROM permissions WHERE permission_name = 'delete_bookings'");
        $stmt->execute();
        if ($stmt->fetchColumn()) return;
        $conn->prepare("INSERT INTO permissions (permission_name, description) VALUES ('delete_bookings','Permanently delete bookings')")->execute();
        $newId = (int)$conn->lastInsertId();
        $conn->prepare("INSERT INTO role_permissions (role_id, permission_id)
            SELECT rp.role_id, ? FROM role_permissions rp
            INNER JOIN permissions p ON rp.permission_id = p.id
            WHERE p.permission_name = 'cancel_bookings'")->execute([$newId]);
    } catch (Exception $e) {}
}

// Permanently removes a booking together with its items, payments and expenses.
function delete_booking_cascade($bookingId) {
    global $conn;
    if (!$conn || $bookingId <= 0) return false;
    try {
        $conn->beginTransaction();
        foreach (['booking_items', 'payments', 'expenses'] as $table) {
            $conn->prepare("DELETE FROM {$table} WHERE booking_id = ?")->execute([$bookingId]);
        }
        $conn->prepare("DELETE FROM bookings WHERE id = ?")->execute([$bookingId]);
        $conn->commit();
        return true;
    } catch (Exception $e) {
        if ($conn->inTransaction()) $conn->rollBack();
        return false;
    }
}

// Outstanding (unrepaid) loan balance for a staff member. Pass a month (YYYY-MM) to
// count only loans whose installments have already started by that month.
function staff_outstanding_loans($staffId, $month = null) {
    global $conn;
    if (!$conn || $staffId <= 0) return 0.0;
    try {
        $sql = "SELECT COALESCE(SUM(amount - repaid_amount),0) FROM staff_loans WHERE staff_id = ? AND status = 'open'";
        $params = [$staffId];
        if ($month) { $sql .= " AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= ?)"; $params[] = $month; }
        $stmt = $conn->prepare($sql);
        $stmt->execute($params);
        return (float)$stmt->fetchColumn();
    } catch (Exception $e) { return 0.0; }
}

// (Re)builds the installment schedule for a loan from its amount, installment count
// and first-installment month. Any already-repaid amount is preserved by marking the
// oldest installments as paid. Used when a loan is created/edited and to backfill
// loans that predate the schedule table.
function staff_loan_build_installments($loanId) {
    global $conn;
    if (!$conn || $loanId <= 0) return;
    try {
        $stmt = $conn->prepare("SELECT id, amount, installments, start_date, loan_date, repaid_amount FROM staff_loans WHERE id = ?");
        $stmt->execute([$loanId]);
        $loan = $stmt->fetch();
        if (!$loan) return;
        $count = max(1, (int)$loan['installments']);
        $total = round((float)$loan['amount'], 2);
        $firstYmd = substr(($loan['start_date'] ?: $loan['loan_date']) ?: date('Y-m-d'), 0, 10);
        $first = new DateTime($firstYmd);
        $conn->prepare("DELETE FROM staff_loan_installments WHERE loan_id = ?")->execute([$loanId]);
        $ins = $conn->prepare("INSERT INTO staff_loan_installments (loan_id, seq, due_date, amount) VALUES (?,?,?,?)");
        $per = round($total / $count, 2);
        $allocated = 0.0;
        for ($seq = 1; $seq <= $count; $seq++) {
            $amt = ($seq === $count) ? round($total - $allocated, 2) : $per;
            if ($amt < 0) $amt = 0;
            $due = (clone $first);
            $due->modify('+' . ($seq - 1) . ' month');
            $ins->execute([$loanId, $seq, $due->format('Y-m-d'), $amt]);
            $allocated = round($allocated + $amt, 2);
        }
        $repaid = round((float)$loan['repaid_amount'], 2);
        if ($repaid > 0) { staff_loan_apply_to_installments($loanId, $repaid, null, null); }
    } catch (Exception $e) {}
}

// Credits up to $amount to a loan's installments (oldest unpaid first), recording the
// paid date and method, then refreshes the loan's cached totals. Returns the amount applied.
function staff_loan_apply_to_installments($loanId, $amount, $dateYmd = null, $method = 'cash') {
    global $conn;
    $amount = round((float)$amount, 2);
    if (!$conn || $loanId <= 0 || $amount <= 0) return 0.0;
    $applied = 0.0;
    try {
        $stmt = $conn->prepare("SELECT id, amount, paid_amount FROM staff_loan_installments WHERE loan_id = ? ORDER BY seq ASC, id ASC");
        $stmt->execute([$loanId]);
        $rows = $stmt->fetchAll();
        if (!$rows) { staff_loan_build_installments($loanId); $stmt->execute([$loanId]); $rows = $stmt->fetchAll(); }
        if (!$rows) return 0.0;
        $date = $dateYmd ?: date('Y-m-d');
        $upd = $conn->prepare("UPDATE staff_loan_installments SET paid_amount = ?, paid_date = ?, method = ?, updated_at = NOW() WHERE id = ?");
        $remaining = $amount;
        foreach ($rows as $r) {
            if ($remaining <= 0) break;
            $open = round((float)$r['amount'] - (float)$r['paid_amount'], 2);
            if ($open <= 0) continue;
            $take = min($open, $remaining);
            $upd->execute([round((float)$r['paid_amount'] + $take, 2), $date, $method, $r['id']]);
            $remaining = round($remaining - $take, 2);
            $applied = round($applied + $take, 2);
        }
        if ($applied > 0) staff_loan_recompute($loanId);
    } catch (Exception $e) {}
    return round($applied, 2);
}

// Removes up to $amount of paid value from a loan's installments (newest paid first),
// then refreshes the loan's cached totals. Returns the amount reversed.
function staff_loan_reverse_from_installments($loanId, $amount) {
    global $conn;
    $amount = round((float)$amount, 2);
    if (!$conn || $loanId <= 0 || $amount <= 0) return 0.0;
    $reversed = 0.0;
    try {
        $stmt = $conn->prepare("SELECT id, paid_amount, paid_date, method FROM staff_loan_installments WHERE loan_id = ? AND paid_amount > 0 ORDER BY seq DESC, id DESC");
        $stmt->execute([$loanId]);
        $rows = $stmt->fetchAll();
        if (!$rows) return 0.0;
        $upd = $conn->prepare("UPDATE staff_loan_installments SET paid_amount = ?, paid_date = ?, method = ?, updated_at = NOW() WHERE id = ?");
        $remaining = $amount;
        foreach ($rows as $r) {
            if ($remaining <= 0) break;
            $paid = (float)$r['paid_amount'];
            $take = min($paid, $remaining);
            $newPaid = round(max($paid - $take, 0), 2);
            if ($newPaid <= 0) { $upd->execute([0, null, null, $r['id']]); }
            else { $upd->execute([$newPaid, $r['paid_date'], $r['method'], $r['id']]); }
            $remaining = round($remaining - $take, 2);
            $reversed = round($reversed + $take, 2);
        }
        if ($reversed > 0) staff_loan_recompute($loanId);
    } catch (Exception $e) {}
    return round($reversed, 2);
}

// Refreshes a loan's cached totals (amount, installment count, repaid amount, status)
// from its installment schedule rows.
function staff_loan_recompute($loanId) {
    global $conn;
    if (!$conn || $loanId <= 0) return;
    try {
        $stmt = $conn->prepare("SELECT COUNT(*) AS c, COALESCE(SUM(amount),0) AS a, COALESCE(SUM(paid_amount),0) AS p FROM staff_loan_installments WHERE loan_id = ?");
        $stmt->execute([$loanId]);
        $r = $stmt->fetch();
        if (!$r || (int)$r['c'] === 0) return;
        $a = round((float)$r['a'], 2); $p = round((float)$r['p'], 2);
        $status = ($a > 0 && $p >= $a - 0.001) ? 'closed' : 'open';
        $conn->prepare("UPDATE staff_loans SET amount = ?, installments = ?, repaid_amount = ?, status = ?, updated_at = NOW() WHERE id = ?")
            ->execute([$a, (int)$r['c'], $p, $status, $loanId]);
    } catch (Exception $e) {}
}

// Applies a loan deduction across a staff member's open loans. When there are
// several loans, each loan is first repaid by at most one of its own installments
// (so every loan is logged correctly); any leftover is then spread oldest-first.
// Returns the amount actually deducted from loans.
function staff_apply_loan_deduction($staffId, $amount, $month = null) {
    global $conn;
    $amount = round((float)$amount, 2);
    if (!$conn || $staffId <= 0 || $amount <= 0) return 0.0;
    $applied = 0.0;
    try {
        $sql = "SELECT id, amount, installments, repaid_amount FROM staff_loans
            WHERE staff_id = ? AND status = 'open' AND (amount - repaid_amount) > 0
            AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= ?)";
        $params = [$staffId, $month ?: date('Y-m')];
        $sql .= " ORDER BY loan_date ASC, id ASC";
        $stmt = $conn->prepare($sql);
        $paidDate = ($month ?: date('Y-m')) . '-01';

        // Pass 1: one installment per loan, oldest first.
        $remaining = $amount;
        $stmt->execute($params);
        foreach ($stmt->fetchAll() as $l) {
            if ($remaining <= 0) break;
            $rep = (float)$l['repaid_amount'];
            $loanAmount = (float)$l['amount'];
            $open = $loanAmount - $rep;
            if ($open <= 0) continue;
            $installment = round($loanAmount / max(1, (int)$l['installments']), 2);
            $take = min($installment, $open, $remaining);
            if ($take <= 0) continue;
            staff_loan_apply_to_installments($l['id'], $take, $paidDate, 'salary');
            $remaining = round($remaining - $take, 2);
            $applied = round($applied + $take, 2);
        }

        // Pass 2: spread any leftover across the remaining balances.
        if ($remaining > 0) {
            $stmt->execute($params);
            foreach ($stmt->fetchAll() as $l) {
                if ($remaining <= 0) break;
                $rep = (float)$l['repaid_amount'];
                $loanAmount = (float)$l['amount'];
                $open = $loanAmount - $rep;
                if ($open <= 0) continue;
                $take = min($open, $remaining);
                staff_loan_apply_to_installments($l['id'], $take, $paidDate, 'salary');
                $remaining = round($remaining - $take, 2);
                $applied = round($applied + $take, 2);
            }
        }
    } catch (Exception $e) {}
    return round($applied, 2);
}

// Reverses a previously applied loan deduction (newest-first), used when a salary
// expense is deleted so the affected loans reopen. Pass the salary month so only
// loans that were deductible in that month are touched. Returns the amount reversed.
function staff_reverse_loan_deduction($staffId, $amount, $month = null) {
    global $conn;
    $amount = round((float)$amount, 2);
    if (!$conn || $staffId <= 0 || $amount <= 0) return 0.0;
    $reversed = 0.0;
    try {
        $sql = "SELECT id, amount, repaid_amount FROM staff_loans
            WHERE staff_id = ? AND repaid_amount > 0";
        $params = [$staffId];
        if ($month) { $sql .= " AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= ?)"; $params[] = $month; }
        $sql .= " ORDER BY loan_date DESC, id DESC";
        $stmt = $conn->prepare($sql);
        $stmt->execute($params);
        $loans = $stmt->fetchAll();
        $remaining = $amount;
        foreach ($loans as $l) {
            if ($remaining <= 0) break;
            $rep = (float)$l['repaid_amount'];
            if ($rep <= 0) continue;
            $take = min($rep, $remaining);
            staff_loan_reverse_from_installments($l['id'], $take);
            $remaining -= $take;
            $reversed += $take;
        }
    } catch (Exception $e) {}
    return round($reversed, 2);
}

// Default monthly loan deduction for a staff member: one installment per open loan,
// capped by each loan's remaining balance (installments = 1 pays the loan off at once).
// Pass a month (YYYY-MM) to skip loans whose installments start later than that month.
function staff_monthly_due($staffId, $month = null) {
    global $conn;
    if (!$conn || $staffId <= 0) return 0.0;
    try {
        $sql = "SELECT COALESCE(SUM(LEAST(amount / GREATEST(installments,1), amount - repaid_amount)),0)
            FROM staff_loans WHERE staff_id = ? AND status = 'open' AND (amount - repaid_amount) > 0
            AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= ?)";
        $stmt = $conn->prepare($sql);
        $stmt->execute([$staffId, $month ?: date('Y-m')]);
        return round((float)$stmt->fetchColumn(), 2);
    } catch (Exception $e) { return 0.0; }
}

// Returns the expense type id configured for staff salaries (Setup → System Settings).
// Returns 0 when not configured or when the configured type no longer exists.
function staff_salary_expense_type_id() {
    global $conn;
    if (!$conn) return 0;
    $id = (int)getSetting('staff_salary_expense_type_id', 0);
    if ($id <= 0) return 0;
    try {
        $stmt = $conn->prepare("SELECT id FROM expense_types WHERE id = ?");
        $stmt->execute([$id]);
        return $stmt->fetchColumn() ? $id : 0;
    } catch (Exception $e) { return 0; }
}

// Whether a salary expense already exists for a staff member in a given month (YYYY-MM).
function staff_salary_paid_for_month($staffId, $month) {
    global $conn;
    if (!$conn || $staffId <= 0 || $month === '') return false;
    try {
        $stmt = $conn->prepare("SELECT COUNT(*) FROM expenses WHERE staff_id = ? AND salary_month = ?");
        $stmt->execute([$staffId, $month]);
        return (bool)$stmt->fetchColumn();
    } catch (Exception $e) { return false; }
}

// Records a staff salary expense and applies the loan deduction. The deduction is
// clamped to [0, min(salary, outstanding)]. Returns [expense_id, applied, net, deduction].
// Caller must ensure the salary type is configured and the month is not already paid.
function staff_record_salary($staff, $month, $dateYmd, $deduction, $method = '', $reference = '') {
    global $conn;
    $staffId = (int)$staff['id'];
    $salary = (float)$staff['monthly_salary'];
    // Only loans whose installments have started by this month can be deducted.
    $outstanding = staff_outstanding_loans($staffId, $month);
    $deduction = max(0.0, min(round((float)$deduction, 2), $salary, $outstanding));
    $net = round($salary - $deduction, 2);
    // Salary expense note is intentionally always in Arabic, per requirement.
    $note = 'راتب ' . $staff['name'] . ' لشهر ' . $month
          . ' — الراتب الأساسي: ' . number_format($salary, 2)
          . '، خصم سلفة: ' . number_format($deduction, 2)
          . '، الصافي: ' . number_format($net, 2);
    $typeId = staff_salary_expense_type_id();
    $conn->prepare("INSERT INTO expenses (expense_type_id,date,amount,loan_deduction,salary_month,description,payment_method,reference,booking_id,staff_id,created_by)
        VALUES (?,?,?,?,?,?,?,?,NULL,?,?)")
        ->execute([$typeId, $dateYmd, $net, $deduction, $month, $note, $method, $reference, $staffId, $_SESSION['user_id'] ?? null]);
    $expId = (int)$conn->lastInsertId();
    $applied = staff_apply_loan_deduction($staffId, $deduction, $month);
    return ['expense_id' => $expId, 'applied' => $applied, 'net' => $net, 'deduction' => $deduction];
}

function record_failed_login($username) {
    global $conn;
    ensure_login_attempts_table();
    if (!$conn || $username === '') return;
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    try {
        $stmt = $conn->prepare("INSERT INTO login_attempts (username, ip_address, attempts, last_attempt_at) VALUES (?, ?, 1, NOW())
            ON DUPLICATE KEY UPDATE attempts = attempts + 1, last_attempt_at = NOW()");
        $stmt->execute([$username, $ip]);
    } catch (Exception $e) {}
    auditSecurity('failed_login', ['username' => $username]);
}

function reset_login_attempts($username) {
    global $conn;
    ensure_login_attempts_table();
    if (!$conn || $username === '') return;
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    try {
        $stmt = $conn->prepare("DELETE FROM login_attempts WHERE username = ? AND ip_address = ?");
        $stmt->execute([$username, $ip]);
    } catch (Exception $e) {}
}

function enforce_login_throttle($username) {
    global $conn;
    ensure_login_attempts_table();
    if (!$conn || $username === '') return;
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    $attempts = 0;
    try {
        $stmt = $conn->prepare("SELECT attempts FROM login_attempts WHERE username = ? AND ip_address = ?");
        $stmt->execute([$username, $ip]);
        $row = $stmt->fetch();
        $attempts = (int)($row['attempts'] ?? 0);
    } catch (Exception $e) {}
    if ($attempts > 3) {
        $exponent = max(0, $attempts - 3);
        $delay = min(15, pow(2, $exponent));
        sleep((int)$delay);
    }
}

function destroy_session() {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $params['path'], $params['domain'],
            $params['secure'], $params['httponly']
        );
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
    @session_start();
    session_regenerate_id(true);
}

function enforce_session_timeout() {
    if (!isset($_SESSION['user_id']) || empty($_SESSION['user_id'])) return;
    $timeout = defined('SESSION_TIMEOUT') ? (int)SESSION_TIMEOUT : 3600;
    $now = time();
    $loginAge = isset($_SESSION['login_time']) ? ($now - (int)$_SESSION['login_time']) : 0;
    if (!isset($_SESSION['last_activity'])) {
        $_SESSION['last_activity'] = $now;
    }
    $idleAge = $now - (int)$_SESSION['last_activity'];
    if ($loginAge > $timeout || $idleAge > $timeout) {
        auditSecurity('session_timeout');
        destroy_session();
        setFlash('error', t('err.session_timeout') ?: 'Your session has timed out. Please log in again.');
        redirect(SITE_URL . '/login.php');
    }
    $_SESSION['last_activity'] = $now;
}


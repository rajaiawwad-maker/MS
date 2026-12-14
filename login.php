<?php
require_once __DIR__ . '/config.php';

if (isLoggedIn()) {
    redirect(SITE_URL . '/index.php');
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    validate_csrf();
    $username = trim($_POST['username'] ?? '');
    enforce_login_throttle($username);
    $password = $_POST['password'] ?? '';
    $remember = isset($_POST['remember']);

    if ($conn && $username !== '' && $password !== '') {
        $stmt = $conn->prepare('SELECT * FROM users WHERE (username = ? OR email = ?) AND active = 1 LIMIT 1');
        $stmt->execute([$username, $username]);
        $user = $stmt->fetch();

        if ($user && password_verify($password, $user['password_hash'])) {
            $_SESSION['user_id'] = $user['id'];
            $_SESSION['login_time'] = time();
            $stmt = $conn->prepare('UPDATE users SET last_login = NOW() WHERE id = ?');
            $stmt->execute([$user['id']]);
            auditLog('login', 'User', $user['id']);
            if ($remember) {
                $token = generateToken(40);
                $expire = time() + (86400 * 30);
            }
            session_regenerate_id(true);
            reset_login_attempts($username);
            redirect(SITE_URL . '/index.php');
        } else {
            record_failed_login($username);
            $error = t('auth.invalid');
        }
    } else {
        record_failed_login($username);
        $error = t('msg.login_fill_fields');
    }
}
?><!DOCTYPE html>
<html lang="<?= LANG_CODE ?>" dir="<?= IS_RTL ? 'rtl' : 'ltr' ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= t('auth.login_title') ?> - <?= e(trim((string)getSetting('company_name')) ?: t('brand.name')) ?></title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/css/bootstrap.min.css" integrity="sha384-xOolHFLEh07PJGoPkLv1IbcEPTNtaed2xpHsD9ESMhqIYd0nLMwNLD69Npy4HI+N" crossorigin="anonymous">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css" integrity="sha384-DyZ88mC6Up2uqS4h/KRgHuoeGwBcD4Ng9SiP4dIRy0EXTlnuz47vAwmeGwVChigm" crossorigin="anonymous">
    <?php if (IS_RTL): ?>
    <link rel="stylesheet" href="<?= SITE_URL ?>/assets/css/rtl.css">
    <style nonce="<?= csp_nonce() ?>"> html[dir="rtl"] body { font-family: 'Tahoma', 'Segoe UI', 'Arial', sans-serif; } </style>
    <?php endif; ?>
    <style nonce="<?= csp_nonce() ?>">
        :root {
            --accent-1: #14b8a6;
            --accent-2: #6366f1;
            --stroke: rgba(148,163,184,.16);
            --text: #e2e8f0;
            --muted: #94a3b8;
        }
        * { -webkit-font-smoothing: antialiased; }
        html, body { height: 100%; }
        body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: var(--text);
            position: relative;
            overflow-x: hidden;
            background: linear-gradient(160deg, #0f172a 0%, #0b1220 100%);
        }
        /* --- Animated background --- */
        .bg-orbs { position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
        .orb { position: absolute; border-radius: 50%; filter: blur(72px); opacity: .5; will-change: transform; }
        .orb-1 { width: 520px; height: 520px; left: -140px; top: -170px;
            background: radial-gradient(circle, #14b8a6, transparent 70%); animation: drift1 18s ease-in-out infinite; }
        .orb-2 { width: 620px; height: 620px; right: -190px; bottom: -230px;
            background: radial-gradient(circle, #6366f1, transparent 70%); animation: drift2 22s ease-in-out infinite; }
        .orb-3 { width: 360px; height: 360px; left: 46%; top: 58%; opacity: .32;
            background: radial-gradient(circle, #8b5cf6, transparent 70%); animation: drift1 26s ease-in-out infinite reverse; }
        @keyframes drift1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(60px,42px) scale(1.08); } }
        @keyframes drift2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-52px,-42px) scale(1.1); } }
        .bg-grid {
            position: fixed; inset: 0; z-index: 0; pointer-events: none; opacity: .35;
            background-image:
                linear-gradient(rgba(148,163,184,.06) 1px, transparent 1px),
                linear-gradient(90deg, rgba(148,163,184,.06) 1px, transparent 1px);
            background-size: 44px 44px;
            -webkit-mask-image: radial-gradient(circle at 50% 40%, #000 0%, transparent 75%);
            mask-image: radial-gradient(circle at 50% 40%, #000 0%, transparent 75%);
        }
        .login-shell { width: 100%; position: relative; z-index: 1; }
        /* --- Card --- */
        .login-card {
            position: relative;
            border-radius: 22px;
            border: 1px solid var(--stroke);
            background: linear-gradient(180deg, rgba(24,33,52,.82), rgba(15,23,42,.82));
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            box-shadow: 0 40px 90px rgba(2,6,23,.7), inset 0 1px 0 rgba(255,255,255,.06);
            overflow: hidden;
            animation: cardIn .6s cubic-bezier(.2,.8,.2,1) both;
        }
        .login-card::before {
            content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; z-index: 3;
            background: linear-gradient(90deg, var(--accent-1), var(--accent-2), #8b5cf6);
        }
        @keyframes cardIn { from { opacity: 0; transform: translateY(18px) scale(.985); } to { opacity: 1; transform: none; } }
        /* --- Left brand panel --- */
        .login-left {
            position: relative;
            padding: 3rem 2.25rem;
            color: #fff;
            overflow: hidden;
            background:
                radial-gradient(420px 320px at 85% 8%, rgba(99,102,241,.40), transparent 70%),
                radial-gradient(360px 300px at 5% 100%, rgba(20,184,166,.32), transparent 70%),
                linear-gradient(160deg, rgba(15,23,42,.92), rgba(30,41,59,.6));
            border-right: 1px solid var(--stroke);
        }
        html[dir="rtl"] .login-left { border-right: none; border-left: 1px solid var(--stroke); }
        .login-left::after {
            content: ''; position: absolute; width: 280px; height: 280px; right: -130px; bottom: -130px;
            border-radius: 50%; border: 42px solid rgba(255,255,255,.04); pointer-events: none;
        }
        .brand-badge {
            width: 68px; height: 68px; border-radius: 18px;
            display: inline-flex; align-items: center; justify-content: center;
            background: linear-gradient(135deg, var(--accent-1), var(--accent-2));
            font-size: 30px; color: #fff;
            box-shadow: 0 10px 30px rgba(20,184,166,.45);
            animation: badgeFloat 4s ease-in-out infinite;
        }
        @keyframes badgeFloat {
            0%, 100% { transform: translateY(0);    box-shadow: 0 10px 30px rgba(20,184,166,.45); }
            50%      { transform: translateY(-6px); box-shadow: 0 18px 40px rgba(99,102,241,.55); }
        }
        .brand-name { font-weight: 800; letter-spacing: .3px; }
        .brand-tagline { color: #cbd5e1; }
        /* --- Feature pills --- */
        .feature-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: .55rem; }
        .feature-list li {
            display: flex; align-items: center; gap: .7rem;
            padding: .6rem .8rem; border-radius: 12px;
            color: #dbeafe; font-size: .9rem;
            background: rgba(148,163,184,.06);
            border: 1px solid rgba(148,163,184,.1);
            transition: background .2s, transform .2s, border-color .2s;
        }
        .feature-list li:hover { background: rgba(148,163,184,.12); transform: translateX(3px); border-color: rgba(20,184,166,.35); }
        html[dir="rtl"] .feature-list li:hover { transform: translateX(-3px); }
        .feature-list .fi {
            width: 26px; height: 26px; flex-shrink: 0; border-radius: 8px;
            display: inline-flex; align-items: center; justify-content: center;
            font-size: 11px; color: #06251f;
            background: linear-gradient(135deg, var(--accent-1), #2dd4bf);
            box-shadow: 0 3px 8px rgba(20,184,166,.4);
        }
        /* --- Form panel --- */
        .login-right { padding: 3rem 2.5rem; }
        .login-right h3 { color: #fff; font-weight: 800; letter-spacing: .2px; }
        .login-right .subtitle { color: var(--muted); }
        label { color: #cbd5e1; font-weight: 600; font-size: 13px; letter-spacing: .2px; }
        .form-control, .form-control-lg {
            background: rgba(9,14,26,.6);
            border: 1px solid rgba(148,163,184,.2);
            color: var(--text);
            border-radius: .7rem;
            transition: border-color .18s, box-shadow .18s, background .18s;
        }
        .form-control::placeholder { color: #5b6b85; }
        .form-control:focus {
            background: rgba(9,14,26,.95);
            border-color: var(--accent-1);
            color: #fff;
            box-shadow: 0 0 0 .22rem rgba(20,184,166,.22);
        }
        .input-group-text {
            background: rgba(9,14,26,.6);
            border: 1px solid rgba(148,163,184,.2);
            color: #7c8aa5;
            border-radius: .7rem;
            transition: border-color .18s, color .18s;
        }
        .input-group:focus-within .input-group-text { border-color: var(--accent-1); color: var(--accent-1); }
        .pw-toggle {
            background: rgba(9,14,26,.6);
            border: 1px solid rgba(148,163,184,.2);
            border-left: none;
            color: #7c8aa5;
            border-radius: .7rem;
        }
        .pw-toggle:hover { color: var(--accent-1); background: rgba(9,14,26,.95); }
        html[dir="rtl"] .pw-toggle { border-left: 1px solid rgba(148,163,184,.2); border-right: none; }
        /* --- Button with shine sweep --- */
        .btn-primary {
            position: relative; overflow: hidden;
            background: linear-gradient(135deg, var(--accent-1), var(--accent-2));
            border: none; border-radius: .7rem; font-weight: 700; letter-spacing: .3px;
            box-shadow: 0 12px 26px rgba(99,102,241,.35);
            transition: transform .15s, box-shadow .2s, opacity .2s;
        }
        .btn-primary::before {
            content: ''; position: absolute; top: 0; left: -120%; width: 60%; height: 100%;
            transform: skewX(-20deg);
            background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent);
            transition: left .5s;
        }
        .btn-primary:hover::before { left: 130%; }
        .btn-primary:hover, .btn-primary:focus {
            transform: translateY(-2px);
            box-shadow: 0 18px 34px rgba(99,102,241,.5);
            opacity: .98;
        }
        /* --- Misc --- */
        .custom-control-label { color: #cbd5e1; cursor: pointer; }
        .custom-control-input:checked ~ .custom-control-label::before {
            background-color: var(--accent-1); border-color: var(--accent-1);
        }
        .custom-control-input:focus ~ .custom-control-label::before {
            box-shadow: 0 0 0 .2rem rgba(20,184,166,.25);
        }
        .alert-danger {
            background: rgba(239,68,68,.14);
            border: 1px solid rgba(239,68,68,.4);
            color: #fecaca;
            border-radius: .7rem;
        }
        .lang-switcher { position: fixed; top: 1rem; right: 1rem; z-index: 1050; }
        html[dir="rtl"] .lang-switcher { right: auto; left: 1rem; }
        .lang-switcher .btn-group {
            background: rgba(15,23,42,.7);
            border: 1px solid var(--stroke);
            border-radius: 999px; padding: 4px;
            backdrop-filter: blur(10px);
        }
        .lang-switcher .btn { border-radius: 999px !important; border: none; font-weight: 600; }
        .lang-switcher .btn-link { color: #cbd5e1; }
        .mobile-brand { display: none; }
        @media (max-width: 767.98px) { .mobile-brand { display: block; } }
        @media (prefers-reduced-motion: reduce) {
            .orb, .brand-badge, .login-card, .btn-primary::before { animation: none !important; transition: none !important; }
        }
    </style>
</head>
<body>
<div class="bg-orbs" aria-hidden="true"><span class="orb orb-1"></span><span class="orb orb-2"></span><span class="orb orb-3"></span></div>
<div class="bg-grid" aria-hidden="true"></div>
<div class="lang-switcher">
    <div class="btn-group btn-group-sm" role="group" title="<?= t('lang.switch_tooltip') ?>">
        <a href="<?= SITE_URL ?>/change_lang.php?lang=en" class="btn btn-sm <?= LANG_CODE === 'en' ? 'btn-primary' : 'btn-link' ?>">EN</a>
        <a href="<?= SITE_URL ?>/change_lang.php?lang=ar" class="btn btn-sm <?= LANG_CODE === 'ar' ? 'btn-primary' : 'btn-link' ?>">ع</a>
    </div>
</div>
<div class="container login-shell">
    <div class="row justify-content-center align-items-center">
        <div class="col-lg-10 col-xl-9">
            <div class="card login-card">
                <div class="row no-gutters">
                    <div class="col-md-5 d-none d-md-block login-left text-center">
                        <div class="brand-badge mb-3"><i class="fas fa-compact-disc"></i></div>
                        <h2 class="brand-name mb-2"><?= e(trim((string)getSetting('company_name')) ?: t('brand.name')) ?></h2>
                        <p class="brand-tagline mb-4"><?= e(trim((string)getSetting('company_tagline', '')) ?: t('brand.tagline')) ?></p>
                        <hr style="border-color: rgba(148,163,184,.35);">
                        <ul class="feature-list mt-4">
                            <li><span class="fi"><i class="fas fa-check"></i></span><span><?= t('login.f1_availability') ?></span></li>
                            <li><span class="fi"><i class="fas fa-check"></i></span><span><?= t('login.f2_booking_payment') ?></span></li>
                            <li><span class="fi"><i class="fas fa-check"></i></span><span><?= t('login.f3_calendar_reports') ?></span></li>
                            <li><span class="fi"><i class="fas fa-check"></i></span><span><?= t('login.f4_whatsapp') ?></span></li>
                        </ul>
                    </div>
                    <div class="col-md-7 login-right">
                        <div class="mobile-brand text-center mb-4">
                            <div class="brand-badge mb-2" style="width:56px;height:56px;font-size:24px;"><i class="fas fa-compact-disc"></i></div>
                            <h4 class="brand-name mb-0"><?= e(trim((string)getSetting('company_name')) ?: t('brand.name')) ?></h4>
                        </div>
                        <h3 class="mb-1"><?= t('login.welcome_back') ?></h3>
                        <p class="subtitle mb-4"><?= t('auth.login_subtitle') ?></p>
                        <?php if ($error): ?>
                            <div class="alert alert-danger"><?= e($error) ?></div>
                        <?php endif; ?>
                        <form method="POST" action="<?= e($_SERVER['PHP_SELF']) ?>">
                            <?php csrf_field(); ?>
                            <div class="form-group">
                                <label><?= t('login.username_or_email') ?></label>
                                <div class="input-group input-group-lg">
                                    <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-user"></i></span></div>
                                    <input type="text" name="username" class="form-control form-control-lg" placeholder="<?= t('login.enter_username') ?>" required autofocus>
                                </div>
                            </div>
                            <div class="form-group">
                                <label><?= t('auth.password') ?></label>
                                <div class="input-group input-group-lg">
                                    <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-lock"></i></span></div>
                                    <input type="password" name="password" id="password" class="form-control form-control-lg" placeholder="<?= t('login.enter_password') ?>" required>
                                    <div class="input-group-append">
                                        <button class="btn pw-toggle" type="button" id="togglePassword" tabindex="-1" aria-label="<?= t('auth.password') ?>"><i class="fas fa-eye"></i></button>
                                    </div>
                                </div>
                            </div>
                            <div class="d-flex justify-content-between align-items-center mb-4">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" name="remember" class="custom-control-input" id="remember">
                                    <label class="custom-control-label" for="remember"><?= t('login.remember_me') ?></label>
                                </div>
                            </div>
                            <button type="submit" class="btn btn-primary btn-lg btn-block mb-3"><i class="fas fa-sign-in-alt mr-2 ml-2"></i><?= t('auth.login_btn') ?></button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
<script nonce="<?= csp_nonce() ?>">
document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('togglePassword');
    var inp = document.getElementById('password');
    if (!btn || !inp) { return; }
    btn.addEventListener('click', function () {
        var show = inp.getAttribute('type') === 'password';
        inp.setAttribute('type', show ? 'text' : 'password');
        var icon = btn.querySelector('i');
        if (icon) { icon.className = show ? 'fas fa-eye-slash' : 'fas fa-eye'; }
    });
});
</script>
<script src="https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js"></script><!-- SRI TODO -->
<script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.bundle.min.js"></script><!-- SRI TODO -->
</body>
</html>

<?php
require_once __DIR__ . '/config.php';
if (!isLoggedIn()) redirect(SITE_URL . '/login.php');
requirePermission('view_staff');
$page_title = t('title.staff');
$active_nav = 'staff';

ensure_staff_schema();
$canManage = hasPermission('manage_staff');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $canManage) {
    validate_csrf();
    $action = $_POST['action'] ?? '';
    $id = (int)($_POST['id'] ?? 0);

    if ($action === 'create' || $action === 'update') {
        $name = trim($_POST['name'] ?? '');
        $phone = trim($_POST['phone'] ?? '');
        $position = trim($_POST['position'] ?? '');
        $salary = (float)($_POST['monthly_salary'] ?? 0);
        $notes = trim($_POST['notes'] ?? '');
        $active = isset($_POST['active']) ? 1 : 0;
        if ($name === '') { setFlash('error', t('st.name_required')); redirect(SITE_URL . '/staff.php'); }
        if ($salary < 0) $salary = 0;
        if ($action === 'create') {
            $conn->prepare("INSERT INTO staff (name,phone,position,monthly_salary,notes,active) VALUES (?,?,?,?,?,?)")
                ->execute([$name, $phone, $position, $salary, $notes, $active]);
            auditLog('create', 'Staff', $conn->lastInsertId(), null, $_POST);
            setFlash('success', t('st.create_success'));
        } elseif ($id > 0) {
            $stmt = $conn->prepare("SELECT * FROM staff WHERE id = ?"); $stmt->execute([$id]); $old = $stmt->fetch();
            $conn->prepare("UPDATE staff SET name=?,phone=?,position=?,monthly_salary=?,notes=?,active=?,updated_at=NOW() WHERE id=?")
                ->execute([$name, $phone, $position, $salary, $notes, $active, $id]);
            auditLog('update', 'Staff', $id, $old, $_POST);
            setFlash('success', t('st.update_success'));
        }
        redirect(SITE_URL . '/staff.php');
    }

    if ($action === 'pay_salary') {
        $staffId = (int)($_POST['staff_id'] ?? 0);
        $month = trim($_POST['salary_month'] ?? '');
        $date = DateTime::createFromFormat('d/m/Y', $_POST['date'] ?? '');
        $method = trim($_POST['payment_method'] ?? '');
        $deduction = (float)($_POST['loan_deduction'] ?? 0);
        $ref = trim($_POST['reference'] ?? '');

        $stmt = $conn->prepare("SELECT * FROM staff WHERE id = ?"); $stmt->execute([$staffId]); $s = $stmt->fetch();
        if (!$s) { setFlash('error', t('st.not_found')); redirect(SITE_URL . '/staff.php'); }
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) { setFlash('error', t('st.month_required')); redirect(SITE_URL . '/staff.php'); }
        if (staff_salary_paid_for_month($staffId, $month)) { setFlash('error', t('st.already_paid')); redirect(SITE_URL . '/staff.php'); }
        if (staff_salary_expense_type_id() <= 0) { setFlash('error', t('st.salary_type_not_set')); redirect(SITE_URL . '/staff.php'); }
        if (!$date) $date = new DateTime();

        $res = staff_record_salary($s, $month, $date->format('Y-m-d'), $deduction, $method, $ref);
        auditLog('pay_salary', 'Staff', $staffId, null, ['month' => $month, 'salary' => (float)$s['monthly_salary'], 'deduction' => $res['applied'], 'net' => $res['net'], 'expense_id' => $res['expense_id']]);
        setFlash('success', t('st.pay_success'));
        redirect(SITE_URL . '/staff.php');
    }

    if ($action === 'pay_all') {
        $month = trim($_POST['salary_month'] ?? '');
        $date = DateTime::createFromFormat('d/m/Y', $_POST['date'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) { setFlash('error', t('st.month_required')); redirect(SITE_URL . '/staff.php'); }
        if (staff_salary_expense_type_id() <= 0) { setFlash('error', t('st.salary_type_not_set')); redirect(SITE_URL . '/staff.php'); }
        if (!$date) $date = new DateTime();

        $staffList = $conn->query("SELECT * FROM staff WHERE active = 1 ORDER BY name")->fetchAll();
        if (empty($staffList)) { setFlash('error', t('st.pay_all_none')); redirect(SITE_URL . '/staff.php'); }
        $created = 0; $skipped = 0;
        foreach ($staffList as $s) {
            if (staff_salary_paid_for_month((int)$s['id'], $month)) { $skipped++; continue; }
            staff_record_salary($s, $month, $date->format('Y-m-d'), staff_monthly_due((int)$s['id'], $month));
            $created++;
        }
        auditLog('pay_all', 'Staff', null, null, ['month' => $month, 'created' => $created, 'skipped' => $skipped]);
        setFlash('success', t('st.pay_all_done', ['created' => $created, 'skipped' => $skipped]));
        redirect(SITE_URL . '/staff.php');
    }
}

if (isset($_GET['deactivate']) && $canManage) {
    $id = (int)$_GET['deactivate'];
    $stmt = $conn->prepare("SELECT * FROM staff WHERE id = ?"); $stmt->execute([$id]); $old = $stmt->fetch();
    $conn->prepare("UPDATE staff SET active = 0, updated_at = NOW() WHERE id = ?")->execute([$id]);
    auditLog('deactivate', 'Staff', $id, $old, ['active' => 0]);
    setFlash('success', t('st.deactivated'));
    redirect(SITE_URL . '/staff.php');
}

// monthly_due / due_outstanding only count loans whose installments have started by
// the current month, so the Pay Salary dialog never deducts a future-start loan.
$curMonth = date('Y-m');
$rows = $conn->query("SELECT s.*,
    (SELECT COALESCE(SUM(amount - repaid_amount),0) FROM staff_loans WHERE staff_id = s.id AND status = 'open') AS outstanding,
    (SELECT COALESCE(SUM(amount - repaid_amount),0) FROM staff_loans WHERE staff_id = s.id AND status = 'open'
        AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= '$curMonth')) AS due_outstanding,
    (SELECT COALESCE(SUM(LEAST(amount / GREATEST(installments,1), amount - repaid_amount)),0) FROM staff_loans WHERE staff_id = s.id AND status = 'open' AND (amount - repaid_amount) > 0
        AND (start_date IS NULL OR DATE_FORMAT(start_date, '%Y-%m') <= '$curMonth')) AS monthly_due,
    (SELECT COUNT(*) FROM staff_loans WHERE staff_id = s.id) AS loan_count
    FROM staff s ORDER BY s.active DESC, s.name ASC")->fetchAll();
$salaryTypeId = staff_salary_expense_type_id();
$salaryTypeReady = $salaryTypeId > 0;

include SITE_PATH . '/includes/header.php';
echo flashMessages();
?>
<div class="row mb-3 align-items-end">
    <div class="col-md-6"><h1 class="page-title"><?= te('title.staff') ?></h1><p class="page-subtitle"><?= te('title.staff_sub') ?></p></div>
    <div class="col-md-6 text-md-right">
        <?php if (hasPermission('view_financials')): ?>
        <a href="<?= SITE_URL ?>/reports_staff_loans.php" class="btn btn-outline-info"><i class="fas fa-chart-bar mr-1"></i><?= te('nav.staff_loans_report') ?></a>
        <?php endif; ?>
        <?php if ($canManage): ?>
        <button class="btn btn-outline-primary" data-toggle="modal" data-target="#payAllModal" <?= $salaryTypeReady ? '' : 'disabled' ?>><i class="fas fa-calculator"></i> <?= te('st.pay_all') ?></button>
        <button class="btn btn-primary" data-toggle="modal" data-target="#staffModal" data-mode="create"><i class="fas fa-plus"></i> <?= te('st.new') ?></button>
        <?php endif; ?>
    </div>
</div>

<?php if (!$salaryTypeReady && $canManage): ?>
<div class="alert alert-warning d-flex align-items-center">
    <i class="fas fa-exclamation-triangle mr-2"></i>
    <div><?= te('st.salary_type_not_set') ?> <a href="<?= SITE_URL ?>/settings.php" class="alert-link"><?= te('nav.system_settings') ?></a></div>
</div>
<?php endif; ?>

<div class="card"><div class="card-body p-0"><div class="table-responsive">
<table class="table table-striped mb-0">
<thead><tr>
    <th><?= te('st.name') ?></th><th><?= te('th.position') ?></th><th><?= te('th.phone') ?></th>
    <th class="text-right"><?= te('st.monthly_salary') ?></th><th class="text-right"><?= te('th.outstanding') ?></th>
    <th><?= te('th.status') ?></th><th></th>
</tr></thead>
<tbody>
<?php if (empty($rows)): ?>
    <tr><td colspan="7" class="text-center text-muted py-5"><?= te('st.no_staff') ?></td></tr>
<?php else: foreach ($rows as $r): ?>
    <tr>
        <td class="font-weight-semibold"><?= e($r['name']) ?></td>
        <td><?= e($r['position'] ?: '-') ?></td>
        <td><?= e($r['phone'] ?: '-') ?></td>
        <td class="text-right"><?= formatMoney($r['monthly_salary']) ?></td>
        <td class="text-right">
            <?php if ((float)$r['outstanding'] > 0): ?>
                <span class="text-danger font-weight-semibold"><?= formatMoney($r['outstanding']) ?></span>
            <?php else: ?><span class="text-muted">-</span><?php endif; ?>
        </td>
        <td><?= $r['active'] ? '<span class="status-badge status-confirmed">'.te('inv.status_active').'</span>' : '<span class="status-badge status-canceled">'.te('inv.status_inactive').'</span>' ?></td>
        <td class="text-right">
            <a href="<?= SITE_URL ?>/staff_loans.php?staff_id=<?= $r['id'] ?>" class="btn btn-sm btn-outline-info" title="<?= te('st.loans') ?>"><i class="fas fa-hand-holding-usd"></i> <?= te('st.loans') ?><?= (int)$r['loan_count'] > 0 ? ' ('.(int)$r['loan_count'].')' : '' ?></a>
            <?php if ($canManage): ?>
            <button class="btn btn-sm btn-outline-success" onclick="openPay(<?= $r['id'] ?>)" title="<?= te('st.pay_salary') ?>" <?= $salaryTypeReady ? '' : 'disabled' ?>><i class="fas fa-money-bill-wave"></i> <?= te('st.pay_salary') ?></button>
            <button class="btn btn-sm btn-outline-secondary" onclick="editRow(<?= $r['id'] ?>)"><i class="fas fa-edit"></i></button>
            <?php if ($r['active']): ?>
            <a href="<?= SITE_URL ?>/staff.php?deactivate=<?= $r['id'] ?>" class="btn btn-sm btn-outline-danger confirm-delete"><i class="fas fa-user-slash"></i></a>
            <?php endif; ?>
            <?php endif; ?>
        </td>
    </tr>
<?php endforeach; endif; ?>
</tbody></table></div></div></div>

<?php if ($canManage): ?>
<!-- Staff add/edit modal -->
<div class="modal fade" id="staffModal" tabindex="-1"><div class="modal-dialog modal-lg modal-dialog-centered"><form class="modal-content" method="POST">
<?php csrf_field(); ?>
<div class="modal-header"><h5 class="modal-title" id="staffModalTitle"><?= te('st.new') ?></h5><button class="close" data-dismiss="modal">&times;</button></div>
<div class="modal-body">
<input type="hidden" name="action" id="formAction" value="create"><input type="hidden" name="id" id="formId" value="">
<div class="form-row">
    <div class="form-group col-md-6"><label><?= te('st.name') ?> *</label><input required name="name" id="fld_name" class="form-control"></div>
    <div class="form-group col-md-6"><label><?= te('st.monthly_salary') ?></label><input type="number" step="0.01" min="0" name="monthly_salary" id="fld_salary" class="form-control"></div>
    <div class="form-group col-md-6"><label><?= te('th.position') ?></label><input name="position" id="fld_position" class="form-control"></div>
    <div class="form-group col-md-6"><label><?= te('th.phone') ?></label><input name="phone" id="fld_phone" class="form-control"></div>
    <div class="form-group col-md-10"><label><?= te('th.notes') ?></label><textarea name="notes" id="fld_notes" rows="2" class="form-control"></textarea></div>
    <div class="form-group col-md-2 pt-2"><div class="custom-control custom-switch mt-4">
        <input type="checkbox" name="active" id="fld_active" class="custom-control-input" checked>
        <label class="custom-control-label" for="fld_active"><?= te('u.active') ?></label></div></div>
</div>
</div>
<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal"><?= te('common.cancel') ?></button>
<button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= te('common.save') ?></button></div>
</form></div></div>

<!-- Pay salary modal -->
<div class="modal fade" id="payModal" tabindex="-1"><div class="modal-dialog modal-lg modal-dialog-centered"><form class="modal-content" method="POST">
<?php csrf_field(); ?>
<input type="hidden" name="action" value="pay_salary">
<input type="hidden" name="staff_id" id="pay_staff_id">
<div class="modal-header"><h5 class="modal-title"><?= te('st.pay_salary') ?> — <span id="pay_staff_name"></span></h5><button class="close" data-dismiss="modal">&times;</button></div>
<div class="modal-body">
<div class="form-row">
    <div class="form-group col-md-4"><label><?= te('st.month') ?> *</label><input required type="month" name="salary_month" id="pay_month" class="form-control" value="<?= date('Y-m') ?>"></div>
    <div class="form-group col-md-4"><label><?= te('st.base_salary') ?></label><input type="text" id="pay_base" class="form-control" readonly></div>
    <div class="form-group col-md-4"><label><?= te('th.outstanding') ?></label><input type="text" id="pay_outstanding" class="form-control" readonly></div>
    <div class="form-group col-md-4"><label><?= te('st.deduction') ?></label><input type="number" step="0.01" min="0" name="loan_deduction" id="pay_deduction" class="form-control" value="0"></div>
    <div class="form-group col-md-4"><label><?= te('st.net_salary') ?></label><input type="text" id="pay_net" class="form-control font-weight-bold" readonly></div>
    <div class="form-group col-md-4"><label><?= te('exp.date') ?> *</label><input required name="date" id="pay_date" class="form-control datepicker" value="<?= date('d/m/Y') ?>" autocomplete="off"></div>
    <div class="form-group col-md-6"><label><?= te('exp.method') ?></label>
        <select name="payment_method" class="form-control">
            <option value=""><?= te('common.select_option') ?></option>
            <option value="Cash"><?= te('pm.cash') ?></option>
            <option value="Transfer"><?= te('pm.transfer') ?></option>
            <option value="CliQ"><?= te('pm.cliq') ?></option>
        </select></div>
    <div class="form-group col-md-6"><label><?= te('th.reference') ?></label><input name="reference" class="form-control"></div>
</div>
<div class="alert alert-info py-2 mb-0 small"><i class="fas fa-info-circle mr-1"></i><?= te('st.pay_hint') ?></div>
</div>
<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal"><?= te('common.cancel') ?></button>
<button type="submit" class="btn btn-success"><i class="fas fa-check mr-1"></i> <?= te('st.confirm_pay') ?></button></div>
</form></div></div>

<!-- Calculate all salaries modal -->
<div class="modal fade" id="payAllModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><form class="modal-content" method="POST">
<?php csrf_field(); ?>
<input type="hidden" name="action" value="pay_all">
<div class="modal-header"><h5 class="modal-title"><i class="fas fa-calculator mr-2"></i><?= te('st.pay_all_title') ?></h5><button class="close" data-dismiss="modal">&times;</button></div>
<div class="modal-body">
<div class="form-row">
    <div class="form-group col-md-6"><label><?= te('st.month') ?> *</label><input required type="month" name="salary_month" class="form-control" value="<?= date('Y-m') ?>"></div>
    <div class="form-group col-md-6"><label><?= te('exp.date') ?></label><input name="date" class="form-control datepicker" value="<?= date('d/m/Y') ?>" autocomplete="off"></div>
</div>
<div class="alert alert-info py-2 mb-0 small"><i class="fas fa-info-circle mr-1"></i><?= te('st.pay_all_hint') ?></div>
</div>
<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal"><?= te('common.cancel') ?></button>
<button type="submit" class="btn btn-primary"><i class="fas fa-check mr-1"></i> <?= te('st.pay_all_confirm') ?></button></div>
</form></div></div>

<script nonce="<?= csp_nonce() ?>">
var staffRows = <?= json_encode($rows, JSON_UNESCAPED_UNICODE) ?>;
function ymdToDmy(s) { if (!s) return ''; var m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? m[3].padStart(2,'0') + '/' + m[2].padStart(2,'0') + '/' + m[1] : s; }
function editRow(id) {
    var r = staffRows.find(x => x.id == id); if (!r) return;
    $('#staffModalTitle').text(<?= json_encode(t('st.edit')) ?>); $('#formAction').val('update'); $('#formId').val(id);
    $('#fld_name').val(r.name); $('#fld_salary').val(r.monthly_salary); $('#fld_position').val(r.position || '');
    $('#fld_phone').val(r.phone || ''); $('#fld_notes').val(r.notes || ''); $('#fld_active').prop('checked', parseInt(r.active) === 1);
    $('#staffModal').modal('show');
}
$('#staffModal').on('show.bs.modal', function(e) {
    var mode = (e && e.relatedTarget) ? $(e.relatedTarget).data('mode') || null : null;
    if (mode === 'create' || !$('#formId').val()) {
        $('#staffModalTitle').text(<?= json_encode(t('st.new')) ?>); $('#formAction').val('create'); $('#formId').val('');
        $('#staffModal form')[0].reset(); $('#fld_active').prop('checked', true);
    }
});
var paySalary = 0, payOutstanding = 0;
function payRecompute() {
    var d = parseFloat($('#pay_deduction').val()) || 0;
    if (d < 0) d = 0;
    var maxD = Math.min(paySalary, payOutstanding);
    if (d > maxD) { d = maxD; $('#pay_deduction').val(maxD); }
    $('#pay_net').val((paySalary - d).toFixed(2));
}
function openPay(id) {
    var r = staffRows.find(x => x.id == id); if (!r) return;
    paySalary = parseFloat(r.monthly_salary) || 0;
    payOutstanding = parseFloat(r.due_outstanding) || 0;
    var due = Math.min(parseFloat(r.monthly_due) || 0, paySalary, payOutstanding);
    $('#pay_staff_id').val(id); $('#pay_staff_name').text(r.name);
    $('#pay_base').val(paySalary.toFixed(2)); $('#pay_outstanding').val(payOutstanding.toFixed(2));
    $('#pay_deduction').val(due.toFixed(2)).attr('max', Math.min(paySalary, payOutstanding));
    $('#pay_month').val('<?= date('Y-m') ?>');
    payRecompute();
    $('#payModal').modal('show');
}
$('#pay_deduction').on('input', payRecompute);
</script>
<?php endif;
include SITE_PATH . '/includes/footer.php';
?>

<?php
require_once __DIR__ . '/config.php';
if (!isLoggedIn()) redirect(SITE_URL . '/login.php');
requirePermission('view_staff');
$page_title = t('title.staff_loans');
$active_nav = 'staff';

ensure_staff_schema();
$canManage = hasPermission('manage_staff');

$staffId = (int)($_GET['staff_id'] ?? $_POST['staff_id'] ?? 0);
$stmt = $conn->prepare("SELECT * FROM staff WHERE id = ?"); $stmt->execute([$staffId]); $staff = $stmt->fetch();
if (!$staff) { setFlash('error', t('st.not_found')); redirect(SITE_URL . '/staff.php'); }

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $canManage) {
    validate_csrf();
    $action = $_POST['action'] ?? '';
    $id = (int)($_POST['id'] ?? 0);
    $amount = (float)($_POST['amount'] ?? 0);
    $installments = (int)($_POST['installments'] ?? 1);
    if ($installments < 1) $installments = 1;
    $date = DateTime::createFromFormat('d/m/Y', $_POST['loan_date'] ?? '');
    $notes = trim($_POST['notes'] ?? '');

    if ($action === 'create_loan') {
        if ($amount <= 0) { setFlash('error', t('st.loan_amount_required')); redirect(SITE_URL . '/staff_loans.php?staff_id=' . $staffId); }
        if (!$date) $date = new DateTime();
        $conn->prepare("INSERT INTO staff_loans (staff_id,amount,installments,loan_date,notes,created_by) VALUES (?,?,?,?,?,?)")
            ->execute([$staffId, $amount, $installments, $date->format('Y-m-d'), $notes, $_SESSION['user_id']]);
        auditLog('create', 'StaffLoan', $conn->lastInsertId(), null, ['staff_id' => $staffId, 'amount' => $amount, 'installments' => $installments]);
        setFlash('success', t('st.loan_added'));
    } elseif ($action === 'update_loan' && $id > 0) {
        $stmt = $conn->prepare("SELECT * FROM staff_loans WHERE id = ? AND staff_id = ?"); $stmt->execute([$id, $staffId]); $old = $stmt->fetch();
        if ($old && (float)$old['repaid_amount'] <= 0) {
            if ($amount <= 0) { setFlash('error', t('st.loan_amount_required')); redirect(SITE_URL . '/staff_loans.php?staff_id=' . $staffId); }
            if (!$date) $date = new DateTime();
            $conn->prepare("UPDATE staff_loans SET amount=?, installments=?, loan_date=?, notes=?, updated_at=NOW() WHERE id=? AND staff_id=?")
                ->execute([$amount, $installments, $date->format('Y-m-d'), $notes, $id, $staffId]);
            auditLog('update', 'StaffLoan', $id, $old, $_POST);
            setFlash('success', t('common.updated'));
        } else {
            setFlash('error', t('st.loan_locked'));
        }
    } elseif ($action === 'pay_loan_cash' && $id > 0) {
        $stmt = $conn->prepare("SELECT * FROM staff_loans WHERE id = ? AND staff_id = ?"); $stmt->execute([$id, $staffId]); $loan = $stmt->fetch();
        if ($loan) {
            $remaining = round((float)$loan['amount'] - (float)$loan['repaid_amount'], 2);
            $pay = round((float)($_POST['cash_amount'] ?? 0), 2);
            if ($pay > $remaining) $pay = $remaining;
            if ($pay > 0) {
                $newRep = round((float)$loan['repaid_amount'] + $pay, 2);
                $status = $newRep >= (float)$loan['amount'] - 0.001 ? 'closed' : 'open';
                $conn->prepare("UPDATE staff_loans SET repaid_amount = ?, status = ?, updated_at = NOW() WHERE id = ?")
                    ->execute([$newRep, $status, $id]);
                auditLog('pay_cash', 'StaffLoan', $id, $loan, ['cash_amount' => $pay, 'repaid_amount' => $newRep, 'status' => $status]);
                setFlash('success', t('st.loan_cash_paid'));
            } else {
                setFlash('error', t('st.loan_cash_required'));
            }
        }
    }
    redirect(SITE_URL . '/staff_loans.php?staff_id=' . $staffId);
}

if (isset($_GET['delete']) && $canManage) {
    $id = (int)$_GET['delete'];
    $stmt = $conn->prepare("SELECT * FROM staff_loans WHERE id = ? AND staff_id = ?"); $stmt->execute([$id, $staffId]); $old = $stmt->fetch();
    if ($old && (float)$old['repaid_amount'] <= 0) {
        $conn->prepare("DELETE FROM staff_loans WHERE id = ? AND staff_id = ?")->execute([$id, $staffId]);
        auditLog('delete', 'StaffLoan', $id, $old);
        setFlash('success', t('common.deleted'));
    } else {
        setFlash('error', t('st.loan_locked'));
    }
    redirect(SITE_URL . '/staff_loans.php?staff_id=' . $staffId);
}

$stmt = $conn->prepare("SELECT * FROM staff_loans WHERE staff_id = ? ORDER BY loan_date DESC, id DESC");
$stmt->execute([$staffId]);
$loans = $stmt->fetchAll();

$totalLoans = 0; $totalRepaid = 0;
foreach ($loans as $l) { $totalLoans += (float)$l['amount']; $totalRepaid += (float)$l['repaid_amount']; }
$outstanding = $totalLoans - $totalRepaid;
$monthlyDue = staff_monthly_due($staffId);

include SITE_PATH . '/includes/header.php';
echo flashMessages();
?>
<div class="row mb-3 align-items-end">
    <div class="col-md-8">
        <h1 class="page-title"><?= te('title.staff_loans') ?></h1>
        <p class="page-subtitle"><?= e($staff['name']) ?><?= $staff['position'] ? ' · ' . e($staff['position']) : '' ?></p>
    </div>
    <div class="col-md-4 text-md-right">
        <a href="<?= SITE_URL ?>/staff.php" class="btn btn-outline-secondary"><i class="fas fa-arrow-left"></i> <?= te('st.back_to_staff') ?></a>
        <?php if ($canManage): ?><button class="btn btn-primary" data-toggle="modal" data-target="#loanModal" data-mode="create"><i class="fas fa-plus"></i> <?= te('st.add_loan') ?></button><?php endif; ?>
    </div>
</div>

<div class="row mb-3">
    <div class="col-6 col-md-4 col-lg mb-2"><div class="card"><div class="card-body py-3"><div class="text-muted small"><?= te('st.monthly_salary') ?></div><div class="h5 mb-0"><?= formatMoney($staff['monthly_salary']) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-2"><div class="card"><div class="card-body py-3"><div class="text-muted small"><?= te('st.total_loans') ?></div><div class="h5 mb-0"><?= formatMoney($totalLoans) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-2"><div class="card"><div class="card-body py-3"><div class="text-muted small"><?= te('st.total_repaid') ?></div><div class="h5 mb-0 text-success"><?= formatMoney($totalRepaid) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-2"><div class="card"><div class="card-body py-3"><div class="text-muted small"><?= te('th.outstanding') ?></div><div class="h5 mb-0 text-danger"><?= formatMoney($outstanding) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-2"><div class="card"><div class="card-body py-3"><div class="text-muted small"><?= te('st.monthly_deduction') ?></div><div class="h5 mb-0 text-primary"><?= formatMoney($monthlyDue) ?></div></div></div></div>
</div>

<div class="card"><div class="card-body p-0"><div class="table-responsive">
<table class="table table-striped mb-0">
<thead><tr>
    <th><?= te('th.date') ?></th><th class="text-right"><?= te('st.loan_amount') ?></th><th class="text-center"><?= te('st.installments') ?></th>
    <th class="text-right"><?= te('st.total_repaid') ?></th>
    <th class="text-right"><?= te('th.outstanding') ?></th><th><?= te('th.notes') ?></th><th><?= te('th.status') ?></th><th></th>
</tr></thead>
<tbody>
<?php if (empty($loans)): ?>
    <tr><td colspan="8" class="text-center text-muted py-5"><?= te('st.no_loans') ?></td></tr>
<?php else: foreach ($loans as $l):
    $rep = (float)$l['repaid_amount']; $out = (float)$l['amount'] - $rep;
    $inst = max(1, (int)$l['installments']); $per = (float)$l['amount'] / $inst;
    $paidInst = $per > 0 ? min($inst, (int)floor($rep / $per + 0.0001)) : 0; ?>
    <tr>
        <td><?= formatDate($l['loan_date']) ?></td>
        <td class="text-right"><?= formatMoney($l['amount']) ?></td>
        <td class="text-center"><?= $inst ?><div class="small text-muted"><?= te('st.installment_amount') ?>: <?= formatMoney($per) ?></div></td>
        <td class="text-right"><?= formatMoney($rep) ?><div class="small text-muted"><?= $paidInst ?> / <?= $inst ?></div></td>
        <td class="text-right font-weight-semibold <?= $out > 0 ? 'text-danger' : 'text-muted' ?>"><?= formatMoney($out) ?></td>
        <td><?= e($l['notes'] ?? '-') ?></td>
        <td><?= $l['status'] === 'open' ? '<span class="status-badge status-pending">'.te('st.loan_open').'</span>' : '<span class="status-badge status-confirmed">'.te('st.loan_closed').'</span>' ?></td>
        <td class="text-right">
            <?php if ($canManage && $out > 0): ?>
            <button class="btn btn-sm btn-outline-success" onclick="openCash(<?= $l['id'] ?>)" title="<?= te('st.pay_cash') ?>"><i class="fas fa-hand-holding-usd"></i></button>
            <?php endif; ?>
            <?php if ($canManage && $rep <= 0): ?>
            <button class="btn btn-sm btn-outline-secondary" onclick="editLoan(<?= $l['id'] ?>)"><i class="fas fa-edit"></i></button>
            <a href="<?= SITE_URL ?>/staff_loans.php?staff_id=<?= $staffId ?>&delete=<?= $l['id'] ?>" class="btn btn-sm btn-outline-danger confirm-delete"><i class="fas fa-trash"></i></a>
            <?php endif; ?>
        </td>
    </tr>
<?php endforeach; endif; ?>
</tbody></table></div></div></div>

<?php if ($canManage): ?>
<div class="modal fade" id="loanModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><form class="modal-content" method="POST">
<?php csrf_field(); ?>
<input type="hidden" name="staff_id" value="<?= $staffId ?>">
<div class="modal-header"><h5 class="modal-title" id="loanModalTitle"><?= te('st.add_loan') ?></h5><button class="close" data-dismiss="modal">&times;</button></div>
<div class="modal-body">
<input type="hidden" name="action" id="loanAction" value="create_loan"><input type="hidden" name="id" id="loanId" value="">
<div class="form-row">
    <div class="form-group col-md-4"><label><?= te('st.loan_amount') ?> *</label><input required type="number" step="0.01" min="0.01" name="amount" id="fld_amount" class="form-control"></div>
    <div class="form-group col-md-4"><label><?= te('st.installments') ?> *</label><input required type="number" step="1" min="1" name="installments" id="fld_installments" class="form-control" value="1"><small class="text-muted d-block" id="fld_per_installment"></small></div>
    <div class="form-group col-md-4"><label><?= te('st.loan_date') ?> *</label><input required name="loan_date" id="fld_loan_date" class="form-control datepicker" value="<?= date('d/m/Y') ?>" autocomplete="off"></div>
    <div class="form-group col-md-12"><label><?= te('th.notes') ?></label><textarea name="notes" id="fld_notes" rows="2" class="form-control"></textarea></div>
</div>
<small class="text-muted"><i class="fas fa-info-circle mr-1"></i><?= te('st.installment_hint') ?></small>
</div>
<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal"><?= te('common.cancel') ?></button>
<button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= te('common.save') ?></button></div>
</form></div></div>

<!-- Cash loan payment (paid outside the salary deduction) -->
<div class="modal fade" id="payCashModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><form class="modal-content" method="POST">
<?php csrf_field(); ?>
<input type="hidden" name="action" value="pay_loan_cash">
<input type="hidden" name="staff_id" value="<?= $staffId ?>">
<input type="hidden" name="id" id="cashLoanId" value="">
<div class="modal-header"><h5 class="modal-title"><i class="fas fa-hand-holding-usd mr-2"></i><?= te('st.pay_cash_title') ?></h5><button class="close" data-dismiss="modal">&times;</button></div>
<div class="modal-body">
<div class="alert alert-secondary py-2 mb-3 small" id="cashLoanInfo"></div>
<div class="form-row">
    <div class="form-group col-md-6"><label><?= te('st.cash_amount') ?> *</label><input required type="number" step="0.01" min="0.01" name="cash_amount" id="cash_amount" class="form-control"></div>
    <div class="form-group col-md-6"><label><?= te('st.loan_date') ?></label><input name="loan_date" id="cash_date" class="form-control datepicker" value="<?= date('d/m/Y') ?>" autocomplete="off"></div>
</div>
<div class="mb-1 small font-weight-semibold" id="cashRemaining"></div>
<small class="text-muted"><i class="fas fa-info-circle mr-1"></i><?= te('st.cash_hint') ?></small>
</div>
<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal"><?= te('common.cancel') ?></button>
<button type="submit" class="btn btn-success"><i class="fas fa-check mr-1"></i> <?= te('st.pay_cash_confirm') ?></button></div>
</form></div></div>

<script nonce="<?= csp_nonce() ?>">
var loans = <?= json_encode($loans, JSON_UNESCAPED_UNICODE) ?>;
var curSym = <?= json_encode(getSetting('currency_symbol', '') ?: 'JOD') ?>;
function ymdToDmy(s) { if (!s) return ''; var m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? m[3].padStart(2,'0') + '/' + m[2].padStart(2,'0') + '/' + m[1] : s; }
function updateLoanPer() {
    var amt = parseFloat($('#fld_amount').val()) || 0;
    var n = parseInt($('#fld_installments').val(), 10) || 1; if (n < 1) n = 1;
    $('#fld_per_installment').text(amt > 0 ? <?= json_encode(t('st.installment_amount')) ?> + ': ' + curSym + ' ' + (amt / n).toFixed(2) : '');
}
$('#fld_amount, #fld_installments').on('input', updateLoanPer);
function openCash(id) {
    var r = loans.find(x => x.id == id); if (!r) return;
    var inst = Math.max(1, parseInt(r.installments || 1, 10));
    var amt = parseFloat(r.amount) || 0;
    var per = amt / inst;
    var rep = parseFloat(r.repaid_amount) || 0;
    var remaining = Math.max(0, amt - rep);
    $('#cashLoanId').val(id);
    $('#cashLoanInfo').html(
        '<strong>' + <?= json_encode(t('st.loan_amount')) ?> + ':</strong> ' + curSym + ' ' + amt.toFixed(2) +
        ' &middot; <strong>' + <?= json_encode(t('st.installments')) ?> + ':</strong> ' + inst + ' &times; ' + curSym + ' ' + per.toFixed(2) +
        ' &middot; <strong>' + <?= json_encode(t('st.total_repaid')) ?> + ':</strong> ' + curSym + ' ' + rep.toFixed(2));
    $('#cashRemaining').text(curSym + ' ' + remaining.toFixed(2));
    $('#cash_amount').val(Math.min(per, remaining).toFixed(2)).attr('max', remaining.toFixed(2));
    $('#cash_date').val('<?= date('d/m/Y') ?>');
    $('#payCashModal').modal('show');
}
function editLoan(id) {
    var r = loans.find(x => x.id == id); if (!r) return;
    $('#loanModalTitle').text(<?= json_encode(t('st.edit_loan')) ?>); $('#loanAction').val('update_loan'); $('#loanId').val(id);
    $('#fld_amount').val(r.amount); $('#fld_installments').val(r.installments || 1); $('#fld_loan_date').val(ymdToDmy(r.loan_date)); $('#fld_notes').val(r.notes || '');
    updateLoanPer();
    $('#loanModal').modal('show');
}
$('#loanModal').on('show.bs.modal', function(e) {
    var mode = (e && e.relatedTarget) ? $(e.relatedTarget).data('mode') || null : null;
    if (mode === 'create' || !$('#loanId').val()) {
        $('#loanModalTitle').text(<?= json_encode(t('st.add_loan')) ?>); $('#loanAction').val('create_loan'); $('#loanId').val('');
        $('#loanModal form')[0].reset(); $('#fld_loan_date').val('<?= date('d/m/Y') ?>'); $('#fld_installments').val(1);
        updateLoanPer();
    }
});
</script>
<?php endif;
include SITE_PATH . '/includes/footer.php';
?>

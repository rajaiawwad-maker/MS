<?php
require_once __DIR__ . '/config.php';
if (!isLoggedIn()) redirect(SITE_URL . '/login.php');
requirePermission('view_financials');

$page_title = t('title.staff_loans_report');
$active_nav = 'reports';

ensure_staff_schema();

$df = isset($_GET['date_from']) && trim($_GET['date_from']) !== '' ? $_GET['date_from'] : '';
$dt = isset($_GET['date_to']) && trim($_GET['date_to']) !== '' ? $_GET['date_to'] : '';
$staffId = (int)($_GET['staff_id'] ?? 0);
$status = $_GET['status'] ?? '';

$where = []; $params = [];
if ($df !== '') { $d = DateTime::createFromFormat('d/m/Y', $df); if ($d) { $where[] = "l.loan_date >= ?"; $params[] = $d->format('Y-m-d'); } }
if ($dt !== '') { $d = DateTime::createFromFormat('d/m/Y', $dt); if ($d) { $where[] = "l.loan_date <= ?"; $params[] = $d->format('Y-m-d'); } }
if ($staffId > 0) { $where[] = "l.staff_id = ?"; $params[] = $staffId; }
if ($status === 'open' || $status === 'closed') { $where[] = "l.status = ?"; $params[] = $status; }

$sql = "SELECT l.*, s.name AS staff_name, s.position AS staff_position
    FROM staff_loans l INNER JOIN staff s ON l.staff_id = s.id
    WHERE " . (count($where) ? implode(' AND ', $where) : '1=1') . "
    ORDER BY s.name ASC, l.loan_date DESC, l.id DESC";
$stmt = $conn->prepare($sql);
$stmt->execute($params);
$detail = $stmt->fetchAll();

// Employee summary (aggregated from the filtered loan detail).
$summary = [];
foreach ($detail as $r) {
    $sid = (int)$r['staff_id'];
    if (!isset($summary[$sid])) {
        $summary[$sid] = ['staff_id' => $sid, 'name' => $r['staff_name'], 'position' => $r['staff_position'],
            'loans' => 0, 'total' => 0.0, 'installments' => 0, 'paid' => 0.0, 'outstanding' => 0.0];
    }
    $summary[$sid]['loans']++;
    $summary[$sid]['total'] += (float)$r['amount'];
    $summary[$sid]['installments'] += max(1, (int)$r['installments']);
    $summary[$sid]['paid'] += (float)$r['repaid_amount'];
    $summary[$sid]['outstanding'] += (float)$r['amount'] - (float)$r['repaid_amount'];
}

$totLoans = 0; $totAmount = 0.0; $totInst = 0; $totPaid = 0.0; $totOut = 0.0;
foreach ($summary as $s) {
    $totLoans += $s['loans']; $totAmount += $s['total']; $totInst += $s['installments'];
    $totPaid += $s['paid']; $totOut += $s['outstanding'];
}

$staffList = $conn->query("SELECT id, name FROM staff ORDER BY name")->fetchAll();

if (isset($_GET['export']) && $_GET['export'] === 'csv') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="staff_loans_report_'.date('Ymd').'.csv"');
    header('Pragma: no-cache');
    header('Expires: 0');
    echo "\xEF\xBB\xBF";
    $out = fopen('php://output', 'w');
    fputcsv($out, [t('st.name'), t('th.date'), t('st.start_date'), t('st.loan_amount'), t('st.installments'), t('st.installment_amount'), t('st.paid_amount'), t('th.outstanding'), t('th.status')]);
    foreach ($detail as $r) {
        $inst = max(1, (int)$r['installments']);
        $outstanding = (float)$r['amount'] - (float)$r['repaid_amount'];
        fputcsv($out, [$r['staff_name'], $r['loan_date'], $r['start_date'] ?: $r['loan_date'], $r['amount'], $inst, round((float)$r['amount'] / $inst, 2),
            $r['repaid_amount'], $outstanding, $r['status'] === 'open' ? t('st.loan_open') : t('st.loan_closed')]);
    }
    fputcsv($out, []);
    fputcsv($out, [t('rep.totals'), '', '', $totAmount, $totInst, '', $totPaid, $totOut]);
    fclose($out);
    exit;
}

include SITE_PATH . '/includes/header.php';
echo flashMessages();
?>
<div class="row mb-3 align-items-end">
    <div class="col-md-6">
        <h1 class="page-title"><?= te('title.staff_loans_report') ?></h1>
        <p class="page-subtitle"><?= te('title.staff_loans_report_sub') ?></p>
    </div>
    <div class="col-md-6 text-md-right">
        <a href="<?= e($_SERVER['REQUEST_URI']) ?><?= strpos($_SERVER['REQUEST_URI'], '?') ? '&' : '?' ?>export=csv" class="btn btn-outline-success mb-2"><i class="fas fa-file-csv mr-1"></i> <?= te('common.export_csv') ?></a>
        <a href="<?= SITE_URL ?>/staff.php" class="btn btn-outline-secondary mb-2"><i class="fas fa-user-tie mr-1"></i> <?= te('nav.staff') ?></a>
    </div>
</div>

<form method="GET" class="card filter-row mb-3">
<div class="row align-items-end">
    <div class="col-md-2 mb-2"><label class="small font-weight-semibold"><?= te('field.from') ?></label><input name="date_from" class="form-control datepicker" value="<?= e($df) ?>" autocomplete="off"></div>
    <div class="col-md-2 mb-2"><label class="small font-weight-semibold"><?= te('field.to') ?></label><input name="date_to" class="form-control datepicker" value="<?= e($dt) ?>" autocomplete="off"></div>
    <div class="col-md-3 mb-2"><label class="small font-weight-semibold"><?= te('nav.staff') ?></label>
        <select name="staff_id" class="form-control select2"><option value=""><?= te('common.all') ?></option>
            <?php foreach ($staffList as $sp): ?><option value="<?= $sp['id'] ?>" <?= $staffId === (int)$sp['id'] ? 'selected' : '' ?>><?= e($sp['name']) ?></option><?php endforeach; ?>
        </select></div>
    <div class="col-md-2 mb-2"><label class="small font-weight-semibold"><?= te('th.status') ?></label>
        <select name="status" class="form-control">
            <option value=""><?= te('common.all') ?></option>
            <option value="open" <?= $status === 'open' ? 'selected' : '' ?>><?= te('st.loan_open') ?></option>
            <option value="closed" <?= $status === 'closed' ? 'selected' : '' ?>><?= te('st.loan_closed') ?></option>
        </select></div>
    <div class="col-md-3 mb-2">
        <div class="btn-group btn-block"><button class="btn btn-primary" style="width:50%"><i class="fas fa-filter"></i> <?= te('common.filter') ?></button>
        <a href="<?= SITE_URL ?>/reports_staff_loans.php" class="btn btn-outline-secondary" style="width:50%"><?= te('common.reset') ?></a></div>
    </div>
</div>
</form>

<div class="row mb-4">
    <div class="col-6 col-md-4 col-lg mb-3"><div class="card kpi-card"><div class="card-body"><div class="kpi-label"><?= te('st.total_loans') ?></div><div class="kpi-value mt-1 text-primary"><?= formatMoney($totAmount) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-3"><div class="card kpi-card"><div class="card-body"><div class="kpi-label"><?= te('st.total_installments') ?></div><div class="kpi-value mt-1"><?= (int)$totInst ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-3"><div class="card kpi-card"><div class="card-body"><div class="kpi-label"><?= te('st.paid_amount') ?></div><div class="kpi-value mt-1 text-success"><?= formatMoney($totPaid) ?></div></div></div></div>
    <div class="col-6 col-md-4 col-lg mb-3"><div class="card kpi-card"><div class="card-body"><div class="kpi-label"><?= te('th.outstanding') ?></div><div class="kpi-value mt-1 text-danger"><?= formatMoney($totOut) ?></div></div></div></div>
</div>

<div class="row mb-4">
    <div class="col-lg-8">
        <div class="card mb-3">
            <div class="card-header"><i class="fas fa-users mr-2"></i><?= te('rep.employee_summary') ?></div>
            <div class="card-body p-0"><div class="table-responsive">
            <table class="table table-striped mb-0"><thead><tr>
                <th><?= te('st.name') ?></th><th class="text-center"><?= te('st.loans') ?></th><th class="text-right"><?= te('st.total_loans') ?></th>
                <th class="text-center"><?= te('st.total_installments') ?></th><th class="text-right"><?= te('st.paid_amount') ?></th><th class="text-right"><?= te('th.outstanding') ?></th>
            </tr></thead><tbody>
            <?php if (empty($summary)): ?><tr><td colspan="6" class="text-center text-muted py-5"><?= te('common.no_records') ?></td></tr>
            <?php else: foreach ($summary as $s): ?>
                <tr>
                    <td class="font-weight-semibold"><?= e($s['name']) ?><?= $s['position'] ? '<div class="small text-muted">' . e($s['position']) . '</div>' : '' ?></td>
                    <td class="text-center"><?= (int)$s['loans'] ?></td>
                    <td class="text-right"><?= formatMoney($s['total']) ?></td>
                    <td class="text-center"><?= (int)$s['installments'] ?></td>
                    <td class="text-right text-success"><?= formatMoney($s['paid']) ?></td>
                    <td class="text-right font-weight-semibold <?= $s['outstanding'] > 0 ? 'text-danger' : 'text-muted' ?>"><?= formatMoney($s['outstanding']) ?></td>
                </tr>
            <?php endforeach; endif; ?>
            </tbody><tfoot><tr class="bg-light font-weight-bold">
                <td class="text-right"><?= te('rep.totals') ?></td>
                <td class="text-center"><?= (int)$totLoans ?></td>
                <td class="text-right text-primary"><?= formatMoney($totAmount) ?></td>
                <td class="text-center"><?= (int)$totInst ?></td>
                <td class="text-right text-success"><?= formatMoney($totPaid) ?></td>
                <td class="text-right text-danger"><?= formatMoney($totOut) ?></td>
            </tr></tfoot></table>
            </div></div>
        </div>

        <div class="card">
            <div class="card-header"><i class="fas fa-hand-holding-usd mr-2"></i><?= te('rep.loan_detail') ?></div>
            <div class="card-body p-0"><div class="table-responsive">
            <table class="table table-striped mb-0"><thead><tr>
                <th><?= te('th.date') ?></th><th><?= te('st.start_date') ?></th><th><?= te('st.name') ?></th><th class="text-right"><?= te('st.loan_amount') ?></th>
                <th class="text-center"><?= te('st.installments') ?></th><th class="text-right"><?= te('st.paid_amount') ?></th>
                <th class="text-right"><?= te('th.outstanding') ?></th><th><?= te('th.status') ?></th>
            </tr></thead><tbody>
            <?php if (empty($detail)): ?><tr><td colspan="8" class="text-center text-muted py-5"><?= te('st.no_loans') ?></td></tr>
            <?php else: foreach ($detail as $r):
                $inst = max(1, (int)$r['installments']);
                $per = (float)$r['amount'] / $inst;
                $outstanding = (float)$r['amount'] - (float)$r['repaid_amount']; ?>
                <tr>
                    <td><?= formatDate($r['loan_date']) ?></td>
                    <td><?= formatDate($r['start_date'] ?: $r['loan_date']) ?></td>
                    <td><?= e($r['staff_name']) ?></td>
                    <td class="text-right"><?= formatMoney($r['amount']) ?></td>
                    <td class="text-center"><?= (int)$inst ?><div class="small text-muted"><?= te('st.installment_amount') ?>: <?= formatMoney($per) ?></div></td>
                    <td class="text-right text-success"><?= formatMoney($r['repaid_amount']) ?></td>
                    <td class="text-right font-weight-semibold <?= $outstanding > 0 ? 'text-danger' : 'text-muted' ?>"><?= formatMoney($outstanding) ?></td>
                    <td><?= $r['status'] === 'open' ? '<span class="status-badge status-pending">'.te('st.loan_open').'</span>' : '<span class="status-badge status-confirmed">'.te('st.loan_closed').'</span>' ?></td>
                </tr>
            <?php endforeach; endif; ?>
            </tbody><tfoot><tr class="bg-light font-weight-bold">
                <td colspan="3" class="text-right"><?= te('rep.totals') ?></td>
                <td class="text-right text-primary"><?= formatMoney($totAmount) ?></td>
                <td class="text-center"><?= (int)$totInst ?></td>
                <td class="text-right text-success"><?= formatMoney($totPaid) ?></td>
                <td class="text-right text-danger"><?= formatMoney($totOut) ?></td><td></td>
            </tr></tfoot></table>
            </div></div>
        </div>
    </div>
    <div class="col-lg-4">
        <div class="card">
            <div class="card-header"><i class="fas fa-chart-pie mr-2"></i><?= te('st.paid_amount') ?> / <?= te('th.outstanding') ?></div>
            <div class="card-body">
                <div class="chart-container" style="height:280px"><canvas id="loanChart"></canvas></div>
                <table class="table table-sm mt-3 mb-0"><tbody>
                    <tr><td class="font-weight-semibold"><?= te('st.paid_amount') ?></td><td class="text-right text-success"><?= formatMoney($totPaid) ?></td></tr>
                    <tr><td class="font-weight-semibold"><?= te('th.outstanding') ?></td><td class="text-right text-danger"><?= formatMoney($totOut) ?></td></tr>
                </tbody></table>
            </div>
        </div>
    </div>
</div>
<script>
$(function() {
    var isRTL = document.documentElement.dir === 'rtl';
    var c = document.getElementById('loanChart');
    if (c) new Chart(c, {
        type: 'doughnut',
        data: {
            labels: [<?= json_encode(t('st.paid_amount')) ?>, <?= json_encode(t('th.outstanding')) ?>],
            datasets: [{ data: [<?= (float)$totPaid ?>, <?= (float)$totOut ?>], backgroundColor: ['#28a745', '#dc3545'] }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            legend: { position: 'bottom', labels: { rtl: isRTL, textDirection: isRTL ? 'rtl' : 'ltr' } }
        }
    });
});
</script>
<?php include SITE_PATH . '/includes/footer.php';

        </div>
    </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.bundle.min.js"></script><!-- SRI TODO -->
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script><!-- SRI TODO -->
<script src="https://cdn.jsdelivr.net/npm/flatpickr"></script><!-- SRI TODO -->
<script src="https://cdn.jsdelivr.net/npm/chart.js@2.9.4/dist/Chart.min.js"></script><!-- SRI TODO -->
<script src="<?= SITE_URL ?>/assets/js/app.js?v=<?= md5_file(__DIR__ . '/../assets/js/app.js') ?>"></script>
<script nonce="<?= csp_nonce() ?>">
    $(function() {
        function isMobile() { return window.matchMedia('(max-width: 767.98px)').matches; }
        $('#sidebarCollapse').on('click', function() {
            $('#sidebar, #content').toggleClass('active');
            if (isMobile()) {
                if ($('#sidebar').hasClass('active')) {
                    $('#sidebarOverlay').addClass('show');
                } else {
                    $('#sidebarOverlay').removeClass('show');
                }
            }
        });
        $('#sidebarOverlay').on('click', function() {
            $('#sidebar, #content').removeClass('active');
            $(this).removeClass('show');
        });
        $(window).on('resize', function() {
            if (!isMobile()) $('#sidebarOverlay').removeClass('show');
        });
        $('.select2').select2({ theme: 'bootstrap', width: '100%' });
        $('.datepicker').flatpickr({ dateFormat: 'd/m/Y' });
        $('.datetimepicker').flatpickr({ dateFormat: 'd/m/Y H:i', enableTime: true, time_24hr: true });
        $('[data-toggle="tooltip"]').tooltip();
        setTimeout(function() { $(".alert:not(.alert-important)").fadeOut(3000); }, 2000);
    });
</script>
<?php if (hasPermission('manage_settings')): ?>
<script nonce="<?= csp_nonce() ?>">
(function($) {
    'use strict';
    var FR_PAGE = <?= json_encode(currentFormPage()) ?>;
    var FR_API  = <?= json_encode(SITE_URL . '/ajax_field_rule.php') ?>;
    var FR_CSRF = <?= json_encode(csrf_token()) ?>;
    var FR_TXT  = {
        required: <?= json_encode(t('fr.now_required')) ?>,
        optional: <?= json_encode(t('fr.now_optional')) ?>,
        hint:     <?= json_encode(t('fr.admin_hint')) ?>
    };
    var SKIP = { action: 1, id: 1, csrf_token: 1, save: 1, save_and_whatsapp: 1, q: 1, search: 1, page: 1, filter: 1 };
    var SEL = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea';

    function fieldName($in) { return ($in.attr('name') || '').trim(); }

    function inputForLabel($label) {
        var forId = $label.attr('for');
        if (forId) {
            var $byFor = $('#' + forId.replace(/([^\w\-])/g, '\\$1'));
            if ($byFor.length) return $byFor.first();
        }
        var $scope = $label.closest('.form-group, .form-check, .input-group');
        if (!$scope.length) $scope = $label.parent();
        var $in = $scope.find(SEL).filter(function() { return !!fieldName($(this)); }).first();
        if (!$in.length) $in = $label.nextAll(SEL).filter(function() { return !!fieldName($(this)); }).first();
        if (!$in.length) $in = $label.prevAll(SEL).filter(function() { return !!fieldName($(this)); }).first();
        return $in;
    }

    function labelForInput($in) {
        var id = $in.attr('id');
        if (id) {
            var $l = $('label[for="' + id + '"]');
            if ($l.length) return $l.first();
        }
        var $scope = $in.closest('.form-group, .form-check');
        if ($scope.length) {
            var $gl = $scope.find('label').first();
            if ($gl.length) return $gl;
        }
        return $in.prevAll('label').first();
    }

    function markRequired($in, required, $label) {
        var name = fieldName($in);
        if (!name || SKIP[name]) return;
        $in.prop('required', !!required);
        if (!$label || !$label.length) $label = labelForInput($in);
        $label.find('.fr-star').remove();
        if (required && $label.length) {
            $label.append(' <span class="text-danger fr-star" title="' + FR_TXT.hint + '">*</span>');
        }
    }

    function toast(msg, ok) {
        var $t = $('<div></div>').text(msg).css({
            position: 'fixed', zIndex: 1080, right: '20px', bottom: '20px',
            padding: '10px 16px', borderRadius: '6px', color: '#fff', fontSize: '14px',
            background: ok ? '#28a745' : '#dc3545', boxShadow: '0 4px 14px rgba(0,0,0,.25)'
        });
        $('body').append($t);
        setTimeout(function() { $t.fadeOut(300, function() { $(this).remove(); }); }, 1800);
    }

    $(function() {
        // Apply stored rules on load so required markers persist.
        $.getJSON(FR_API + '?page=' + encodeURIComponent(FR_PAGE), function(res) {
            if (!res || !res.ok || !res.required || !res.required.length) return;
            var set = {};
            res.required.forEach(function(f) { set[f] = true; });
            $(SEL).each(function() {
                var n = fieldName($(this));
                if (n && set[n]) markRequired($(this), true);
            });
        });

        // Admin hint on form labels (only where no title already exists).
        $('form label').each(function() {
            var $l = $(this);
            if (!$l.attr('title')) $l.attr('title', FR_TXT.hint);
        });

        // Double-click a label to toggle the field's mandatory state.
        $(document).on('dblclick', 'form label', function(e) {
            var $label = $(this);
            var $in = inputForLabel($label);
            if (!$in || !$in.length) return;
            var name = fieldName($in);
            if (!name || SKIP[name]) return;
            e.preventDefault();
            var makeRequired = !$in.prop('required');
            $.post(FR_API, { page: FR_PAGE, field: name, required: makeRequired ? 1 : 0, csrf_token: FR_CSRF })
                .done(function(res) {
                    if (res && res.ok) {
                        markRequired($in, !!res.required, $label);
                        toast(res.required ? FR_TXT.required : FR_TXT.optional, !!res.required);
                    } else {
                        toast((res && res.error) ? res.error : 'Error', false);
                    }
                })
                .fail(function() { toast('Request failed', false); });
        });
    });
})(jQuery);
</script>
<?php endif; ?>
</body>
</html>

// --- BUTTON SIZER MODULE ---
// Allows users to scale game buttons (d-pad, skill action button, gun button) from 30% to 200%

(function () {
    window.buttonScalePercent = parseInt(localStorage.getItem('ordal_btn_scale') || '100', 10);
    const originalDimensions = new Map();

    function getControlButtons() {
        return document.querySelectorAll('#controls .d-btn, #controls .btn-passive-action, #mobileGunBtn');
    }

    function updateButtonScale(newPercent) {
        newPercent = Math.max(30, Math.min(200, parseInt(newPercent, 10) || 100));
        window.buttonScalePercent = newPercent;

        const display = document.getElementById('btnScaleDisplay');
        if (display) display.innerText = newPercent + '%';

        const scaleFactor = newPercent / 100;
        const buttons = getControlButtons();
        buttons.forEach(btn => {
            if (!originalDimensions.has(btn)) {
                const style = window.getComputedStyle(btn);
                const w = parseFloat(style.width) || (btn.classList.contains('btn-passive-action') ? 64 : 50);
                const h = parseFloat(style.height) || w;
                const fs = parseFloat(style.fontSize) || 20;
                originalDimensions.set(btn, { width: w, height: h, fontSize: fs });
            }
            const orig = originalDimensions.get(btn);
            btn.style.width = Math.round(orig.width * scaleFactor) + 'px';
            btn.style.height = Math.round(orig.height * scaleFactor) + 'px';
            btn.style.fontSize = Math.round(orig.fontSize * scaleFactor) + 'px';
        });

        try {
            localStorage.setItem('ordal_btn_scale', newPercent.toString());
        } catch (e) { }
    }

    function restoreButtonScale() {
        const saved = window.buttonScalePercent;
        setTimeout(() => {
            const slider = document.getElementById('btnScaleSlider');
            if (slider) {
                slider.min = '30';
                slider.max = '200';
                slider.value = saved;
            }
            const display = document.getElementById('btnScaleDisplay');
            if (display) display.innerText = saved + '%';
            if (saved !== 100) updateButtonScale(saved);
        }, 120);
    }

    window.updateButtonScale = updateButtonScale;
    window.restoreButtonScale = restoreButtonScale;

    window.addEventListener('load', restoreButtonScale);
    window.addEventListener('DOMContentLoaded', restoreButtonScale);

    const observer = new MutationObserver(() => {
        if (window.buttonScalePercent && window.buttonScalePercent !== 100) {
            getControlButtons().forEach(btn => {
                if (!originalDimensions.has(btn)) {
                    updateButtonScale(window.buttonScalePercent);
                }
            });
        }
    });

    setTimeout(() => {
        const controls = document.getElementById('controls');
        if (controls) observer.observe(controls, { childList: true, subtree: true });
    }, 500);
})();

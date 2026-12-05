// --- BUTTON SIZER MODULE ---
// Allows users to scale game buttons (d-pad, action buttons) from 10% to 150%

(function () {
    // Global button scale state (default 100%)
    window.buttonScalePercent = parseInt(localStorage.getItem('ordal_btn_scale') || '100');

    // Store original button dimensions
    const originalDimensions = new Map();

    function updateButtonScale(newPercent) {
        newPercent = Math.max(10, Math.min(150, parseInt(newPercent)));
        window.buttonScalePercent = newPercent;

        // Update display
        const display = document.getElementById('btnScaleDisplay');
        if (display) {
            display.innerText = newPercent + '%';
        }

        // Calculate scale factor (0.1 to 1.5)
        const scaleFactor = newPercent / 100;

        // Apply to all button elements
        const buttons = document.querySelectorAll('.d-btn, .btn-passive-action');
        buttons.forEach(btn => {
            // Store original dimensions on first scale
            if (!originalDimensions.has(btn)) {
                const style = window.getComputedStyle(btn);
                originalDimensions.set(btn, {
                    width: parseFloat(style.width),
                    height: parseFloat(style.height),
                    fontSize: parseFloat(style.fontSize)
                });
            }

            const orig = originalDimensions.get(btn);

            // Apply new dimensions with animation
            btn.style.width = (orig.width * scaleFactor) + 'px';
            btn.style.height = (orig.height * scaleFactor) + 'px';
            btn.style.fontSize = (orig.fontSize * scaleFactor) + 'px';
        });

        // Persist to localStorage
        try {
            localStorage.setItem('ordal_btn_scale', newPercent.toString());
        } catch (e) {}
    }

    function restoreButtonScale() {
        const saved = window.buttonScalePercent;
        // Wait for buttons to be in DOM
        setTimeout(() => {
            // Update slider position to reflect saved value
            const slider = document.getElementById('btnScaleSlider');
            if (slider) {
                slider.value = saved;
            }
            
            // Update display value
            const display = document.getElementById('btnScaleDisplay');
            if (display) {
                display.innerText = saved + '%';
            }
            
            // Apply scale if not 100%
            if (saved !== 100) {
                updateButtonScale(saved);
            }
        }, 100);
    }

    // Expose functions
    window.updateButtonScale = updateButtonScale;
    window.restoreButtonScale = restoreButtonScale;

    // Call on page load
    window.addEventListener('load', restoreButtonScale);
    window.addEventListener('DOMContentLoaded', restoreButtonScale);

    // Also restore when ordal.js adds new buttons
    const observer = new MutationObserver(() => {
        if (window.buttonScalePercent && window.buttonScalePercent !== 100) {
            const buttons = document.querySelectorAll('.d-btn, .btn-passive-action');
            buttons.forEach(btn => {
                if (!originalDimensions.has(btn)) {
                    // New button detected, apply scale
                    const style = window.getComputedStyle(btn);
                    originalDimensions.set(btn, {
                        width: parseFloat(style.width),
                        height: parseFloat(style.height),
                        fontSize: parseFloat(style.fontSize)
                    });
                    updateButtonScale(window.buttonScalePercent);
                }
            });
        }
    });

    // Start observing controls for new buttons
    setTimeout(() => {
        const controls = document.getElementById('controls');
        if (controls) {
            observer.observe(controls, { childList: true, subtree: true });
        }
    }, 500);
})();

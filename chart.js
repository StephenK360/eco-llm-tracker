// ============================================
// ECO-LLM TRACKER v2.0 - CHART MODULE
// Minimal canvas sparkline/bar chart, no deps
// ============================================

const EcoChart = {
    /**
     * Render a bar chart on the given canvas element.
     * @param {HTMLCanvasElement} canvas
     * @param {Array<{label: string, value: number}>} data
     * @param {object} opts
     */
    renderBarChart(canvas, data, opts = {}) {
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        // Set canvas resolution
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const w = rect.width;
        const h = rect.height;
        const padding = { top: 8, right: 8, bottom: 20, left: 8 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;

        // Clear
        ctx.clearRect(0, 0, w, h);

        if (!data || data.length === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '11px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('No data yet', w / 2, h / 2);
            return;
        }

        const maxVal = Math.max(...data.map(d => d.value), 0.1);
        const barGap = 4;
        const barWidth = Math.max(4, (chartW - barGap * (data.length - 1)) / data.length);

        // Draw bars
        data.forEach((d, i) => {
            const x = padding.left + i * (barWidth + barGap);
            const barH = (d.value / maxVal) * chartH;
            const y = padding.top + chartH - barH;

            // Bar gradient
            const grad = ctx.createLinearGradient(x, y, x, y + barH);
            grad.addColorStop(0, '#4fc3f7');
            grad.addColorStop(1, '#0288d1');
            ctx.fillStyle = grad;

            // Rounded top
            const radius = Math.min(3, barWidth / 2);
            ctx.beginPath();
            ctx.moveTo(x, y + barH);
            ctx.lineTo(x, y + radius);
            ctx.quadraticCurveTo(x, y, x + radius, y);
            ctx.lineTo(x + barWidth - radius, y);
            ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + radius);
            ctx.lineTo(x + barWidth, y + barH);
            ctx.closePath();
            ctx.fill();

            // Label (day abbreviation)
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.font = '9px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(d.label, x + barWidth / 2, h - 4);
        });

        // Value label on the tallest bar
        const maxItem = data.reduce((a, b) => a.value > b.value ? a : b);
        const maxIdx = data.indexOf(maxItem);
        const maxX = padding.left + maxIdx * (barWidth + barGap) + barWidth / 2;
        const maxBarH = (maxItem.value / maxVal) * chartH;
        const maxY = padding.top + chartH - maxBarH - 4;

        ctx.fillStyle = '#4fc3f7';
        ctx.font = 'bold 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(formatChartValue(maxItem.value), maxX, Math.max(maxY, 12));
    }
};

function formatChartValue(ml) {
    if (ml >= 1000) return `${(ml / 1000).toFixed(1)}L`;
    if (ml >= 1) return `${ml.toFixed(1)}ml`;
    return `${ml.toFixed(2)}ml`;
}

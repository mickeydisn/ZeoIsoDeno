/**
 * Tool: HDR (High Dynamic Range)
 * Expands dynamic range with an S-curve tone mapping and saturation boost.
 */

export const id = 'hrd';

export const meta = {
    name: 'HDR',
    description: 'Effet High Dynamic Range (plages d\'ombre et lumière)',
    category: 'enhance',
    icon: '✨'
};

export const defaults = {
    amount: 50,
    detail: 50
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>✨ HDR</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Intensité <span class="label-val" data-display="amount">${params.amount}</span>%</label>
        <input type="range" class="p-input" data-key="amount" min="0" max="100" value="${params.amount}">
        <label>Détail <span class="label-val" data-display="detail">${params.detail}</span>%</label>
        <input type="range" class="p-input" data-key="detail" min="0" max="100" value="${params.detail}">
    `;
}

/**
 * Apply HDR transformation to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const amount = (parseFloat(params.amount) || 50) / 100;
    const detail = (parseFloat(params.detail) || 50) / 100;

    // First pass: compute luminance per pixel
    const n = d.length / 4;
    const lum = new Float32Array(n);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
        if (d[i + 3] === 0) { lum[j] = 0; continue; }
        lum[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }

    // Find luminance range (ignore fully transparent pixels)
    let minLum = 255, maxLum = 0;
    for (let j = 0; j < n; j++) {
        if (lum[j] > 0) {
            if (lum[j] < minLum) minLum = lum[j];
            if (lum[j] > maxLum) maxLum = lum[j];
        }
    }
    const range = maxLum - minLum || 1;

    // Second pass: apply S-curve tone mapping + saturation boost
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
        if (d[i + 3] === 0) continue;

        // Normalize luminance 0..1
        let x = (lum[j] - minLum) / range;

        // S-curve tone mapping: lift shadows, compress highlights
        let t = x < 0.5
            ? 2 * x * x
            : 1 - 2 * (1 - x) * (1 - x);

        // Blend original with curve based on amount and detail
        t = x + (t - x) * amount * (0.5 + detail * 0.5);
        t = Math.max(0, Math.min(1, t));

        const factor = t / Math.max(x, 0.001);
        d[i] = Math.max(0, Math.min(255, Math.round(d[i] * factor)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round(d[i + 1] * factor)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round(d[i + 2] * factor)));

        // Saturation boost proportional to HDR intensity
        const satBoost = 1 + amount * 0.6;
        const avg = (d[i] + d[i + 1] + d[i + 2]) / 3;
        d[i] = Math.max(0, Math.min(255, Math.round(avg + (d[i] - avg) * satBoost)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round(avg + (d[i + 1] - avg) * satBoost)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round(avg + (d[i + 2] - avg) * satBoost)));
    }
}

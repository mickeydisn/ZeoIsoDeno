/**
 * Tool: Luminance Ramp Validator
 * Checks whether shadow, base and highlight colors follow a consistent brightness progression.
 * Detects incorrect shading ramps and corrects them toward a consistent ramp.
 */

export const id = 'luminanceramp';

export const meta = {
    name: 'Luminance Ramp Validator',
    description: 'Vérifie et corrige la cohérence des rampes d\'ombre/base/clair',
    category: 'enhance',
    icon: '📊'
};

export const defaults = {
    shadowMax: 90,
    baseMin: 110,
    baseMax: 170,
    highlightMin: 190,
    correction: 60
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>📊 Luminance Ramp Validator</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Ombre max <span class="label-val" data-display="shadowMax">${params.shadowMax}</span></label>
        <input type="range" class="p-input" data-key="shadowMax" min="0" max="255" value="${params.shadowMax}">
        <label>Base min <span class="label-val" data-display="baseMin">${params.baseMin}</span></label>
        <input type="range" class="p-input" data-key="baseMin" min="0" max="255" value="${params.baseMin}">
        <label>Base max <span class="label-val" data-display="baseMax">${params.baseMax}</span></label>
        <input type="range" class="p-input" data-key="baseMax" min="0" max="255" value="${params.baseMax}">
        <label>Clair min <span class="label-val" data-display="highlightMin">${params.highlightMin}</span></label>
        <input type="range" class="p-input" data-key="highlightMin" min="0" max="255" value="${params.highlightMin}">
        <label>Correction <span class="label-val" data-display="correction">${params.correction}</span>%</label>
        <input type="range" class="p-input" data-key="correction" min="0" max="100" value="${params.correction}">
    `;
}

/**
 * Relative luminance (perceived brightness) of an RGB pixel
 */
function luminance(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Apply luminance ramp validation/correction to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const shadowMax = parseFloat(params.shadowMax) || 90;
    const baseMin = parseFloat(params.baseMin) || 110;
    const baseMax = parseFloat(params.baseMax) || 170;
    const highlightMin = parseFloat(params.highlightMin) || 190;
    const corr = (parseFloat(params.correction) || 60) / 100;

    const src = new Uint8ClampedArray(d);

    for (let i = 0; i < d.length; i += 4) {
        if (src[i + 3] === 0) continue; // skip transparent

        const r = src[i], g = src[i + 1], b = src[i + 2];
        const lum = luminance(r, g, b);

        // Categorize pixel by luminance
        let targetLum = null;

        if (lum <= shadowMax) {
            // Already in shadow band — keep
            continue;
        } else if (lum >= highlightMin) {
            // Already in highlight band — keep
            continue;
        } else if (lum >= baseMin && lum <= baseMax) {
            // Already in base band — keep
            continue;
        } else if (lum < baseMin && lum > shadowMax) {
            // Between shadow and base: pull toward nearest band edge
            const distToShadow = lum - shadowMax;
            const distToBase = baseMin - lum;
            targetLum = distToShadow < distToBase ? shadowMax : baseMin;
        } else if (lum > baseMax && lum < highlightMin) {
            // Between base and highlight: pull toward nearest band edge
            const distToBase = lum - baseMax;
            const distToHigh = highlightMin - lum;
            targetLum = distToBase < distToHigh ? baseMax : highlightMin;
        } else {
            continue;
        }

        if (targetLum !== null) {
            // Scale RGB proportionally to reach target luminance
            const scale = targetLum / Math.max(lum, 0.001);
            d[i] = Math.round(Math.min(255, r * scale * corr + r * (1 - corr)));
            d[i + 1] = Math.round(Math.min(255, g * scale * corr + g * (1 - corr)));
            d[i + 2] = Math.round(Math.min(255, b * scale * corr + b * (1 - corr)));
        }
    }
}

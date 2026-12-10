/**
 * Tool: Remove Alpha
 * Makes pixels fully transparent when their alpha is below a threshold.
 */

export const id = 'removealpha';

export const meta = {
    name: 'Remove Alpha',
    description: 'Supprime l\'alpha en dessous d\'un seuil (0-255)',
    category: 'clean',
    icon: '🫥'
};

export const defaults = {
    seuil: 128
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>🫥 Remove Alpha</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Seuil alpha <span class="label-val" data-display="seuil">${params.seuil}</span></label>
        <input type="range" class="p-input" data-key="seuil" min="0" max="255" value="${params.seuil}">
    `;
}

/**
 * Apply remove-alpha transformation to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const seuil = parseFloat(params.seuil) || 128;

    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < seuil) {
            d[i] = 0;
            d[i + 1] = 0;
            d[i + 2] = 0;
            d[i + 3] = 0;
        }
    }
}

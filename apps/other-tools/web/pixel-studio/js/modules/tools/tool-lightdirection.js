/**
 * Tool: Light Direction Corrector
 * Adjusts selected shading regions according to a specified light direction.
 * Standardizes lighting across assets.
 */

export const id = 'lightdirection';

export const meta = {
    name: 'Light Direction Corrector',
    description: 'Ajuste les ombres selon une direction de lumière donnée',
    category: 'enhance',
    icon: '💡'
};

export const defaults = {
    angle: 45,
    strength: 50
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>💡 Light Direction Corrector</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Angle de lumière <span class="label-val" data-display="angle">${params.angle}</span>°</label>
        <input type="range" class="p-input" data-key="angle" min="0" max="360" value="${params.angle}">
        <label>Intensité <span class="label-val" data-display="strength">${params.strength}</span>%</label>
        <input type="range" class="p-input" data-key="strength" min="0" max="100" value="${params.strength}">
    `;
}

/**
 * Apply light direction correction to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const w = imgData.width;
    const h = imgData.height;
    const angle = (parseFloat(params.angle) || 45) * Math.PI / 180; // radians
    const strength = (parseFloat(params.strength) || 50) / 100;

    // Light direction vector (unit vector pointing toward the light source)
    const lx = Math.cos(angle);
    const ly = -Math.sin(angle); // negative because y increases downward in images

    const cx = w / 2;
    const cy = h / 2;

    const src = new Uint8ClampedArray(d);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            if (src[idx + 3] === 0) continue; // skip transparent

            // Vector from image center to this pixel
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;

            // Normalize
            const nx = dx / dist;
            const ny = dy / dist;

            // Dot product: positive = pixel is on the light side, negative = shadow side
            const dot = nx * lx + ny * ly;

            // Clamp dot to [0, 1] for lit side, [-1, 0] for shadow side
            // We brighten lit areas slightly and darken shadow areas slightly
            let adjustment = 0;
            if (dot > 0) {
                adjustment = dot * 40 * strength; // brighten up to +40
            } else {
                adjustment = dot * 40 * strength; // darken down to -40
            }

            const r = src[idx], g = src[idx + 1], b = src[idx + 2];
            d[idx] = Math.max(0, Math.min(255, Math.round(r + adjustment)));
            d[idx + 1] = Math.max(0, Math.min(255, Math.round(g + adjustment)));
            d[idx + 2] = Math.max(0, Math.min(255, Math.round(b + adjustment)));
        }
    }
}

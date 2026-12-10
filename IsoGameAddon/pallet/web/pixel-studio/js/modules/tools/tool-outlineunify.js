/**
 * Tool: Outline Color Unifier
 * Replaces slightly different outline shades with a consistent outline color.
 * Cleans inconsistent outlines.
 */

export const id = 'outlineunify';

export const meta = {
    name: 'Outline Color Unifier',
    description: 'Unifie les nuances de contour en une couleur cohérente',
    category: 'clean',
    icon: '✏️'
};

export const defaults = {
    tolerance: 30,
    unify: 70
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>✏️ Outline Color Unifier</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Tolérance de nuance <span class="label-val" data-display="tolerance">${params.tolerance}</span></label>
        <input type="range" class="p-input" data-key="tolerance" min="0" max="100" value="${params.tolerance}">
        <label>Unification <span class="label-val" data-display="unify">${params.unify}</span>%</label>
        <input type="range" class="p-input" data-key="unify" min="0" max="100" value="${params.unify}">
    `;
}

/**
 * Color distance (Euclidean) between two RGB pixels
 */
function colorDist(r1, g1, b1, r2, g2, b2) {
    return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * Detect if a pixel is an outline/edge pixel (adjacent to transparent or very different color)
 */
function isOutlinePixel(d, w, h, x, y) {
    const idx = (y * w + x) * 4;
    if (d[idx + 3] === 0) return false;

    // Adjacent to transparent pixel => outline
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nidx = (ny * w + nx) * 4;
            if (d[nidx + 3] === 0) return true;
        }
    }
    return false;
}

/**
 * Apply outline color unification to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const w = imgData.width;
    const h = imgData.height;
    const tolerance = parseFloat(params.tolerance) || 30;
    const unify = (parseFloat(params.unify) || 70) / 100;

    const src = new Uint8ClampedArray(d);

    // First pass: collect outline pixels and tally their colors
    const outlinePixels = [];
    const colorTally = {}; // key -> {r,g,b,count}

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!isOutlinePixel(src, w, h, x, y)) continue;
            const idx = (y * w + x) * 4;
            const key = `${src[idx]}|${src[idx+1]}|${src[idx+2]}`;
            outlinePixels.push(idx);
            if (!colorTally[key]) {
                colorTally[key] = { r: src[idx], g: src[idx+1], b: src[idx+2], count: 0 };
            }
            colorTally[key].count++;
        }
    }

    if (outlinePixels.length === 0) return;

    // Find dominant outline color (most frequent)
    let domR = 0, domG = 0, domB = 0, domCount = 0;
    for (const key in colorTally) {
        if (colorTally[key].count > domCount) {
            domCount = colorTally[key].count;
            domR = colorTally[key].r;
            domG = colorTally[key].g;
            domB = colorTally[key].b;
        }
    }

    // Second pass: blend outlier outline colors toward dominant color
    for (const idx of outlinePixels) {
        const r = src[idx], g = src[idx + 1], b = src[idx + 2];
        const dist = colorDist(r, g, b, domR, domG, domB);
        // Normalize distance to 0..1 roughly (max ~441)
        const normDist = Math.min(dist / 441, 1);
        if (normDist > tolerance / 100) {
            const s = unify * normDist;
            d[idx] = Math.round(r + (domR - r) * s);
            d[idx + 1] = Math.round(g + (domG - g) * s);
            d[idx + 2] = Math.round(b + (domB - b) * s);
        }
    }
}

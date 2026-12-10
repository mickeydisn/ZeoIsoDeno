/**
 * Tool: Pixel Cluster Optimizer
 * Reorganizes isolated pixels into cleaner, more coherent clusters.
 * Improves pixel structure and readability.
 */

export const id = 'pixelcluster';

export const meta = {
    name: 'Pixel Cluster Optimizer',
    description: 'Réorganise les pixels isolés en grappes cohérentes',
    category: 'clean',
    icon: '🧩'
};

export const defaults = {
    threshold: 2,
    radius: 2,
    strength: 70
};

/**
 * Generate the UI template for this tool's parameters
 */
export function ui(params = defaults) {
    return `
        <div class="item-header">
            <span>🧩 Pixel Cluster Optimizer</span>
            <button class="btn-remove" data-action="remove">×</button>
        </div>
        <label>Seuil d'isolement <span class="label-val" data-display="threshold">${params.threshold}</span> voisins</label>
        <input type="range" class="p-input" data-key="threshold" min="0" max="8" value="${params.threshold}">
        <label>Rayon de recherche <span class="label-val" data-display="radius">${params.radius}</span> px</label>
        <input type="range" class="p-input" data-key="radius" min="1" max="5" value="${params.radius}">
        <label>Intensité <span class="label-val" data-display="strength">${params.strength}</span>%</label>
        <input type="range" class="p-input" data-key="strength" min="0" max="100" value="${params.strength}">
    `;
}

/**
 * Count opaque neighbors around a pixel
 */
function countOpaqueNeighbors(d, w, h, x, y) {
    let count = 0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const idx = (ny * w + nx) * 4;
            if (d[idx + 3] > 0) count++;
        }
    }
    return count;
}

/**
 * Apply pixel cluster optimization to ImageData
 */
export function apply(imgData, params) {
    const d = imgData.data;
    const w = imgData.width;
    const h = imgData.height;
    const threshold = parseFloat(params.threshold) || 2;
    const radius = parseFloat(params.radius) || 2;
    const strength = (parseFloat(params.strength) || 70) / 100;

    // Work on a copy so neighbor reads are not affected by writes
    const src = new Uint8ClampedArray(d);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            if (src[idx + 3] === 0) continue; // skip transparent

            // Count opaque neighbors in 3x3
            const neighbors = countOpaqueNeighbors(src, w, h, x, y);
            if (neighbors >= threshold) continue; // not isolated

            // Isolated pixel: search within radius for the most common neighbor color
            let bestR = 0, bestG = 0, bestB = 0, bestCount = 0;
            const colorMap = {};

            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    const nx = x + dx, ny = y + dy;
                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                    const nidx = (ny * w + nx) * 4;
                    if (src[nidx + 3] === 0) continue;

                    const key = `${src[nidx]}|${src[nidx+1]}|${src[nidx+2]}`;
                    if (!colorMap[key]) {
                        colorMap[key] = { r: src[nidx], g: src[nidx+1], b: src[nidx+2], count: 0 };
                    }
                    colorMap[key].count++;
                }
            }

            // Pick most frequent color
            for (const key in colorMap) {
                if (colorMap[key].count > bestCount) {
                    bestCount = colorMap[key].count;
                    bestR = colorMap[key].r;
                    bestG = colorMap[key].g;
                    bestB = colorMap[key].b;
                }
            }

            if (bestCount > 0) {
                // Blend isolated pixel toward the dominant neighbor color
                const s = strength;
                d[idx] = Math.round(src[idx] + (bestR - src[idx]) * s);
                d[idx + 1] = Math.round(src[idx + 1] + (bestG - src[idx + 1]) * s);
                d[idx + 2] = Math.round(src[idx + 2] + (bestB - src[idx + 2]) * s);
                // Alpha unchanged
            }
        }
    }
}

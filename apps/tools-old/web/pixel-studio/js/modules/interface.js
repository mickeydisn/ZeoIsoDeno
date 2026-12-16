/**
 * interface.js — UI building blocks, drag/drop, controls
 * Part of Pixel Art Studio Modular Engine V2
 */

/**
 * Build a pipeline item element for a given tool
 * @param {Object} toolDef - Tool module (id, meta, ui, apply...)
 * @param {Object} params - Default/current parameters
 * @param {boolean} active - Whether the filter is enabled (default: true)
 */
export function createPipelineItem(toolDef, params, active = true) {
    const item = document.createElement('div');
    item.className = 'pipeline-item';
    item.setAttribute('draggable', 'true');
    item.setAttribute('data-type', toolDef.id);
    item.dataset.active = active !== false ? 'true' : 'false';
    item.innerHTML = toolDef.ui(params);

    // --- Item header: title + active toggle + remove button ---
    const header = item.querySelector('.item-header');
    const titleSpan = header.querySelector('span');
    const removeBtn = header.querySelector('[data-action="remove"]');

    const titleWrap = document.createElement('div');
    titleWrap.className = 'item-title';
    header.insertBefore(titleWrap, titleSpan);

    // --- Minimize button (open/close) ---
    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'btn-min';
    minBtn.dataset.action = 'minimize';
    minBtn.textContent = '▼';
    titleWrap.appendChild(minBtn); // 1. open/close

    // --- On/Off toggle ---
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn-toggle';
    toggleBtn.dataset.action = 'toggle';
    toggleBtn.textContent = item.dataset.active === 'true' ? 'ON' : 'OFF';
    titleWrap.appendChild(toggleBtn); // 2. On/Off

    // 3. Titel
    titleWrap.appendChild(titleSpan);

    function refreshToggle() {
        const isActive = item.dataset.active === 'true';
        toggleBtn.textContent = isActive ? 'ON' : 'OFF';
        toggleBtn.classList.toggle('active', isActive);
        item.classList.toggle('inactive', !isActive);
    }
    refreshToggle();

    // Wrap tool params body (everything after the header) in a collapsible container
    const headerEl = item.querySelector('.item-header');
    const bodyEl = document.createElement('div');
    bodyEl.className = 'item-body';
    const children = Array.from(item.children);
    for (let i = children.length - 1; i >= 1; i--) { // skip index 0 (header)
        bodyEl.insertBefore(children[i], bodyEl.firstChild);
    }
    item.appendChild(bodyEl);

    let minimized = false;
    minBtn.addEventListener('click', () => {
        minimized = !minimized;
        bodyEl.style.display = minimized ? 'none' : '';
        minBtn.textContent = minimized ? '▲' : '▼';
    });

    toggleBtn.addEventListener('click', () => {
        item.dataset.active = item.dataset.active === 'true' ? 'false' : 'true';
        refreshToggle();
        // Notify pipeline change (processing must skip inactive filters)
        document.dispatchEvent(new CustomEvent('pipeline-change'));
    });

    // --- Range steppers: (-) and (+) buttons for every range input ---
    item.querySelectorAll('.p-input[type="range"]').forEach(input => {
        const parent = input.parentNode;
        const wrapper = document.createElement('div');
        wrapper.className = 'range-stepper';

        const btnMinus = document.createElement('button');
        btnMinus.type = 'button';
        btnMinus.className = 'btn-step';
        btnMinus.dataset.dir = '-1';
        btnMinus.textContent = '−';

        const btnPlus = document.createElement('button');
        btnPlus.type = 'button';
        btnPlus.className = 'btn-step';
        btnPlus.dataset.dir = '+1';
        btnPlus.textContent = '+';

        parent.insertBefore(wrapper, input);
        wrapper.appendChild(btnMinus);
        wrapper.appendChild(input);
        wrapper.appendChild(btnPlus);

        function step(dir, shiftKey) {
            const stepAmt = shiftKey ? 10 : 1;
            const min = parseFloat(input.min) || 0;
            const max = parseFloat(input.max) || 100;
            let val = parseFloat(input.value) || 0;
            val = Math.min(max, Math.max(min, val + dir * stepAmt));
            input.value = val;
            // Reuse the standard input listener to update display + notify pipeline
            input.dispatchEvent(new Event('input', { bubbles: false }));
        }

        btnMinus.addEventListener('click', (e) => {
            e.preventDefault();
            step(-1, e.shiftKey);
        });
        btnPlus.addEventListener('click', (e) => {
            e.preventDefault();
            step(1, e.shiftKey);
        });
    });

    // Bind remove button
    const boundRemoveBtn = item.querySelector('[data-action="remove"]');
    if (boundRemoveBtn) {
        boundRemoveBtn.addEventListener('click', () => {
            item.remove();
            // Dispatch a custom event to notify pipeline change
            document.dispatchEvent(new CustomEvent('pipeline-change'));
        });
    }

    // Bind parameter inputs with live update
    item.querySelectorAll('.p-input').forEach(input => {
        const eventType = input.type === 'range' ? 'input' : 'change';
        input.addEventListener(eventType, () => {
            // Update display values
            const key = input.getAttribute('data-key');
            const display = item.querySelector(`[data-display="${key}"]`);
            if (display) display.textContent = input.value;

            // Notify pipeline change
            document.dispatchEvent(new CustomEvent('pipeline-change'));
        });
    });

    // Bind drag & drop
    setupDragListeners(item);

    return item;
}

/**
 * Read params from a pipeline item's inputs
 */
export function readItemParams(item) {
    const params = {};
    item.querySelectorAll('.p-input').forEach(input => {
        params[input.getAttribute('data-key')] = input.value;
    });
    return params;
}

// --- Drag & Drop ---
let dragSrcEl = null;

function setupDragListeners(el) {
    el.addEventListener('dragstart', handleDragStart, false);
    el.addEventListener('dragenter', handleDragEnter, false);
    el.addEventListener('dragover', handleDragOver, false);
    el.addEventListener('dragleave', handleDragLeave, false);
    el.addEventListener('drop', handleDrop, false);
    el.addEventListener('dragend', handleDragEnd, false);
}

function handleDragStart(e) {
    dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
    this.style.opacity = '0.4';
}

function handleDragOver(e) {
    if (e.preventDefault) e.preventDefault();
    return false;
}

function handleDragEnter(e) {
    this.style.borderTop = '3px solid var(--accent-color)';
}

function handleDragLeave(e) {
    this.style.borderTop = '';
}

function handleDrop(e) {
    if (e.stopPropagation) e.stopPropagation();
    if (dragSrcEl !== this) {
        const container = this.parentNode;
        container.insertBefore(dragSrcEl, this);
        document.dispatchEvent(new CustomEvent('pipeline-change'));
    }
    return false;
}

function handleDragEnd(e) {
    this.style.opacity = '1';
    this.style.borderTop = '';
    const container = this.closest('.pipeline-list');
    if (container) {
        container.querySelectorAll('.pipeline-item').forEach(el => {
            el.style.borderTop = '';
        });
    }
}

/**
 * Create tool button for the "Add filters" section
 */
export function createAddToolButton(toolDef) {
    const btn = document.createElement('button');
    btn.className = 'action-btn btn-secondary';
    btn.textContent = `+ ${toolDef.meta.icon || '🔧'} ${toolDef.meta.name}`;
    btn.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('add-tool', { detail: { toolId: toolDef.id } }));
    });
    return btn;
}

/**
 * Update a display label linked to an input range
 */
export function bindRangeDisplay(input, displayEl) {
    input.addEventListener('input', () => {
        displayEl.textContent = input.value;
    });
}

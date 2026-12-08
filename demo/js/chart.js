import { el, svg, icon, openDialog } from './ui.js';
import { MAX_CHART_ROWS } from './model.js';
import { getTheme } from './themes.js';
import { registerElementRenderer } from './render.js';
import { registerToolbarBuilder } from './editor/toolbar.js';

function truncateLabel(str, maxLen = 14) {
  const s = String(str ?? '').trim() || 'Item';
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function formatVal(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  // Six significant digits, so small ticks (0.001, 0.002) don't all show as 0.
  return Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(6)));
}

function computeNiceAxis(dataMax) {
  // Values below 1e-6 would underflow the step to 0 and loop forever.
  const safeMax = Number.isFinite(dataMax) && dataMax > 0 ? Math.max(dataMax, 1e-6) : 10;
  const targetStep = safeMax / 4;
  const exp = Math.floor(Math.log10(targetStep));
  const mag = 10 ** exp;
  const norm = targetStep / mag;
  let mult = 10;
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (norm <= m + 1e-12) {
      mult = m;
      break;
    }
  }
  const step = Number((mult * mag).toPrecision(12));
  const intervals = Math.max(2, Math.ceil((safeMax / step) - 1e-12));
  const axisMax = Number((intervals * step).toPrecision(12));
  const ticks = [];
  for (let i = 0; i <= intervals; i += 1) {
    ticks.push(Number((i * step).toPrecision(12)));
  }
  return { axisMax, step, ticks };
}

export function renderChartSvg(chartModel, theme) {
  const kind = ['bar', 'line', 'pie'].includes(chartModel?.kind) ? chartModel.kind : 'bar';
  const showValues = chartModel?.showValues !== false;
  const rows = Array.isArray(chartModel?.data) && chartModel.data.length > 0
    ? chartModel.data.slice(0, MAX_CHART_ROWS)
    : [{ label: 'Item 1', value: 0 }];
  const palette = theme?.chartPalette || ['#0F766E', '#B4532A', '#1E3A5F', '#D97706', '#6D28D9', '#64748B'];
  const ink = theme?.text || '#1F1F24';
  const muted = theme?.muted || '#57565E';
  const border = theme?.border || '#D9D5CB';

  const W = 760;
  const H = 380;
  const svgRoot = svg('svg', {
    class: 'el-chart-svg',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `${chartModel?.title ? `${chartModel.title} ` : ''}${kind} chart`
  });

  let dataMax = 0;
  for (const r of rows) {
    const v = Math.max(0, Number(r?.value) || 0);
    if (v > dataMax) dataMax = v;
  }

  if (kind === 'pie') {
    const sum = rows.reduce((acc, r) => acc + Math.max(0, Number(r.value) || 0), 0);
    const cx = 210;
    const cy = 190;
    const radius = 142;

    if (sum <= 0) {
      svgRoot.appendChild(svg('circle', { cx, cy, r: radius, fill: border }));
    } else {
      const nonZero = rows.filter((r) => Math.max(0, Number(r.value) || 0) > 0);
      if (nonZero.length === 1) {
        const idx = rows.indexOf(nonZero[0]);
        svgRoot.appendChild(svg('circle', {
          cx,
          cy,
          r: radius,
          fill: palette[idx % palette.length]
        }));
      } else {
        let acc = 0;
        rows.forEach((r, i) => {
          const val = Math.max(0, Number(r.value) || 0);
          if (val <= 0) return;
          const a0 = (acc / sum) * Math.PI * 2 - Math.PI / 2;
          acc += val;
          const a1 = (acc / sum) * Math.PI * 2 - Math.PI / 2;
          const x0 = cx + radius * Math.cos(a0);
          const y0 = cy + radius * Math.sin(a0);
          const x1 = cx + radius * Math.cos(a1);
          const y1 = cy + radius * Math.sin(a1);
          const largeArc = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
          svgRoot.appendChild(svg('path', {
            d,
            fill: palette[i % palette.length],
            stroke: theme?.surface || '#FFFFFF',
            'stroke-width': 2.5
          }));
        });
      }
    }

    // Legend on the right
    const legendX = 408;
    const visibleRows = rows.slice(0, 8);
    const rowStep = Math.min(44, Math.max(28, Math.floor(280 / Math.max(1, visibleRows.length))));
    const startY = Math.max(40, Math.round(cy - (visibleRows.length * rowStep) / 2 + 12));

    visibleRows.forEach((r, i) => {
      const y = startY + i * rowStep;
      const color = palette[i % palette.length];
      svgRoot.appendChild(svg('rect', {
        x: legendX,
        y: y - 13,
        width: 18,
        height: 18,
        rx: 4,
        fill: color
      }));
      const txt = svg('text', {
        x: legendX + 28,
        y: y + 1,
        'font-size': '19',
        'font-weight': '600',
        fill: ink
      });
      const valNum = Math.max(0, Number(r.value) || 0);
      txt.textContent = showValues
        ? `${truncateLabel(r.label, 16)} (${formatVal(valNum)})`
        : truncateLabel(r.label, 20);
      svgRoot.appendChild(txt);
    });

    return svgRoot;
  }

  // Bar & Line chart shared axes
  const padLeft = 64;
  const padRight = 28;
  const padTop = 36;
  const padBottom = 56;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;
  const baseY = padTop + plotH;

  const { axisMax, ticks } = computeNiceAxis(dataMax > 0 ? dataMax : 10);

  // Horizontal gridlines & nice axis ticks
  ticks.forEach((tickVal, idx) => {
    const frac = tickVal / axisMax;
    const y = Math.round(baseY - frac * plotH);
    svgRoot.appendChild(svg('line', {
      x1: padLeft,
      y1: y,
      x2: W - padRight,
      y2: y,
      stroke: idx === 0 ? muted : border,
      'stroke-width': idx === 0 ? 2 : 1.2
    }));
    const tick = svg('text', {
      x: padLeft - 10,
      y: y + 5,
      'text-anchor': 'end',
      'font-size': '16',
      fill: muted
    });
    tick.textContent = formatVal(tickVal);
    svgRoot.appendChild(tick);
  });

  const count = rows.length;
  const slotW = plotW / Math.max(1, count);

  if (kind === 'bar') {
    const barW = Math.min(86, Math.max(20, slotW * 0.56));
    const barColor = palette[0];
    rows.forEach((r, i) => {
      const val = Math.max(0, Number(r.value) || 0);
      const barH = Math.round((val / axisMax) * plotH);
      const cx = padLeft + slotW * (i + 0.5);
      const x = Math.round(cx - barW / 2);
      const y = baseY - barH;

      if (barH > 0) {
        svgRoot.appendChild(svg('rect', {
          x,
          y,
          width: Math.round(barW),
          height: barH,
          rx: 6,
          fill: barColor
        }));
      }

      if (showValues) {
        const valText = svg('text', {
          x: Math.round(cx),
          y: Math.max(22, y - 9),
          'text-anchor': 'middle',
          'font-size': '18',
          'font-weight': '700',
          fill: ink
        });
        valText.textContent = formatVal(val);
        svgRoot.appendChild(valText);
      }

      const labelText = svg('text', {
        x: Math.round(cx),
        y: baseY + 28,
        'text-anchor': 'middle',
        'font-size': count > 5 ? '14' : '17',
        fill: muted
      });
      labelText.textContent = truncateLabel(r.label, count > 7 ? 10 : 14);
      svgRoot.appendChild(labelText);
    });
    return svgRoot;
  }

  // Line chart
  const pts = rows.map((r, i) => {
    const val = Math.max(0, Number(r.value) || 0);
    const cx = count === 1 ? padLeft + plotW / 2 : padLeft + slotW * (i + 0.5);
    const cy = baseY - (val / axisMax) * plotH;
    return { x: Math.round(cx), y: Math.round(cy), val, label: r.label };
  });

  const lineColor = palette[0];
  if (pts.length >= 2) {
    const areaD = `M ${pts[0].x} ${baseY} ` +
      pts.map((p) => `L ${p.x} ${p.y}`).join(' ') +
      ` L ${pts[pts.length - 1].x} ${baseY} Z`;
    svgRoot.appendChild(svg('path', {
      d: areaD,
      fill: lineColor,
      'fill-opacity': '0.14'
    }));

    svgRoot.appendChild(svg('polyline', {
      fill: 'none',
      stroke: lineColor,
      'stroke-width': 4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      points: pts.map((p) => `${p.x},${p.y}`).join(' ')
    }));
  }

  pts.forEach((p) => {
    svgRoot.appendChild(svg('circle', {
      cx: p.x,
      cy: p.y,
      r: 7,
      fill: lineColor,
      stroke: theme?.surface || '#FFFFFF',
      'stroke-width': 2.5
    }));

    if (showValues) {
      const valText = svg('text', {
        x: p.x,
        y: Math.max(22, p.y - 13),
        'text-anchor': 'middle',
        'font-size': '18',
        'font-weight': '700',
        fill: ink
      });
      valText.textContent = formatVal(p.val);
      svgRoot.appendChild(valText);
    }

    const labelText = svg('text', {
      x: p.x,
      y: baseY + 28,
      'text-anchor': 'middle',
      'font-size': count > 5 ? '14' : '17',
      fill: muted
    });
    labelText.textContent = truncateLabel(p.label, count > 7 ? 10 : 14);
    svgRoot.appendChild(labelText);
  });

  return svgRoot;
}

function renderChartElement(elModel, theme) {
  const wrap = el('div', { className: 'el-chart' });
  if (elModel.title && String(elModel.title).trim()) {
    wrap.appendChild(el('h3', { className: 'el-chart-title' }, String(elModel.title)));
  }
  wrap.appendChild(renderChartSvg(elModel, theme));
  return wrap;
}

registerElementRenderer('chart', renderChartElement);

registerToolbarBuilder('chart', (toolbar, targetEl, ctx) => {
  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'chart-edit' },
    'aria-label': 'Edit chart data',
    disabled: targetEl.locked,
    onClick: () => ctx.onEditChart?.(targetEl)
  }, icon('chart'), el('span', {}, 'Edit data')));

  for (const [kind, lbl] of [['bar', 'Bar'], ['line', 'Line'], ['pie', 'Pie']]) {
    toolbar.appendChild(el('button', {
      type: 'button',
      className: 'btn',
      dataset: { tbKey: `chart-${kind}` },
      'aria-pressed': String(targetEl.kind === kind),
      'aria-label': `${lbl} chart`,
      disabled: targetEl.locked,
      onClick: () => ctx.updateSelected((m) => { m.kind = kind; }, `Switch to ${lbl.toLowerCase()} chart`)
    }, el('span', {}, lbl)));
  }
});

export async function openChartDialog({ initialChart = null, themeId = 'warm', onSave }) {
  const theme = getTheme(themeId);
  const state = {
    kind: ['bar', 'line', 'pie'].includes(initialChart?.kind) ? initialChart.kind : 'bar',
    title: typeof initialChart?.title === 'string' ? initialChart.title : '',
    showValues: initialChart?.showValues !== undefined ? Boolean(initialChart.showValues) : true,
    data: Array.isArray(initialChart?.data) && initialChart.data.length > 0
      ? initialChart.data.slice(0, MAX_CHART_ROWS).map((d) => ({ label: String(d.label ?? ''), value: Number(d.value) || 0 }))
      : [
          { label: 'Online', value: 42 },
          { label: 'Café', value: 31 },
          { label: 'Wholesale', value: 18 },
          { label: 'Events', value: 9 }
        ]
  };

  let previewContainer = null;
  let rowsHost = null;
  let addRowBtn = null;
  const typeBtns = new Map();

  function refreshPreview() {
    if (!previewContainer) return;
    const wrap = el('div', { className: 'el-chart', style: { background: theme.surface, borderColor: theme.border } });
    if (state.title.trim()) {
      wrap.appendChild(el('h3', { className: 'el-chart-title', style: { fontSize: '16px', color: theme.text } }, state.title));
    }
    wrap.appendChild(renderChartSvg(state, theme));
    previewContainer.replaceChildren(wrap);
  }

  function renderDataRows() {
    if (!rowsHost) return;
    rowsHost.replaceChildren();
    state.data.forEach((row, idx) => {
      const catInput = el('input', {
        type: 'text',
        className: 'field-input',
        style: { width: '100%', height: '40px' },
        value: row.label,
        'aria-label': `Row ${idx + 1} label`
      });
      catInput.addEventListener('input', () => {
        row.label = catInput.value;
        refreshPreview();
      });

      const valInput = el('input', {
        type: 'number',
        className: 'field-input',
        style: { width: '100%', height: '40px' },
        value: String(row.value),
        min: '0',
        step: 'any',
        'aria-label': `Row ${idx + 1} value`
      });
      valInput.addEventListener('input', () => {
        const n = Number(valInput.value);
        row.value = Number.isFinite(n) && n >= 0 ? n : 0;
        refreshPreview();
      });

      const delBtn = el('button', {
        type: 'button',
        className: 'btn btn-ghost btn-sm',
        'aria-label': `Remove row ${idx + 1}`,
        disabled: state.data.length <= 1,
        onClick: () => {
          if (state.data.length <= 1) return;
          state.data.splice(idx, 1);
          renderDataRows();
          refreshPreview();
        }
      }, icon('close', 'icon-sm'));

      rowsHost.appendChild(el('tr', {},
        el('td', {}, catInput),
        el('td', {}, valInput),
        el('td', { style: { width: '40px' } }, delBtn)
      ));
    });
    if (addRowBtn) {
      addRowBtn.disabled = state.data.length >= MAX_CHART_ROWS;
    }
  }

  const confirmed = await openDialog({
    title: initialChart ? 'Edit chart' : 'Insert chart',
    confirmLabel: initialChart ? 'Update chart' : 'Insert chart',
    wide: true,
    renderBody(body) {
      const typeRow = el('div', { className: 'chart-type-row', role: 'group', 'aria-label': 'Chart type' });
      for (const [kind, lbl, ic] of [['bar', 'Bar chart', 'bar-chart'], ['line', 'Line chart', 'line-chart'], ['pie', 'Pie chart', 'pie-chart']]) {
        const btn = el('button', {
          type: 'button',
          className: `btn${state.kind === kind ? ' is-active' : ''}`,
          'aria-pressed': String(state.kind === kind),
          onClick: () => {
            state.kind = kind;
            for (const [k, b] of typeBtns.entries()) {
              const active = k === kind;
              b.classList.toggle('is-active', active);
              b.setAttribute('aria-pressed', String(active));
            }
            refreshPreview();
          }
        }, icon(ic), el('span', {}, lbl));
        typeBtns.set(kind, btn);
        typeRow.appendChild(btn);
      }

      const titleId = `chart-title-${Math.random().toString(36).slice(2, 7)}`;
      const titleInput = el('input', {
        id: titleId,
        type: 'text',
        className: 'field-input',
        value: state.title,
        placeholder: 'Optional chart title'
      });
      titleInput.addEventListener('input', () => {
        state.title = titleInput.value;
        refreshPreview();
      });

      const showValCheck = el('input', {
        type: 'checkbox',
        checked: state.showValues
      });
      showValCheck.addEventListener('change', () => {
        state.showValues = Boolean(showValCheck.checked);
        refreshPreview();
      });

      rowsHost = el('tbody');
      addRowBtn = el('button', {
        type: 'button',
        className: 'btn btn-sm',
        disabled: state.data.length >= MAX_CHART_ROWS,
        onClick: () => {
          if (state.data.length >= MAX_CHART_ROWS) return;
          state.data.push({ label: `Item ${state.data.length + 1}`, value: 15 });
          renderDataRows();
          refreshPreview();
        }
      }, icon('plus', 'icon-sm'), el('span', {}, 'Add row'));

      const dataCol = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        el('table', { className: 'chart-data-table', 'aria-label': 'Chart data' },
          el('thead', {},
            el('tr', {},
              el('th', {}, 'Label'),
              el('th', { style: { width: '96px' } }, 'Value'),
              el('th', { 'aria-label': 'Remove' })
            )
          ),
          rowsHost
        ),
        addRowBtn
      );

      previewContainer = el('div');
      const previewBox = el('div', { className: 'chart-preview-box' },
        el('div', { style: { fontSize: '13px', fontWeight: '700', color: 'var(--ink-muted)' } }, 'Live preview'),
        previewContainer
      );

      body.appendChild(typeRow);
      body.appendChild(el('div', { className: 'more-row' },
        el('label', { for: titleId, className: 'dialog-label' }, 'Title'),
        titleInput,
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: '600' } },
          showValCheck,
          el('span', {}, 'Show values')
        )
      ));
      body.appendChild(el('div', { className: 'chart-editor-grid' }, dataCol, previewBox));

      renderDataRows();
      refreshPreview();
    },
    onConfirm() {
      return state.data.length > 0;
    }
  });

  if (confirmed) {
    onSave?.({
      kind: state.kind,
      title: state.title.trim(),
      showValues: state.showValues,
      data: state.data.slice(0, MAX_CHART_ROWS).map((d, i) => ({
        label: String(d.label || '').trim() || `Item ${i + 1}`,
        value: Number.isFinite(Number(d.value)) && Number(d.value) >= 0 ? Number(d.value) : 0
      }))
    });
  }
}

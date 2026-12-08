import { el, icon, openMenu, openPopover } from '../ui.js';
import { FONT_STACKS, PALETTE_SWATCHES, getTheme, resolveColorToken } from '../themes.js';
import { normalizeRuns, sanitizeRunHref } from '../model.js';

const TOOLBAR_BUILDERS = new Map();

export function registerToolbarBuilder(type, builderFn) {
  if (typeof type === 'string' && typeof builderFn === 'function') {
    TOOLBAR_BUILDERS.set(type, builderFn);
  }
}

function buildColorPickerPopover(popEl, close, {
  currentColor,
  theme,
  allowTransparent = false,
  allowThemeReset = false,
  allowShapeTint = false,
  shouldRestoreFocus = () => true,
  onPick
}) {
  popEl.appendChild(el('h3', { className: 'popover-title' }, 'Choose colour'));
  const grid = el('div', { className: 'colour-grid' });

  if (allowThemeReset) {
    grid.appendChild(el('button', {
      type: 'button',
      className: `swatch-btn${!currentColor ? ' is-active' : ''}`,
      style: { background: theme.text, color: theme.background },
      'aria-label': 'Theme ink colour',
      title: 'Theme default',
      onClick: () => {
        close(shouldRestoreFocus());
        onPick(null);
      }
    }, 'Auto'));
  }

  if (allowShapeTint) {
    grid.appendChild(el('button', {
      type: 'button',
      className: `swatch-btn${currentColor === 'theme-shape-fill' ? ' is-active' : ''}`,
      style: { background: theme.shapeFill, color: theme.text },
      'aria-label': 'Theme accent tint',
      title: 'Theme tint',
      onClick: () => {
        close(shouldRestoreFocus());
        onPick('theme-shape-fill');
      }
    }, 'Tint'));
  }

  if (allowTransparent) {
    grid.appendChild(el('button', {
      type: 'button',
      className: `swatch-btn${currentColor === 'transparent' ? ' is-active' : ''}`,
      style: { background: 'var(--bg-app)', color: 'var(--ink)' },
      'aria-label': 'No colour (transparent)',
      title: 'None',
      onClick: () => {
        close(shouldRestoreFocus());
        onPick('transparent');
      }
    }, 'None'));
  }

  for (const sw of PALETTE_SWATCHES) {
    const active = currentColor === sw.value;
    grid.appendChild(el('button', {
      type: 'button',
      className: `swatch-btn${active ? ' is-active' : ''}`,
      style: { background: sw.value },
      'aria-label': sw.label,
      title: sw.label,
      onClick: () => {
        close(shouldRestoreFocus());
        onPick(sw.value);
      }
    }));
  }
  popEl.appendChild(grid);

  const resolvedHex = (() => {
    const c = resolveColorToken(currentColor, theme, 'text');
    return /^#[0-9a-fA-F]{6}$/.test(c) ? c : (theme?.accent || '#0D6E63');
  })();

  const customInput = el('input', {
    type: 'color',
    className: 'color-picker-input',
    value: resolvedHex,
    'aria-label': 'Custom colour picker',
    onInput: (e) => {
      onPick(e.target.value);
    }
  });

  popEl.appendChild(el('div', { className: 'custom-color-row' },
    el('span', {}, 'Custom colour'),
    customInput
  ));
}

registerToolbarBuilder('text', (toolbar, targetEl, ctx) => {
  const theme = getTheme(ctx.deck.themeId);
  const fmtState = ctx.getTextFormatState(targetEl);
  const fontSize = Math.round(targetEl.fontSize || 36);
  const compact = ctx.tier >= 2;
  const effectiveColor = fmtState.color
    ? resolveColorToken(fmtState.color, theme, 'text')
    : (targetEl.role === 'caption' ? theme.muted : theme.text);

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'font-dec' },
    'aria-label': 'Decrease font size',
    title: 'Decrease font size',
    disabled: targetEl.locked,
    onClick: () => ctx.updateSelected((m) => {
      m.fontSize = Math.max(12, Math.round((m.fontSize || 36) - 2));
    }, 'Decrease font size')
  }, icon('minus')));

  toolbar.appendChild(el('span', { className: 'font-size-readout', 'aria-live': 'polite' }, String(fontSize)));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'font-inc' },
    'aria-label': 'Increase font size',
    title: 'Increase font size',
    disabled: targetEl.locked,
    onClick: () => ctx.updateSelected((m) => {
      m.fontSize = Math.min(160, Math.round((m.fontSize || 36) + 2));
    }, 'Increase font size')
  }, icon('plus')));

  toolbar.appendChild(el('div', { className: 'v-divider', 'aria-hidden': 'true' }));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'bold' },
    'aria-pressed': String(fmtState.bold),
    'aria-label': 'Bold',
    title: 'Bold (Ctrl+B)',
    disabled: targetEl.locked,
    onClick: () => ctx.applyTextPatch({ bold: !fmtState.bold }, 'Toggle bold')
  }, icon('bold'), compact ? null : el('span', {}, 'Bold')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'italic' },
    'aria-pressed': String(fmtState.italic),
    'aria-label': 'Italic',
    title: 'Italic (Ctrl+I)',
    disabled: targetEl.locked,
    onClick: () => ctx.applyTextPatch({ italic: !fmtState.italic }, 'Toggle italic')
  }, icon('italic'), compact ? null : el('span', {}, 'Italic')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'underline' },
    'aria-pressed': String(fmtState.underline),
    'aria-label': 'Underline',
    title: 'Underline (Ctrl+U)',
    disabled: targetEl.locked,
    onClick: () => ctx.applyTextPatch({ underline: !fmtState.underline }, 'Toggle underline')
  }, icon('underline')));

  const colorBtn = el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'text-color' },
    'aria-label': 'Text colour',
    'aria-expanded': 'false',
    title: 'Text colour',
    disabled: targetEl.locked
  },
    icon('text-color'),
    compact ? null : el('span', {}, 'Colour'),
    el('span', { className: 'colour-swatch-dot', style: { background: effectiveColor }, 'aria-hidden': 'true' })
  );
  colorBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const frozenRange = ctx.getSavedTextRange(targetEl.id);
    openPopover(colorBtn, (popEl, close) => {
      buildColorPickerPopover(popEl, close, {
        currentColor: fmtState.color,
        theme,
        allowThemeReset: true,
        shouldRestoreFocus: () => !ctx.isEditingText(targetEl.id),
        onPick: (col) => ctx.applyTextPatch({ color: col }, 'Change text colour', frozenRange)
      });
    }, { label: 'Text colour' });
  });
  toolbar.appendChild(colorBtn);

  const alignBtn = el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'align' },
    'aria-label': 'Align text',
    'aria-expanded': 'false',
    title: 'Align text',
    disabled: targetEl.locked
  }, icon('align'), compact ? null : el('span', {}, 'Align'));
  alignBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPopover(alignBtn, (popEl, close) => {
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'Align text'));
      const col = el('div', { className: 'align-choices' });
      for (const [val, lbl] of [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]) {
        col.appendChild(el('button', {
          type: 'button',
          className: `btn${targetEl.align === val ? ' is-active' : ''}`,
          'aria-pressed': String(targetEl.align === val),
          onClick: () => {
            close(!ctx.isEditingText(targetEl.id));
            ctx.updateSelected((m) => { m.align = val; }, 'Align text');
          }
        }, lbl));
      }
      popEl.appendChild(col);
    }, { label: 'Text alignment' });
  });
  toolbar.appendChild(alignBtn);

  const linkBtn = el('button', {
    type: 'button',
    className: `btn${fmt.href ? ' is-active' : ''}`,
    dataset: { tbKey: 'text-link' },
    'aria-label': fmt.href ? `Edit link (${fmt.href})` : 'Link',
    'aria-expanded': 'false',
    title: fmt.href ? `Link: ${fmt.href}` : 'Link (HTTPS or mailto)',
    disabled: targetEl.locked
  }, icon('link'), compact ? null : el('span', {}, 'Link'));

  linkBtn.addEventListener('mousedown', (e) => e.preventDefault());
  linkBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const savedRange = ctx.isEditingText(targetEl.id) ? ctx.getSavedTextRange?.(targetEl.id) : null;
    openPopover(linkBtn, (popEl, close) => {
      popEl.classList.add('more-panel');
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'Link URL'));
      const currentHref = ctx.getTextFormatState(targetEl).href || '';
      const urlInput = el('input', {
        type: 'url',
        className: 'field-input',
        value: currentHref,
        placeholder: 'https://example.com or mailto:...',
        'aria-label': 'Link URL'
      });
      const errorMsg = el('div', {
        style: { fontSize: '12px', color: 'var(--danger)', minHeight: '16px' },
        'aria-live': 'polite'
      });
      const applyLink = () => {
        const raw = urlInput.value.trim();
        if (!raw) {
          close(!ctx.isEditingText(targetEl.id));
          ctx.applyTextPatch({ href: null }, 'Remove link', savedRange);
          return;
        }
        const clean = sanitizeRunHref(raw);
        if (!clean) {
          errorMsg.textContent = 'Only https:// and mailto: links are allowed';
          urlInput.focus();
          return;
        }
        close(!ctx.isEditingText(targetEl.id));
        ctx.applyTextPatch({ href: clean }, 'Add link', savedRange);
      };
      urlInput.addEventListener('keydown', (ke) => {
        if (ke.key === 'Enter') {
          ke.preventDefault();
          applyLink();
        }
      });
      const actionRow = el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } });
      if (currentHref) {
        actionRow.appendChild(el('button', {
          type: 'button',
          className: 'btn btn-ghost',
          onClick: () => {
            close(!ctx.isEditingText(targetEl.id));
            ctx.applyTextPatch({ href: null }, 'Remove link', savedRange);
          }
        }, 'Remove'));
      }
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-primary',
        onClick: applyLink
      }, 'Apply'));
      popEl.append(urlInput, errorMsg, actionRow);
      requestAnimationFrame(() => {
        urlInput.focus();
        urlInput.select();
      });
    }, { label: 'Edit link URL' });
  });
  toolbar.appendChild(linkBtn);

  const moreBtn = el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'text-more' },
    'aria-label': 'More text options',
    'aria-expanded': 'false',
    title: 'More text & box options',
    disabled: targetEl.locked
  }, icon('dots'), compact ? null : el('span', {}, 'More'), icon('chevron-down', 'icon-sm'));

  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPopover(moreBtn, (popEl) => {
      popEl.classList.add('more-panel');
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'More text & box options'));

      const fontSelect = el('select', { className: 'field-select', 'aria-label': 'Font family' },
        el('option', { value: '' }, 'Font: Theme default'),
        ...FONT_STACKS.map((f) => el('option', { value: f.value }, `Font: ${f.label}`))
      );
      fontSelect.value = targetEl.fontFamily || '';
      fontSelect.addEventListener('change', () => {
        ctx.updateSelected((m) => { m.fontFamily = fontSelect.value || null; }, 'Change font');
      });

      const lhSelect = el('select', { className: 'field-select', 'aria-label': 'Line height' },
        ...[1.1, 1.25, 1.3, 1.45, 1.6, 1.8].map((v) =>
          el('option', { value: String(v) }, `Line spacing: ${v}`)
        )
      );
      lhSelect.value = String(targetEl.lineHeight || 1.3);
      lhSelect.addEventListener('change', () => {
        ctx.updateSelected((m) => { m.lineHeight = Number(lhSelect.value) || 1.3; }, 'Change line spacing');
      });

      popEl.appendChild(el('div', { className: 'more-row' }, fontSelect, lhSelect));

      const valignRow = el('div', { className: 'more-row' });
      const valignBtns = [];
      for (const [val, lbl] of [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]) {
        const vb = el('button', {
          type: 'button',
          className: `btn btn-sm${targetEl.valign === val ? ' is-active' : ''}`,
          'aria-pressed': String(targetEl.valign === val),
          onClick: () => {
            ctx.updateSelected((m) => { m.valign = val; }, 'Vertical align');
            for (const b of valignBtns) {
              const active = b === vb;
              b.classList.toggle('is-active', active);
              b.setAttribute('aria-pressed', String(active));
            }
          }
        }, lbl);
        valignBtns.push(vb);
        valignRow.appendChild(vb);
      }
      popEl.appendChild(valignRow);

      const fillSelect = el('select', { className: 'field-select', 'aria-label': 'Box fill colour' },
        el('option', { value: 'transparent' }, 'Box fill: None'),
        el('option', { value: 'theme-surface' }, 'Box fill: Theme surface'),
        el('option', { value: '#EFF6FF' }, 'Box fill: Soft blue'),
        el('option', { value: '#F3EBDD' }, 'Box fill: Soft sand'),
        el('option', { value: '#FFFFFF' }, 'Box fill: White')
      );
      fillSelect.value = targetEl.fill || 'transparent';
      fillSelect.addEventListener('change', () => {
        ctx.updateSelected((m) => { m.fill = fillSelect.value; }, 'Change box fill');
      });

      const strokeSelect = el('select', { className: 'field-select', 'aria-label': 'Box outline colour' },
        el('option', { value: 'transparent' }, 'Outline: None'),
        el('option', { value: 'theme-border' }, 'Outline: Theme border'),
        el('option', { value: 'theme-accent' }, 'Outline: Theme accent'),
        el('option', { value: 'theme-ink' }, 'Outline: Theme ink')
      );
      strokeSelect.value = targetEl.stroke || 'transparent';
      strokeSelect.addEventListener('change', () => {
        ctx.updateSelected((m) => { m.stroke = strokeSelect.value; }, 'Change box outline');
      });

      popEl.appendChild(el('div', { className: 'more-row' }, fillSelect, strokeSelect));
    }, { label: 'More text & box options' });
  });
  toolbar.appendChild(moreBtn);
});

registerToolbarBuilder('shape', (toolbar, targetEl, ctx) => {
  const theme = getTheme(ctx.deck.themeId);
  const isLine = targetEl.shape === 'line' || targetEl.shape === 'arrow';
  const compact = ctx.tier >= 2;

  if (!isLine) {
    const fillHex = resolveColorToken(targetEl.fill, theme, 'shapeFill');
    const fillBtn = el('button', {
      type: 'button',
      className: 'btn',
      dataset: { tbKey: 'shape-fill' },
      'aria-label': 'Shape fill colour',
      'aria-expanded': 'false',
      disabled: targetEl.locked
    },
      el('span', {}, 'Fill'),
      el('span', {
        className: 'colour-swatch-dot',
        style: { background: fillHex === 'transparent' ? 'transparent' : fillHex },
        'aria-hidden': 'true'
      })
    );
    fillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPopover(fillBtn, (popEl, close) => {
        buildColorPickerPopover(popEl, close, {
          currentColor: targetEl.fill,
          theme,
          allowTransparent: true,
          allowShapeTint: true,
          onPick: (col) => ctx.updateSelected((m) => { m.fill = col; }, 'Change shape fill')
        });
      }, { label: 'Shape fill colour' });
    });
    toolbar.appendChild(fillBtn);
  }

  const strokeHex = resolveColorToken(targetEl.stroke, theme, 'accent');
  const strokeBtn = el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'shape-stroke' },
    'aria-label': 'Shape outline colour',
    'aria-expanded': 'false',
    disabled: targetEl.locked
  },
    el('span', {}, isLine ? 'Colour' : (compact ? 'Line' : 'Outline')),
    el('span', {
      className: 'colour-swatch-dot',
      style: { background: strokeHex === 'transparent' ? 'transparent' : strokeHex },
      'aria-hidden': 'true'
    })
  );
  strokeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPopover(strokeBtn, (popEl, close) => {
      buildColorPickerPopover(popEl, close, {
        currentColor: targetEl.stroke,
        theme,
        allowTransparent: !isLine,
        onPick: (col) => ctx.updateSelected((m) => { m.stroke = col; }, 'Change shape stroke')
      });
    }, { label: 'Shape outline colour' });
  });
  toolbar.appendChild(strokeBtn);

  const swSelect = el('select', {
    className: 'field-select',
    dataset: { tbKey: 'shape-width' },
    style: { minWidth: compact ? '68px' : '82px', height: compact ? '38px' : '40px', flex: '0 0 auto' },
    'aria-label': 'Stroke width',
    disabled: targetEl.locked
  },
    ...(isLine ? [2, 4, 6, 8, 12] : [0, 2, 4, 6, 8, 12]).map((w) =>
      el('option', { value: String(w) }, w === 0 ? 'None' : `${w}px`)
    )
  );
  swSelect.value = String(targetEl.strokeWidth ?? 4);
  swSelect.addEventListener('change', () => {
    ctx.updateSelected((m) => { m.strokeWidth = Number(swSelect.value); }, 'Change stroke width');
  });
  toolbar.appendChild(swSelect);

  if (targetEl.shape === 'rect') {
    const radSelect = el('select', {
      className: 'field-select',
      dataset: { tbKey: 'shape-radius' },
      style: { minWidth: compact ? '72px' : '86px', height: compact ? '38px' : '40px', flex: '0 0 auto' },
      'aria-label': 'Corner radius',
      disabled: targetEl.locked
    },
      ...[0, 8, 16, 32].map((r) => el('option', { value: String(r) }, r === 0 ? 'Sharp' : `R ${r}`))
    );
    radSelect.value = String(targetEl.radius ?? 0);
    radSelect.addEventListener('change', () => {
      ctx.updateSelected((m) => { m.radius = Number(radSelect.value); }, 'Change corner radius');
    });
    toolbar.appendChild(radSelect);
  }
});

registerToolbarBuilder('image', (toolbar, targetEl, ctx) => {
  const hasImage = Boolean(targetEl.assetId || targetEl.src);
  const compact = ctx.tier >= 2;
  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'img-replace' },
    'aria-label': hasImage ? 'Replace picture' : 'Upload picture',
    disabled: targetEl.locked,
    onClick: () => ctx.onReplaceImage(targetEl)
  }, icon('image'), compact ? null : el('span', {}, hasImage ? 'Replace' : 'Upload')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'img-cover' },
    'aria-pressed': String(targetEl.fit !== 'contain'),
    disabled: targetEl.locked,
    onClick: () => ctx.updateSelected((m) => { m.fit = 'cover'; }, 'Image fit cover')
  }, el('span', {}, 'Cover')));

  toolbar.appendChild(el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'img-contain' },
    'aria-pressed': String(targetEl.fit === 'contain'),
    disabled: targetEl.locked,
    onClick: () => ctx.updateSelected((m) => { m.fit = 'contain'; }, 'Image fit contain')
  }, el('span', {}, 'Contain')));

  const altBtn = el('button', {
    type: 'button',
    className: 'btn',
    dataset: { tbKey: 'img-alt' },
    'aria-expanded': 'false',
    disabled: targetEl.locked
  }, el('span', {}, 'Alt'));
  altBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPopover(altBtn, (popEl, close) => {
      popEl.appendChild(el('h3', { className: 'popover-title' }, 'Image description (alt text)'));
      const input = el('input', {
        type: 'text',
        className: 'field-input',
        value: targetEl.alt || '',
        placeholder: 'Describe this image'
      });
      const saveBtn = el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        onClick: () => {
          close(true);
          ctx.updateSelected((m) => { m.alt = input.value; }, 'Update alt text');
        }
      }, 'Save');
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          saveBtn.click();
        }
      });
      popEl.appendChild(el('div', { className: 'more-row', style: { minWidth: '280px' } }, input, saveBtn));
    }, { label: 'Image alt text' });
  });
  toolbar.appendChild(altBtn);
});

export class FloatingToolbar {
  constructor(stageWrapEl, stageEl, callbacks) {
    this.stageWrapEl = stageWrapEl;
    this.stageEl = stageEl;
    this.callbacks = callbacks;
    this.savedTextRange = null;
    this._lastSelectionKey = '';

    this.node = el('div', {
      className: 'floating-toolbar',
      role: 'toolbar',
      'aria-label': 'Selection formatting',
      hidden: true
    });

    // Preserve active inline text selection when interacting with toolbar buttons
    this.node.addEventListener('mousedown', (e) => {
      const captured = this.callbacks.captureTextRange?.();
      this.savedTextRange = captured || null;
      if (e.target.closest('button')) {
        e.preventDefault();
      }
    });

    this.stageWrapEl.appendChild(this.node);
  }

  getSavedRangeFor(elementId) {
    const live = this.callbacks.captureTextRange?.();
    if (live && live.elementId === elementId) return live;
    if (this.savedTextRange && this.savedTextRange.elementId === elementId) {
      return this.savedTextRange;
    }
    return null;
  }

  _renderContents(selectedElements, deck, tier) {
    this.node.replaceChildren();
    this.node.classList.toggle('is-compact', tier >= 2);

    const first = selectedElements[0];
    const allLocked = selectedElements.every((e) => e.locked);

    if (selectedElements.length === 1) {
      const builder = TOOLBAR_BUILDERS.get(first.type);
      if (builder) {
        builder(this.node, first, {
          deck,
          tier,
          isEditingText: (id) => Boolean(this.callbacks.isEditingElement?.(id)),
          getTextFormatState: (m) => this.callbacks.getTextFormatState?.(m) || {
            bold: normalizeRuns(m.text).every((r) => r.bold),
            italic: normalizeRuns(m.text).every((r) => r.italic),
            underline: normalizeRuns(m.text).every((r) => r.underline),
            color: normalizeRuns(m.text)[0]?.color || null,
            href: normalizeRuns(m.text).find((r) => r.href)?.href || null
          },
          getSavedTextRange: (elementId) => this.getSavedRangeFor(elementId),
          applyTextPatch: (patch, label, explicitRange = null) => {
            const candidate = explicitRange || this.getSavedRangeFor(first.id);
            const validRange = candidate && candidate.elementId === first.id ? candidate : null;
            this.callbacks.onApplyTextPatch?.(first, patch, validRange, label);
          },
          updateSelected: (mutator, label) => this.callbacks.onUpdateElements?.([first.id], mutator, label),
          onReplaceImage: (m) => this.callbacks.onReplaceImage?.(m),
          onEditChart: (m) => this.callbacks.onEditChart?.(m)
        });
        this.node.appendChild(el('div', { className: 'v-divider', 'aria-hidden': 'true' }));
      }
    } else {
      this.node.appendChild(el('span', {
        style: { padding: '0 8px', fontSize: '14px', fontWeight: '600', color: 'var(--ink-muted)' }
      }, `${selectedElements.length} selected`));
      this.node.appendChild(el('div', { className: 'v-divider', 'aria-hidden': 'true' }));
    }

    const moreActionItems = () => {
      const items = [];
      if (tier >= 1) {
        items.push(
          { label: 'Bring forward', onSelect: () => this.callbacks.onZOrder?.('forward') },
          { label: 'Send back', onSelect: () => this.callbacks.onZOrder?.('backward') }
        );
      }
      items.push(
        { label: 'Bring to front', onSelect: () => this.callbacks.onZOrder?.('front') },
        { label: 'Send to back', onSelect: () => this.callbacks.onZOrder?.('back') }
      );
      if (tier >= 1) {
        items.push(
          { separator: true },
          { label: 'Duplicate', icon: 'duplicate', onSelect: () => this.callbacks.onDuplicate?.() },
          { label: allLocked ? 'Unlock' : 'Lock', icon: allLocked ? 'unlock' : 'lock', onSelect: () => this.callbacks.onToggleLock?.() }
        );
      }
      return items;
    };

    if (tier === 0) {
      this.node.appendChild(el('button', {
        type: 'button',
        className: 'btn',
        dataset: { tbKey: 'z-forward' },
        'aria-label': 'Bring forward',
        title: 'Bring forward',
        onClick: () => this.callbacks.onZOrder?.('forward')
      }, el('span', {}, 'Forward')));

      this.node.appendChild(el('button', {
        type: 'button',
        className: 'btn',
        dataset: { tbKey: 'z-backward' },
        'aria-label': 'Send back',
        title: 'Send back',
        onClick: () => this.callbacks.onZOrder?.('backward')
      }, el('span', {}, 'Back')));

      this.node.appendChild(el('button', {
        type: 'button',
        className: 'btn',
        dataset: { tbKey: 'duplicate' },
        'aria-label': 'Duplicate selection',
        title: 'Duplicate (Ctrl+D)',
        onClick: () => this.callbacks.onDuplicate?.()
      }, icon('duplicate', 'icon-sm')));

      this.node.appendChild(el('button', {
        type: 'button',
        className: 'btn',
        dataset: { tbKey: 'lock' },
        'aria-pressed': String(allLocked),
        'aria-label': allLocked ? 'Unlock selection' : 'Lock selection',
        title: allLocked ? 'Unlock' : 'Lock',
        onClick: () => this.callbacks.onToggleLock?.()
      }, icon(allLocked ? 'lock' : 'unlock', 'icon-sm')));
    }

    this.node.appendChild(el('button', {
      type: 'button',
      className: 'btn',
      dataset: { tbKey: 'delete' },
      'aria-label': 'Delete selection',
      title: 'Delete',
      disabled: allLocked,
      onClick: () => this.callbacks.onDelete?.()
    }, icon('trash', 'icon-sm')));

    const overflowBtn = el('button', {
      type: 'button',
      className: 'btn',
      dataset: { tbKey: 'actions-more' },
      'aria-label': 'More element actions',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      title: 'More actions'
    }, icon('dots', 'icon-sm'));
    overflowBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openMenu(overflowBtn, moreActionItems(), { label: 'Element actions' });
    });
    this.node.appendChild(overflowBtn);
  }

  update(selectedElements, deck, scale) {
    const selKey = (selectedElements || []).map((e) => e.id).join(',');
    if (selKey !== this._lastSelectionKey) {
      this._lastSelectionKey = selKey;
      this.savedTextRange = null;
    }

    if (!selectedElements || selectedElements.length === 0) {
      this.node.hidden = true;
      this.node.replaceChildren();
      return;
    }

    const focusedTbEl = this.node.contains(document.activeElement)
      ? document.activeElement.closest('[data-tb-key]')
      : null;
    const focusedTbKey = focusedTbEl?.dataset.tbKey || null;

    this.node.hidden = false;
    const availWidth = Math.max(240, (this.stageEl.clientWidth || 720) - 16);

    this._renderContents(selectedElements, deck, 0);
    if (this.node.offsetWidth > availWidth) {
      this._renderContents(selectedElements, deck, 1);
      if (this.node.offsetWidth > availWidth) {
        this._renderContents(selectedElements, deck, 2);
      }
    }

    if (focusedTbKey) {
      const targetBtn = this.node.querySelector(`[data-tb-key="${CSS.escape(focusedTbKey)}"]`)
        || this.node.querySelector('[data-tb-key="actions-more"]');
      if (targetBtn && !targetBtn.disabled && typeof targetBtn.focus === 'function') {
        targetBtn.focus({ preventScroll: true });
      }
    }

    this.positionAboveSelection(selectedElements, scale);
  }

  positionAboveSelection(selectedElements, scale) {
    const s = scale || 0.5;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const m of selectedElements) {
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.w);
      maxY = Math.max(maxY, m.y + m.h);
    }

    const stageRect = this.stageEl.getBoundingClientRect();
    const wrapRect = this.stageWrapEl.getBoundingClientRect();
    const tbW = this.node.offsetWidth || 320;
    const tbH = this.node.offsetHeight || 48;

    const selCenterPx = ((minX + maxX) / 2) * s;
    const selTopPx = minY * s;
    const selBottomPx = maxY * s;

    let leftPx = selCenterPx - tbW / 2;
    if (stageRect.width > 0 && wrapRect.width > 0) {
      const minLeft = (stageRect.left + 8) - wrapRect.left;
      const maxLeft = (stageRect.right - 8 - tbW) - wrapRect.left;
      leftPx = maxLeft >= minLeft
        ? Math.max(minLeft, Math.min(maxLeft, leftPx))
        : minLeft;
    } else {
      const wrapWidth = this.stageWrapEl.clientWidth || 720;
      leftPx = Math.max(-8, Math.min(wrapWidth - tbW + 8, leftPx));
    }

    let topPx = selTopPx - tbH - 12;
    if (stageRect.height > 0 && wrapRect.height > 0) {
      const minTop = (stageRect.top + 6) - wrapRect.top;
      const maxTop = (stageRect.bottom - 6 - tbH) - wrapRect.top;
      if (topPx < minTop) {
        const belowTop = selBottomPx + 12;
        topPx = belowTop <= maxTop ? belowTop : minTop;
      }
    } else if (topPx < -56) {
      topPx = selBottomPx + 12;
    }

    this.node.style.left = `${Math.round(leftPx)}px`;
    this.node.style.top = `${Math.round(topPx)}px`;
  }
}

/**
 * Small DOM widgets for the panels (settings.js, builder.js): a row of choices, a switch, a slider, a button,
 * a section. Each returns { el, set(value) } so the panel can follow the game's state without rebuilding itself.
 */
(function (Rome) {
  'use strict';

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** A titled group of rows. */
  function section(title) {
    const box = el('section', 'ui-section');
    box.append(el('h3', null, title));
    return box;
  }

  /** A label on the left and a control on the right. `note` is a small line under the label. */
  function row(label, control, note) {
    const r = el('div', 'ui-row');
    const l = el('div', 'ui-label');
    l.append(el('span', null, label));
    if (note) l.append(el('small', null, note));
    r.append(l, control);
    return r;
  }

  /** One of several choices: options are [value, title]. */
  function choice(options, onChange) {
    const box = el('div', 'ui-choice');
    const buttons = new Map();
    for (const [value, title] of options) {
      const b = el('button', null, title);
      b.type = 'button';
      b.addEventListener('click', () => { b.blur(); onChange(value); });
      buttons.set(value, b);
      box.append(b);
    }
    return {
      el: box,
      set(value) { for (const [v, b] of buttons) b.classList.toggle('on', v === value); },
    };
  }

  /**
   * One of several choices by its look: a scrolling grid of pictures with a name. `picture(value)` gives the image
   * element, or null for a choice that looks like nothing.
   */
  function pictures(options, onChange, picture) {
    const box = el('div', 'ui-pictures');
    const buttons = new Map();
    for (const [value, title] of options) {
      const b = el('button'), img = picture(value);
      b.type = 'button';
      b.title = title;
      b.append(img || el('i', 'ui-picture'), el('span', null, title));
      b.addEventListener('click', () => { b.blur(); onChange(value); });
      buttons.set(value, b);
      box.append(b);
    }
    return {
      el: box,
      set(value) { for (const [v, b] of buttons) b.classList.toggle('on', v === value); },
      /** Scrolls so that the choice `value` is in sight. */
      show(value) {
        const b = buttons.get(value);
        if (!b) return;
        const top = b.offsetTop, low = top + b.offsetHeight;
        if (top < box.scrollTop) box.scrollTop = top - 4;
        else if (low > box.scrollTop + box.clientHeight) box.scrollTop = low - box.clientHeight + 4;
      },
    };
  }

  /** One of several choices as a drop-down list. */
  function menu(options, onChange) {
    const e = el('select', 'ui-menu');
    for (const [value, title] of options) {
      const o = el('option', null, title);
      o.value = value;
      e.append(o);
    }
    e.addEventListener('change', () => { e.blur(); onChange(e.value); });
    return { el: e, set(value) { e.value = value; } };
  }

  /** An on/off switch. */
  function toggle(onChange) {
    const b = el('button', 'ui-switch');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.append(el('i'));
    let state = false;
    b.addEventListener('click', () => { b.blur(); onChange(!state); });
    return {
      el: b,
      set(on) { state = !!on; b.classList.toggle('on', state); b.setAttribute('aria-checked', String(state)); },
    };
  }

  /** A slider; `format(value)` is shown beside it. `onChange` is called while it is dragged. */
  function slider(min, max, step, format, onChange) {
    const box = el('div', 'ui-slider');
    const input = el('input');
    input.type = 'range';
    input.min = min; input.max = max; input.step = step;
    const out = el('output');
    input.addEventListener('input', () => { out.textContent = format(+input.value); onChange(+input.value); });
    input.addEventListener('change', () => input.blur());
    box.append(input, out);
    return {
      el: box,
      /** Does not move the slider while the person holds it. */
      set(v) {
        if (document.activeElement === input) return;
        input.value = v;
        out.textContent = format(v);
      },
    };
  }

  /** A plain button. */
  function button(title, onClick, cls) {
    const b = el('button', 'ui-button' + (cls ? ' ' + cls : ''), title);
    b.type = 'button';
    b.addEventListener('click', () => { b.blur(); onClick(); });
    return b;
  }

  /** A list of key and meaning pairs. */
  function keys(pairs) {
    const dl = el('dl', 'ui-keys');
    for (const [k, what] of pairs) { dl.append(el('dt', null, Rome.keys ? Rome.keys.fill(k) : k), el('dd', null, what)); }
    return dl;
  }

  /** A category for the person to read: 'religious monument' is 'religious'; 'monument' alone says nothing and is dropped. */
  function plainCategory(category) {
    return (category || '').replace(/\s*\bmonument\b/i, '').trim();
  }

  /**
   * True while something other than the walk has the screen or the keys: an edit mode, the builder,
   * the settings, the notes or the map, or the saving popup. The Play button of the
   * game modes (gamesgate.js) steps aside for it.
   */
  function busyElsewhere(game) {
    const shown = (id) => { const e = document.getElementById(id); return !!e && !e.hidden; };
    return !!game.edits.active || game.input.covered() || shown('builder') || shown('reloading');
  }

  Rome.ui = { busyElsewhere, plainCategory, el, section, row, choice, pictures, menu, toggle, slider, button, keys };
})(window.Rome);

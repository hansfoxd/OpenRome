/**
 * DocsPanel: what is known about the thing the crosshair is on, opened with I, in a scrollable window; the mouse is released while it is
 * open. The first tab is its history with photographs of what is left (ui/history.js), where there is one. Then come longer texts in
 * markdown, if there are any (data/docs.js), each on its own tab, and last what the plan says: description, grade, sources and notes.
 * The travel menu (ui/travel.js) opens it too, over itself, with a button to go there.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;

  // ---- a small markdown renderer: headings, paragraphs, lists, tables, quotes, code, rules, bold, italic, code, links

  function inline(parent, text) {
    const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)]*\))/g;
    let at = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > at) parent.append(text.slice(at, m.index));
      const t = m[0];
      if (m[1]) parent.append(ui.el('code', null, t.slice(1, -1)));
      else if (m[2]) { const b = ui.el('strong'); inline(b, t.slice(2, -2)); parent.append(b); }
      else if (m[3]) { const i = ui.el('em'); inline(i, t.slice(1, -1)); parent.append(i); }
      else {
        const label = t.slice(1, t.indexOf(']')), url = t.slice(t.indexOf('(') + 1, -1);
        if (/^https?:/.test(url)) {
          const a = ui.el('a', null, label);
          a.href = url; a.target = '_blank'; a.rel = 'noopener';
          parent.append(a);
        } else parent.append(label); // a link to another file in the repository: the text only
      }
      at = m.index + t.length;
    }
    if (at < text.length) parent.append(text.slice(at));
  }

  function cells(line) { return line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); }

  function render(md) {
    const root = ui.el('div', 'md');
    const lines = md.replace(/\r/g, '').split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      let m;
      if (/^```/.test(line)) {
        const code = [];
        for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
        i++;
        root.append(ui.el('pre', null, code.join('\n')));
      } else if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
        const h = ui.el('h' + Math.min(6, m[1].length + 1));
        inline(h, m[2]);
        root.append(h);
        i++;
      } else if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
        root.append(ui.el('hr'));
        i++;
      } else if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        const table = ui.el('table');
        const head = ui.el('tr');
        for (const c of cells(line)) { const th = ui.el('th'); inline(th, c); head.append(th); }
        table.append(head);
        for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
          const tr = ui.el('tr');
          for (const c of cells(lines[i])) { const td = ui.el('td'); inline(td, c); tr.append(td); }
          table.append(tr);
        }
        const wrap = ui.el('div', 'md-table');
        wrap.append(table);
        root.append(wrap);
      } else if (/^>/.test(line)) {
        const q = [];
        for (; i < lines.length && /^>/.test(lines[i]); i++) q.push(lines[i].replace(/^>\s?/, ''));
        const bq = ui.el('blockquote');
        inline(bq, q.join(' '));
        root.append(bq);
      } else if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const list = ui.el(ordered ? 'ol' : 'ul');
        let li = null;
        for (; i < lines.length && lines[i].trim(); i++) {
          const item = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
          if (item) { li = ui.el('li'); inline(li, item[2]); list.append(li); } // a nested bullet is shown flat
          else if (li && /^\s+\S/.test(lines[i])) li.append(' ', lines[i].trim());
          else break;
        }
        root.append(list);
      } else {
        const para = [];
        for (; i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*\|)/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]); i++) para.push(lines[i].trim());
        const p = ui.el('p');
        inline(p, para.join(' '));
        root.append(p);
      }
    }
    return root;
  }

  // Longer texts for each monument may lie beside the game, in data/docs.js (Rome.docs). Without them the panel shows the record.
  if (window.location.protocol !== 'https:') {
    const s = document.createElement('script');
    s.src = 'data/docs.js';
    s.onerror = () => s.remove();
    document.head.append(s);
  }

  class DocsPanel {
    constructor(root, game) {
      this.root = root;
      this.game = game;
      this.open = false;
      const box = ui.el('div', 'docs-box');
      this.title = ui.el('h2');
      this.sub = ui.el('p', 'docs-sub');
      const head = ui.el('header');
      const titles = ui.el('div');
      titles.append(this.title, this.sub);
      this.shut = ui.button('', () => this.close(), 'ui-close');
      this.visit = ui.button('Teleport', () => { const { go } = this.from; this.close(); go(); }, 'main');
      const buttons = ui.el('div', 'docs-buttons');
      buttons.append(this.visit, this.shut);
      head.append(titles, buttons);
      this.tabs = ui.el('div', 'docs-tabs');
      this.body = ui.el('div', 'docs-body');
      this.body.tabIndex = -1; // so that the arrow keys can scroll it
      box.append(head, this.tabs, this.body);
      root.append(box);
      root.addEventListener('click', (e) => { if (e.target === root) this.close(); });
    }

    /** The files that belong to a landmark record: { specs: [[name, text]], research: [name, text] | null }. */
    filesFor(rec) {
      const docs = Rome.docs;
      if (!docs || !rec) return { specs: [], research: null };
      const keys = [rec.id];
      const m = /^(M\d+[a-z]?)/.exec(rec.modelId || '');
      if (m) keys.push(m[1]);
      const specs = [];
      let research = null;
      for (const k of keys) {
        const e = docs.byKey[k];
        if (!e) continue;
        for (const s of e.spec) if (!specs.some((x) => x[0] === s)) specs.push([s, docs.specs[s]]);
        if (e.research && !research) research = [e.research, docs.research[e.research]];
      }
      return { specs, research };
    }

    /** Shows what the crosshair is on (`cross`, the Crosshair component). Returns false if it is on nothing. */
    showFor(cross) {
      if (!cross || !cross.active || !cross.hit || !cross.recordId) return false;
      const rec = this.game.plan.get(cross.kind, cross.recordId);
      if (!rec) return false;
      this.show(rec, cross);
      return true;
    }

    /**
     * Shows a record of the plan. `about` is what the crosshair says of it: { kind, title, category, tag, description }.
     * `from` is given by a list that stays open under the window: { go, back }, to travel there (null if one cannot) and after closing.
     */
    show(rec, about, from = null) {
      const files = about.kind === 'landmarks' ? this.filesFor(rec) : { specs: [], research: null };
      this.from = from;
      this.root.classList.toggle('over', !!from);
      this.shut.textContent = from ? 'Back (Esc)' : Rome.keys.fill('Close ({history})');
      this.visit.hidden = !(from && from.go);
      this.title.textContent = rec.name || about.title;
      const english = (rec.english || '').split(', ')[0];
      this.sub.textContent = [english === rec.name ? '' : english, ui.plainCategory(about.category), about.tag, rec.id, rec.grade ? 'evidence grade ' + rec.grade : ''].filter(Boolean).join(' · ');

      const pages = [];
      if (files.research) pages.push(['Research', files.research[0], files.research[1]]);
      for (const [name, text] of files.specs) pages.push(['Spec', name, text]);
      // The record itself: always there, and all there is for a monument with no file.
      const own = ['## About this record', '', about.description || '', ''];
      if (rec.dateBuilt) own.push('**Built:** ' + rec.dateBuilt + (rec.dateBuilt < 0 ? ' BC' : ' AD'), '');
      if (rec.grade) own.push('**Evidence grade:** ' + rec.grade + ' (A remains in place fix its site and plan; B known in part, from the marble plan or some remains; C named in texts, place estimated; D inferred)', '');
      if (rec.sourceIds && rec.sourceIds.length) {
        own.push('**Sources:** ' + rec.sourceIds.join(', '), '');
      }
      if (rec.notes) own.push('### Notes', '', rec.notes, '');
      pages.push(['Record', null, own.join('\n')]);
      this._show(pages.map((p) => ({ title: p[0], file: p[1], node: render(p[2]) })));
      // The history opens first. Its texts are brought in now, so the first time it may come a moment after the window.
      const shown = this._pages, first = shown[0];
      const withHistory = () => {
        const node = this.open && this._pages === shown && Rome.placeHistory.page((about.kind === 'blocks' && Rome.blockfill.historyOf(rec)) || rec.id);
        if (node) this._show([{ title: 'History', file: null, node }, ...shown], this._at === first ? 0 : 1 + shown.indexOf(this._at));
      };
      this.root.hidden = false;
      this.open = true;
      Rome.placeHistory.load().then(withHistory, () => {});
      if (document.pointerLockElement) document.exitPointerLock();
      if (this.onToggle) this.onToggle(true);
    }

    /** Puts up the pages, each { title, file, node }, with page `at` open. */
    _show(pages, at = 0) {
      this._pages = pages;
      this.tabs.textContent = '';
      this._buttons = this._pages.map((p, n) => {
        const b = ui.el('button', null, p.title);
        b.type = 'button';
        b.addEventListener('click', () => { b.blur(); this._select(n); });
        this.tabs.append(b);
        return b;
      });
      this.tabs.hidden = this._pages.length < 2;
      this._select(at);
    }

    _select(n) {
      this._buttons.forEach((b, k) => b.classList.toggle('on', k === n));
      const p = (this._at = this._pages[n]);
      this.body.textContent = '';
      if (p.file) this.body.append(ui.el('p', 'docs-file', p.file));
      this.body.append(p.node);
      this.body.scrollTop = 0;
    }

    close(relock) {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      if (this.from) this.from.back();
      else if (relock !== false) this.game.input.lock();
      if (this.onToggle) this.onToggle(false);
    }
  }

  Rome.DocsPanel = DocsPanel;
})(window.Rome);

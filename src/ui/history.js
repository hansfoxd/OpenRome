/**
 * The history of a building: what happened there, what is left of it today, and photographs of that. `Rome.placeHistory.page(id)` gives it
 * for a record of the plan, or null. The game shows it in the window of the I key (ui/docs.js), the phone page on its card (mobile/panels.js).
 * The texts (data/history.js) come in when first asked for, and the pictures (data/photos/) only when the page is on the screen.
 */
(function (Rome) {
  'use strict';

  const TEXTS = 'data/history.js', STYLE = 'src/ui/history.css', PHOTOS = 'data/photos/';

  let loading = null;
  /** Brings in the texts; afterwards `page` answers. */
  function load() {
    if (!loading) {
      const add = (tag, fields) => new Promise((res, rej) => {
        const e = Object.assign(document.createElement(tag), fields);
        e.onload = res;
        e.onerror = () => { e.remove(); rej(new Error('could not load ' + (fields.src || fields.href))); };
        document.head.append(e);
      });
      loading = Promise.all([add('link', { rel: 'stylesheet', href: STYLE }), add('script', { src: TEXTS })]);
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function link(text, href) {
    const a = el('a', null, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  /** The page of a licence such as "CC BY-SA 3.0 de"; null for the public domain. */
  function terms(licence) {
    if (licence === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
    const m = /^CC ([A-Z-]+) ([\d.]+)(?: ([a-z]+))?$/.exec(licence);
    return m && 'https://creativecommons.org/licenses/' + m.slice(1).filter(Boolean).join('/').toLowerCase() + '/';
  }

  /** The record that tells of `id`: a part of a building may point to the whole. */
  function entry(id) {
    const all = Rome.history || {};
    const e = all[id];
    return typeof e === 'string' ? all[e] : e;
  }

  /** What the travel menu asks of a record: { stands, photos }, whether something of it can still be seen and how many pictures there are. Null without a text. */
  function about(id) {
    const e = entry(id);
    return e ? { stands: !!e.stands, photos: (e.photos || []).length } : null;
  }

  /** The photograph over the whole screen, until it is clicked or a key is pressed. */
  function enlarge(photo) {
    const veil = el('div', 'photo-veil'), img = el('img');
    img.src = PHOTOS + photo.file;
    img.alt = photo.shows;
    veil.append(img, el('p', null, photo.shows));
    const close = () => { veil.remove(); window.removeEventListener('keydown', key, true); };
    const key = (e) => { e.preventDefault(); e.stopImmediatePropagation(); close(); };
    veil.addEventListener('click', (e) => { e.stopPropagation(); close(); });
    window.addEventListener('keydown', key, true);
    document.body.append(veil);
  }

  function figure(photo) {
    const f = el('figure'), open = el('button'), img = el('img'), note = el('figcaption', null, photo.shows), credit = el('small');
    img.loading = 'lazy';
    img.width = photo.size[0];
    img.height = photo.size[1];
    img.alt = photo.shows;
    img.src = PHOTOS + photo.file;
    img.onerror = () => f.remove();
    open.type = 'button';
    open.title = 'Enlarge';
    open.addEventListener('click', () => enlarge(photo));
    open.append(img);
    const legal = terms(photo.licence);
    credit.append('Photo: ', link(photo.by, photo.source), ', ', legal ? link(photo.licence, legal) : photo.licence);
    note.append(credit);
    f.append(open, note);
    return f;
  }

  /** The page about record `id`, or null if nothing is written about it. */
  function page(id) {
    const e = entry(id);
    if (!e) return null;
    const root = el('div', 'history'), photos = e.photos || [];
    if (e.like) root.append(el('p', 'history-like', e.like));
    if (photos.length) root.append(figure(photos[0]));
    for (const t of e.facts) root.append(el('p', null, t));
    root.append(el('h3', null, e.like ? 'Where one still stands' : 'What is left today'), el('p', null, e.today));
    if (photos.length > 1) {
      const more = el('div', 'history-photos');
      for (const p of photos.slice(1)) more.append(figure(p));
      root.append(more);
    }
    if (e.read) {
      const p = el('p', 'history-read', 'Read more: ');
      p.append(link(e.read + ' on Wikipedia', 'https://en.wikipedia.org/wiki/' + encodeURIComponent(e.read.replace(/ /g, '_'))));
      root.append(p);
    }
    return root;
  }

  Rome.placeHistory = { load, page, about, terms };
})(window.Rome);

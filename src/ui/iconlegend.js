/**
 * IconLegend: what the icons over the city mean, at the left while they are switched on (Y, ecs/systems/markers.js). It lists
 * the kinds that are on the map now and draws them from render/icons.js as the pins are, so a new kind is in it by itself.
 * Its name is that of the travel menu (plan/places.js) or the one in render/icons.js. The person's own markers
 * are among them once there are any. Under a line come the icons that do not go with Y: the ways in to the games (ui/gamesgate.js)
 * and, while the settings have them on, the paintings (ecs/systems/paintings.js). While the mouse is free (Ctrl+Y or Esc) a click on a kind leaves its icons out or brings them
 * back; the choice is kept with the settings.
 */
(function (Rome) {
  'use strict';

  const { el, button } = Rome.ui;

  class IconLegend {
    /** `root` is the empty #icon-legend element. */
    constructor(root, game) {
      this.root = root;
      this.game = game;
      this._now = '';
      game.markers.onToggle = () => this.sync();
      document.addEventListener('pointerlockchange', () => this.sync()); // the last line says how to choose, or offers it
    }

    /** The kinds of pin that come with Y. */
    _kinds() {
      const g = this.game, kinds = g.markers.kinds();
      if (g.marks.all.length) kinds.push('marker');
      return kinds;
    }

    /** The kinds of icon that are there without Y. */
    _always() {
      const kinds = new Set();
      for (const door of Rome.gamesDoors || []) if (this.game.entrances.spot(door)) kinds.add(door.glyph);
      if (this.game.markers.wants('painting') && this.game.paintings.records().length) kinds.add('painting'); // only the settings bring them: neither All nor a click here
      return [...kinds];
    }

    /** Follows the game; called a few times a second. */
    sync() {
      const m = this.game.markers, free = !this.game.input.locked;
      this.root.hidden = !m.showing;
      if (this.root.hidden) return;
      const order = Rome.places.GROUPS.map((g) => g[2]), at = (k) => (order.includes(k) ? order.indexOf(k) : order.length);
      const kinds = this._kinds().sort((a, b) => at(a) - at(b)), always = this._always();
      const now = [kinds, always, [...m.off], free].join('|');
      if (now === this._now) return;
      this._now = now;
      this.root.replaceChildren(...kinds.map((k) => this._row(k)));
      if (always.length) this.root.append(el('small', null, Rome.keys.fill('Also without {icons}')), ...always.map((k) => this._row(k)));
      const foot = el('p', 'choose');
      if (free) foot.append('Show', button('All', () => m.choose(kinds.concat(always), true)), button('None', () => m.choose(kinds, false)));
      else foot.append('Ctrl+Y to choose');
      this.root.append(foot);
    }

    /** One kind, which a click switches. */
    _row(kind) {
      const m = this.game.markers, on = m.wants(kind);
      const row = el('button', on ? 'kind' : 'kind off'), icon = el('i', 'travel-icon'), group = Rome.places.GROUPS.find((g) => g[2] === kind);
      row.type = 'button';
      row.tabIndex = -1; // Tab is the builder's
      row.title = on ? 'Click to hide these icons' : 'Click to show these icons';
      row.setAttribute('aria-pressed', String(on));
      row.addEventListener('click', () => { row.blur(); m.choose([kind], !m.wants(kind)); });
      icon.style.backgroundColor = Rome.icons.colour(kind);
      icon.style.backgroundImage = 'url(' + Rome.icons.glyphUrl(kind) + ')';
      row.append(icon, el('span', null, group ? group[1] : Rome.icons.title(kind)));
      return row;
    }
  }

  Rome.IconLegend = IconLegend;
})(window.Rome);

/**
 * BuilderPanel: what is on the right while the builder is open: overlays, the plan editor and the keys. Tab opens and
 * closes the builder (EditSession.toggle); its tools are in the bar at the bottom and the card at the left
 * (ui/editpanel.js). The developer readout (coordinates, chunks, people) is switched on here and shows while exploring.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;
  const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  // The keys that every edit mode shares (ecs/systems/editsession.js), and those of each.
  const KEYS_EDIT = [
    ['1 - 9', 'choose the tab'], ['Click', 'pick'], ['Drag a handle', 'move, turn'], ['{edit.new}', 'draw a new one'], ['Enter', 'finish it'], ['{edit.point}', 'add a point here'],
    ['Delete', 'remove'], ['Arrows', 'nudge'], ['{edit.left} / {edit.right}', 'turn'], ['{edit.snap}', 'snapping'], ['Ctrl+Z / Y', 'undo / redo'], ['Right click', 'cancel, or on a line add or delete a point'], ['Esc', 'step back'], ['Ctrl+S', 'save'],
  ];
  const KEYS_BRUSH = [['1 - 9', 'choose the tab'], ['Hold the button', 'paint'], ['Ctrl', 'rub out'], ['{edit.before} / {edit.after}', 'what to paint'], ['{edit.less} / {edit.more}', 'brush size'], ['{edit.group-} / {edit.group+}', 'brush, line or area'], ['{edit.snap}', 'snapping of lines'], ['Ctrl+Z / Y', 'undo / redo'], ['Ctrl+S', 'save']];
  const KEYS_TERRAIN = [['1 - 9', 'choose the tab'], ['Hold the button', 'shape the ground'], ['Ctrl', 'lower instead of raise'], ['{edit.before} / {edit.after}', 'which tool'], ['{edit.less} / {edit.more}', 'brush size'], ['{edit.group-} / {edit.group+}', 'strength'], ['Ctrl+Z / Y', 'undo / redo'], ['Right click', 'cancel'], ['Ctrl+S', 'save']];
  const KEYS_ROAD = [['1 - 9', 'choose the tab'], ['Click', 'pick a road'], ['Drag a road', 'bend it, move its end'], ['{edit.new}', 'new road: click out its points'], ['Right click', 'end a new road; add or delete a point of the picked one; beside it let go'], ['Delete', 'remove'], ['{edit.before} / {edit.after}', 'type'], ['{edit.less} / {edit.more}', 'width'],
    ['Ctrl+Z / Y', 'undo / redo'], ['Ctrl+S', 'save']];
  const OWN_KEYS = { RoadEdit: KEYS_ROAD, TerrainEdit: KEYS_TERRAIN, PaintEdit: KEYS_BRUSH }; // instead of the shared ones
  const KEYS_MODE = {
    FillEdit: [['{edit.before} / {edit.after}', 'paved / ground'], ['{edit.less} / {edit.more}', 'clearance']],
    FillOverrideEdit: [['{edit.before} / {edit.after}', 'what fills the strip'], ['{edit.group-} / {edit.group+}', 'furniture']],
    FenceEdit: [['{edit.before} / {edit.after}', 'type of fence'], ['{edit.less} / {edit.more}', 'height']],
    PropEdit: [['Wheel', 'turn what is held'], ['{edit.before} / {edit.after}', 'which prop'], ['{edit.group-} / {edit.group+}', 'group of props'], ['{edit.less} / {edit.more}', 'size']],
  };
  const KEYS_ALWAYS = [
    ['W A S D', 'fly'], ['Q / E', 'down / up'], ['Shift', 'faster'], ['{slow}', 'slow flying on / off'], ['{time}', 'time'], ['{evidence}', 'evidence colours'],
    ['{settings}', 'settings'], ['{map}', 'map'], ['{plan}', 'plan editor'], ['{pause}', 'pause'], ['{builder}', 'close the builder'],
  ];

  class BuilderPanel {
    /** `root` is the empty #builder element, `hud` the #hud readout. */
    constructor(root, hud, game) {
      this.root = root;
      this.hud = hud;
      this.game = game;
      this.debug = false; // the readout is wanted
      this._keysFor = undefined;
      this._build();
    }

    get editing() { return !!this.game.edits.active; }

    /** The developer readout is on the screen. */
    get readout() { return this.debug && !this.editing; }

    _build() {
      const g = this.game, root = this.root;
      const head = ui.el('header');
      head.append(ui.el('h2', null, 'Builder'));
      head.append(ui.button('Close', () => g.edits.close(), 'ui-close'));
      root.append(head);
      const body = ui.el('div', 'ui-body');
      root.append(body);

      this.keysBox = ui.section('Keys');
      body.append(this.keysBox);

      const view = ui.section('Overlays');
      this.grades = ui.toggle((on) => { g.overlay.active = on; });
      view.append(ui.row('Evidence colours', this.grades.el, 'G'));
      this.life = ui.toggle((on) => { g.edits.setLife(on); });
      view.append(ui.row('People and street clutter', this.life.el, 'while the builder is open'));
      this.zones = ui.toggle((on) => { g.edits.setZones(on); });
      view.append(ui.row('View clear zones', this.zones.el));
      this.roads = ui.toggle((on) => { g.edits.setRoads(on); });
      view.append(ui.row('View all roads', this.roads.el));
      this.debugToggle = ui.toggle((on) => { this.debug = on; this.sync(); });
      view.append(ui.row('Readout', this.debugToggle.el, 'coordinates, chunks, people, while the builder is closed'));
      body.append(view);

      const tools = ui.section('Plan');
      const row = ui.el('div', 'ui-buttons');
      row.append(
        ui.button('Plan editor (Shift+M)', () => window.open('editor.html', 'rome-editor')),
      );
      tools.append(row);
      body.append(tools);
    }

    /** The keys of the edit mode `mode`, built again only when it changes. */
    _showKeys(mode) {
      if (mode.name === this._keysFor) return;
      this._keysFor = mode.name;
      const own = OWN_KEYS[mode.name] || KEYS_EDIT.concat(KEYS_MODE[mode.name] || []);
      this.keysBox.replaceChildren(ui.el('h3', null, 'Keys: ' + mode.title.toLowerCase()), ui.keys(own), ui.el('h3', null, 'Keys: always'), ui.keys(KEYS_ALWAYS));
    }

    /** Shows or hides the panel and brings its controls in line with the game. */
    sync() {
      const g = this.game, mode = g.edits.active;
      this.root.hidden = !mode;
      this.hud.hidden = !this.readout;
      if (!mode) return;
      this.grades.set(g.overlay.active);
      this.zones.set(g.edits.zones);
      this.roads.set(g.edits.roads);
      this.life.set(g.edits.life);
      this.debugToggle.set(this.debug);
      this._showKeys(mode);
    }

    /** The developer readout; `t` is the view's transform, `view` its entity and camera. */
    updateReadout(t, view) {
      if (this.hud.hidden) return;
      const g = this.game, plan = g.plan;
      const p = g.world.get(g.player, 'PlayerControlled');
      const heading = (((t.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const lines = [
        'x ' + t.x.toFixed(1) + ' m east   z ' + t.z.toFixed(1) + ' m south   ground ' + g.terrain.heightAt(t.x, t.z).toFixed(1) + ' m',
        'facing ' + heading.toFixed(0) + '° ' + compass[Math.round(heading / 45) % 8] + '   chunk ' + plan.chunkCol(t.x) + ', ' + plan.chunkRow(t.z) + (p.flying ? '   flying, eye ' + (t.y + view[1].eyeHeight).toFixed(1) + ' m' : ''),
        'chunks loaded ' + g.streaming.loaded.size + ' of ' + plan.chunks.size + '   ' + g.fps.toFixed(0) + ' fps' + (g.overlay.active ? '   evidence grades shown' : ''),
        'time ' + g.sky.timeString() + '   ' + g.sky.weatherTitle().toLowerCase() + '   ' + g.sky.phaseName() + (g.sky.clock ? '' : '   (clock stopped)'),
      ];
      const region = g.regionTrack.current;
      lines.push('region ' + (region.title || 'unmapped') + ', ' + region.density + ' density');
      if (g.crowd) lines.push('people ' + g.crowd.count + '   near ' + g.crowd.stats.near + '  mid ' + g.crowd.stats.mid + '  far ' + g.crowd.stats.far);
      const anchor = plan.config.anchor;
      if (Rome.frames.hasAnchor(anchor)) {
        const geo = Rome.frames.worldToGeo(anchor, t.x, t.z);
        lines.push('lat ' + geo[0].toFixed(6) + '   lon ' + geo[1].toFixed(6));
      }
      this.hud.textContent = lines.join('\n');
    }
  }

  Rome.BuilderPanel = BuilderPanel;
})(window.Rome);

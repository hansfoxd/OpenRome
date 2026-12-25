/**
 * Writing on the walls with a thumb: what a wall bears is the game's (src/world/graffiti.js), and so is the form (src/ui/graffiti.js). It opens
 * from the options (panels.js), for the wall under the dot; nothing over the view tells of it.
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone;

  phone.Walls = class {
    constructor({ camera, solids, me, life }) {
      this.camera = camera;
      this.graffiti = new Rome.Graffiti(solids, (x, z) => me.terrain.heightAt(x, z), new Rome.GraffitiBox());
      this.graffiti.onShow = (cells) => { // where the letters of each text stand, for the strip with the English (life.js)
        const texts = [];
        for (const [key, list] of cells) list.forEach((t, i) => { if (t.entry.en) { const id = 'writing:' + key + ':' + i; texts.push({ id, en: t.entry.en, field: Rome.writing.fieldOf(id) }); } });
        life.texts.set('mine', texts);
      };
      this.form = new Rome.GraffitiForm(this.graffiti);
      this._ahead = new THREE.Vector3();
    }

    /** Opens the form for the wall under the dot. False if none is near enough. */
    write() {
      const p = this.graffiti.wall(this.camera.position, this.camera.getWorldDirection(this._ahead));
      if (p) this.form.show(p, this.graffiti.at(p.x, p.y, p.z));
      return !!p;
    }

    /** Once a frame. */
    update(dt) { this.graffiti.update(dt, this.camera.position); }
  };
})(window.Rome);

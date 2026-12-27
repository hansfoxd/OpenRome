/**
 * TravelMarkSystem: the travel marker (ui/travelmark.js) in the world. A standard with a red cloth is planted there, in a ring
 * of light, under a shaft of light that is seen over the roofs. When the player comes near, the marker is reached and it fades. The
 * standard steps aside for the builder, the games and the tours, and does not depend on the icons (Y). One that a mode shows the way with (`led`) is only on the map and
 * the compass.
 */
(function (Rome) {
  'use strict';

  const REACH = 12, REACH_UP = 15; // m on the plan, and above the ground: low flying counts
  const LEAST = 2.5; // m; the reach of one that was set close by, which would else be gone at once
  const FADE = 0.9; // s
  const LOOK = 120; // m; from here on it is moved to where one can stand
  const TALL = 5, WIDE = 1.7; // m, the standard and its cloth
  const SHAFT = 130, THICK = 0.55, MIN_PX = 6; // m high, m from the middle, and never thinner than this on the screen
  const GAIN = 1.15; // brightness before the film curve, as in entrances.js

  const round = (n) => Array.from({ length: n }, (_, i) => [Math.sin((i * 2 * Math.PI) / n), -Math.cos((i * 2 * Math.PI) / n)]);
  const css = (n) => '#' + n.toString(16).padStart(6, '0');

  /** The cloth: red with a gold border and fringe, and a wreath. */
  function cloth() {
    const P = Rome.palette, cv = document.createElement('canvas'), g = cv.getContext('2d'), n = 256;
    cv.width = cv.height = n;
    g.fillStyle = css(P.travelCloth);
    g.fillRect(0, 0, n, n - 26);
    g.strokeStyle = g.fillStyle = css(P.travelGold);
    g.lineWidth = 9;
    g.strokeRect(15, 15, n - 30, n - 56);
    for (let x = 2; x < n; x += 10) g.fillRect(x, n - 30, 6, 30);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI / 2 - side * (0.2 + i * 0.3), r = 58;
        for (const lean of [-0.6, 0.6]) {
          g.save();
          g.translate(n / 2 + Math.cos(a) * r, 114 + Math.sin(a) * r);
          g.rotate(a - side * (Math.PI / 2 + lean));
          g.beginPath();
          g.ellipse(11, 0, 14, 5.5, 0, 0, 7);
          g.fill();
          g.restore();
        }
      }
    }
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  class TravelMarkSystem {
    constructor(mark, terrain, render, travel, edits, factories) {
      this.name = 'TravelMark';
      this.order = Rome.SystemOrder.TravelMark;
      Object.assign(this, { mark, terrain, render, travel, edits, factories });
      this.time = 0;
      this.group = null; // made when the first marker is set
      this._at = null; // the place that is drawn, and how it stands: { place, y, settled, reach, inside }
      this._trip = ''; // the key of the place that the travel menu is taking the player to
      this._gone = 1; // 0 while it stands, to 1 as it fades
    }

    update(dt, world) {
      this.time += dt;
      const place = this.mark.place && !this.mark.place.led ? this.mark.place : null, trip = this.travel.trip;
      if (!place && this._gone >= 1) return;
      const away = this.edits.active || !!Rome.screen.holder;
      if (place) {
        const found = world.first(['PlayerControlled', 'Transform']), t = found && found[2];
        if (!t) return;
        if (!this._at || this._at.place !== place) this._set(place, t);
        this._gone = 0;
        if (trip) this._trip = trip.place.key || '';
        else if (!away) {
          if (!this._at.settled) this._settle(t);
          if ((place.key && this._trip === place.key) || this._there(t)) this.mark.reach();
          this._trip = '';
        }
      } else this._gone += dt / FADE;
      this._draw(!away && !trip && this._gone < 1);
    }

    _far(t) { const p = this._at.place.at; return Math.hypot(t.x - p[0], t.z - p[1]); }

    _inside(t) {
      const b = this._at.place.box;
      if (!b) return false;
      const dx = t.x - b.pos[0], dz = t.z - b.pos[1], c = Math.cos(b.turn), s = Math.sin(b.turn);
      return Math.abs(dx * c + dz * s) < b.half[0] && Math.abs(dz * c - dx * s) < b.half[1];
    }

    _set(place, t) {
      const moved = this._at && this._at.moving;
      if (moved) { this._at.place = place; this._at.moving = false; return; }
      this._at = { place, y: this.terrain.heightAt(place.at[0], place.at[1]), settled: false, reach: REACH, inside: false, moving: false };
      this._at.reach = Math.max(LEAST, Math.min(REACH, this._far(t) * 0.5));
      this._at.inside = this._inside(t); // set for the building one is in: only its door counts
    }

    _there(t) {
      const a = this._at;
      return t.y - a.y < REACH_UP && (this._far(t) < a.reach || (!a.inside && this._inside(t)));
    }

    /** Once the houses round it are there: onto the ground one walks on, and out of a house to the nearest place where one can stand. */
    _settle(t) {
      const a = this._at, d = this._far(t);
      if (d > LOOK || !this.travel.built(d + 40)) return;
      a.settled = true;
      const land = this.travel.landing, [x, z] = a.place.at;
      for (let r = 0; r <= 40; r += r < 12 ? 2 : 4) {
        for (const w of r ? round(12) : [[0, 0]]) {
          const p = [x + w[0] * r, z + w[1] * r], y = land.stand(p);
          if (y === null) continue;
          a.y = y;
          if (r) { a.moving = true; this.mark.move(p[0], p[1]); this._set(this.mark.place, t); }
          return;
        }
      }
    }

    _make() {
      const P = Rome.palette, group = (this.group = new THREE.Group());
      const plain = (fields) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false, fog: false, side: THREE.DoubleSide }, fields));
      const add = (to, geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); to.add(m); return m; };
      this.solid = [[P.travelPole, {}], [P.travelGold, {}], [0xffffff, { map: cloth() }]].map(([colour, more]) => ({ colour: new THREE.Color(colour), material: plain(Object.assign({ transparent: true }, more)) }));
      const [pole, gold, red] = this.solid.map((s) => s.material);
      const standard = (this.standard = new THREE.Group());
      add(standard, new THREE.CylinderGeometry(0.045, 0.06, TALL, 8), pole, 0, TALL / 2, 0);
      const bar = add(standard, new THREE.CylinderGeometry(0.035, 0.035, WIDE + 0.3, 8), pole, 0, TALL - 0.45, 0.07);
      bar.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) add(standard, new THREE.SphereGeometry(0.075, 10, 8), gold, s * (WIDE / 2 + 0.17), TALL - 0.45, 0.07);
      add(standard, new THREE.SphereGeometry(0.11, 12, 8), gold, 0, TALL + 0.05, 0);
      add(standard, new THREE.ConeGeometry(0.1, 0.5, 4), gold, 0, TALL + 0.38, 0);
      const hung = new THREE.PlaneGeometry(WIDE, WIDE, 10, 6);
      hung.translate(0, -WIDE / 2, 0); // it swings from the bar
      this.cloth = add(standard, hung, red, 0, TALL - 0.47, 0.11);
      this._hung = hung.attributes.position.array.slice();
      group.add(standard);

      const light = (geometry, most, side = THREE.DoubleSide) => {
        const p = geometry.attributes.position, c = new Float32Array(p.count * 4);
        for (let i = 0; i < p.count; i++) { c.fill(1, i * 4, i * 4 + 3); c[i * 4 + 3] = most(p.getX(i), p.getY(i), p.getZ(i)); }
        geometry.setAttribute('color', new THREE.BufferAttribute(c, 4));
        const s = { colour: new THREE.Color(P.travelLight), material: plain({ vertexColors: true, transparent: true, depthWrite: false, side }) };
        this.solid.push(s);
        return add(group, geometry, s.material, 0, 0, 0);
      };
      const shaft = new THREE.CylinderGeometry(1, 1, 1, 14, 52, true);
      shaft.translate(0, 0.5, 0);
      this.shaft = light(shaft, (x, y) => 0.8 * Math.min(1, Math.max(0, y * SHAFT - TALL) / 12) * Math.pow(1 - y, 0.8), THREE.FrontSide); // it begins over the standard
      const ring = new THREE.RingGeometry(0.8, 1.6, 40, 2);
      ring.rotateX(-Math.PI / 2);
      this.ring = light(ring, (x, y, z) => (Math.hypot(x, z) > 1.5 ? 0 : 0.75));
      this.ring.position.y = 0.12;
      group.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; o.userData.castShadow = false; if (o.isMesh) o.renderOrder = o === this.shaft ? 9 : 8; }); // never what the crosshair is aimed at
      Object.assign(group.userData, { overlay: true, noFarShadow: true });
      this.factories.travelMark(group);
    }

    _draw(on) {
      if (!this.group) { if (!on) return; this._make(); }
      const g = this.group;
      g.visible = on;
      if (!on) return;
      const cam = this.render.camera, [x, z] = this._at.place.at, left = 1 - this._gone, dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz) || 1;
      const near = Math.min(1, (cam.far * 0.8) / d); // beyond what is drawn the shaft stands nearer and is as much smaller
      g.position.set(cam.position.x + dx * near, cam.position.y + (this._at.y - cam.position.y) * near, cam.position.z + dz * near);
      this.standard.visible = this.ring.visible = near === 1;
      this.standard.rotation.y = Math.atan2(-dx, -dz); // its cloth to the viewer
      this.standard.scale.y = 0.4 + 0.6 * left;
      const thick = Math.max(THICK, this.render.metresPerPixel(d * near) * MIN_PX * 0.5) * (0.25 + 0.75 * left);
      this.shaft.scale.set(thick, SHAFT * near, thick);
      const wave = this.time % 2 / 2;
      this.ring.scale.setScalar(1 + 0.35 * Math.sin(wave * Math.PI) + this._gone * 3);
      if (d < 200) this._sway();
      // The post chain brightens the scene by the hour: undo that, as entrances.js does.
      const post = this.render.post, k = post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1;
      for (const s of this.solid) { s.material.color.copy(s.colour).multiplyScalar(k); s.material.opacity = left; }
      g.updateMatrix();
      g.updateMatrixWorld(true);
    }

    _sway() {
      const p = this.cloth.geometry.attributes.position, a = p.array, o = this._hung;
      for (let i = 0; i < a.length; i += 3) { const down = -o[i + 1] / WIDE; a[i + 2] = down * (0.13 * Math.sin(this.time * 1.7 + o[i] * 2.4 + down * 2) + 0.05 * Math.sin(this.time * 3.1 - o[i] * 4)); }
      p.needsUpdate = true;
    }
  }

  Object.assign(Rome.systems, { TravelMarkSystem });
})(window.Rome);

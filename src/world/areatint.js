/**
 * The areas of the city (`neighbourhoods` records) as a coloured sheet over it, for the areas mode of the editor
 * (ecs/systems/areaedit.js): a colour for each kind of building, `Rome.palette.areas`. The outlines are painted on one
 * picture of the whole city, and that lies on a coarse sheet that follows the ground and is seen through everything, so
 * the roofs in an area have its colour too. Drawing it again after a change costs one upload of the picture.
 */
(function (Rome) {
  'use strict';

  const SIDE = 2048; // px of the picture, about 2 m of ground each
  const MESH = 24; // m between the points of the sheet
  const EDGE = 200; // m of the sheet beyond the outermost corners
  const OPACITY = 0.55, OTHERS = 0.72; // how strong the picked area is, and the share of that for the rest

  const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

  /** The colour of an area as CSS, by its `density`. */
  const colourOf = (density) => css(Rome.palette.areas[density] || Rome.palette.areas.auto);

  class AreaTint {
    constructor(terrain) {
      this.terrain = terrain;
      this.group = new THREE.Group();
      this.group.userData.overlay = this.group.userData.noFarShadow = true;
      this.box = null; // [x0, z0, x1, z1] that the sheet covers
      this.rev = -1; // of the ground it lies on
    }

    /** Paints `records`, later ones over earlier ones as the houses are laid out; `picked` stands out. */
    paint(records, picked) {
      const rings = records.filter((r) => Array.isArray(r.polygon) && r.polygon.length > 2);
      this._lay(rings);
      if (!this.box) return;
      const c = this.canvas, g = c.getContext('2d'), [x0, z0, x1, z1] = this.box, sx = SIDE / (x1 - x0), sz = SIDE / (z1 - z0);
      g.clearRect(0, 0, SIDE, SIDE);
      for (const r of rings) {
        g.beginPath();
        r.polygon.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - x0) * sx, (p[1] - z0) * sz));
        g.closePath();
        g.globalCompositeOperation = 'destination-out'; // no mixing where two overlap
        g.globalAlpha = 1;
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = r === picked ? 1 : OTHERS;
        g.fillStyle = colourOf(r.density);
        g.fill();
      }
      this.texture.needsUpdate = true;
    }

    /** The sheet, built again only when an area reaches beyond it or the ground has changed. */
    _lay(rings) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const r of rings) for (const [x, z] of r.polygon) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
      const b = this.box;
      if (x1 < x0 || (b && this.rev === this.terrain.rev && x0 >= b[0] && z0 >= b[1] && x1 <= b[2] && z1 <= b[3])) return;
      this.box = [x0 - EDGE, z0 - EDGE, x1 + EDGE, z1 + EDGE];
      this.rev = this.terrain.rev;
      const w = this.box[2] - this.box[0], h = this.box[3] - this.box[1], nx = Math.ceil(w / MESH), nz = Math.ceil(h / MESH), pos = [], uv = [], index = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = this.box[0] + (w * i) / nx, z = this.box[1] + (h * j) / nz;
        pos.push(x, this.terrain.heightAt(x, z) + 1, z);
        uv.push(i / nx, j / nz);
        if (i < nx && j < nz) { const a = j * (nx + 1) + i, d = a + nx + 1; index.push(a, d, a + 1, a + 1, d, d + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      if (this.mesh) {
        this.mesh.geometry.dispose();
        this.mesh.geometry = g;
        return;
      }
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.canvas.height = SIDE;
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.flipY = false;
      this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, opacity: OPACITY, depthTest: false, depthWrite: false, fog: false }));
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 990; // under the outlines and handles
      this.mesh.raycast = () => {};
      this.mesh.userData.castShadow = false;
      this.group.add(this.mesh);
    }
  }

  Rome.AreaTint = AreaTint;
  Rome.areaColour = colourOf;
})(window.Rome);

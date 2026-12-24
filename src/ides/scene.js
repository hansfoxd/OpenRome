/**
 * The hall on the Ides of March and everybody in it, as one group: the files data/scenes/ides-*.js (written by tools/ides/bake.py)
 * made into meshes, and where one can walk between them. The light is in the colours already, so nothing here is lit, and the
 * group has a layer of its own: while the camera sees that layer it draws nothing of the city.
 *
 * The frame of the scene: x to the painter's right (south), y away from them (east), z up, metres, from the floor under their eye.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.ides = Rome.ides || {});
  const LAYER = 9;
  const PARTS = 5;
  const AT = [-72.9, 173.5, 0.13]; // the scene's origin in the frame of the model of lm-0032: its floor lies just over the later one
  const BODY = 0.24; // m, half the width of whoever walks here
  const STEP = 0.27; // m that one steps up

  const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const shorts = (text) => new Uint16Array(bytes(text).buffer);

  /** Undoes what the post chain (render/post.js) does to a colour, so the scene comes out on the screen as it was painted, at any hour. */
  const UNGRADE = `
    vec3 ungrade(vec3 c) {
      vec3 g = c;
      for (int i = 0; i < 4; i++) g -= (g * (1.0 - uContrast) + uContrast * g * g * (3.0 - 2.0 * g) - c) / (1.0 - uContrast + 6.0 * uContrast * g * (1.0 - g));
      vec3 o = g;
      for (int i = 0; i < 4; i++) {
        float l = dot(o, vec3(0.2126, 0.7152, 0.0722));
        o = (l + (g - l) / uSaturation) / mix(uShadowTint, uLightTint, smoothstep(0.05, 0.75, l));
      }
      const mat3 m1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 m2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      vec3 y = clamp(inverse(m2) * o, 0.0, 0.97), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, k = -0.000090537 - 0.238081 * y;
      return max(inverse(m1) * ((-b + sqrt(b * b - 4.0 * a * k)) / (2.0 * a)), 0.0) * 0.6 / uExposure;
    }`;

  /** The folds of the crowd's clothes (npcMark in render/crowd.js). x: where in the pattern, in radians; y: how deep they are. */
  const FOLDS = `
    if (vFolds.y > 0.0) {
      float f = vFolds.x, deep = 0.5 + 0.35 * sin(f) + 0.15 * sin(f * 1.73 + 1.0);
      gl_FragColor.rgb *= 1.0 - 0.42 * vFolds.y * (1.0 - deep) * (1.0 - smoothstep(0.6, 2.4, fwidth(f)));
    }`;

  /** Paint as it is, without light or haze; what is seen from behind is darker. `folds`: with the folds of clothes drawn on it. */
  function paint(fields, post, folds) {
    const m = new THREE.MeshBasicMaterial(Object.assign({ fog: false, toneMapped: false, side: THREE.DoubleSide }, fields));
    m.onBeforeCompile = (s) => {
      let head = '', last = 'if (!gl_FrontFacing) gl_FragColor.rgb *= 0.55;';
      if (folds) {
        s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aFolds; varying vec2 vFolds;\nvoid main() {\nvFolds = aFolds;');
        head = 'varying vec2 vFolds;';
        last += FOLDS;
      }
      if (post) {
        const u = post.finalMat.uniforms;
        for (const k of ['uExposure', 'uContrast', 'uSaturation', 'uShadowTint', 'uLightTint']) s.uniforms[k] = u[k];
        head += 'uniform float uExposure, uContrast, uSaturation; uniform vec3 uShadowTint, uLightTint;' + UNGRADE;
        last += ' gl_FragColor.rgb = ungrade(clamp(gl_FragColor.rgb, 0.0, 1.0));';
      }
      s.fragmentShader = s.fragmentShader.replace('void main() {', head + '\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + last);
    };
    m.customProgramCacheKey = () => 'rome-ides' + (folds ? '-folds' : '');
    return m;
  }

  class Scene {
    constructor(game, rec) {
      const files = [];
      for (let i = 1; i <= PARTS; i++) files.push(Rome.data.get('ides/' + i));
      const { sheets, solids, eye } = files[0];
      this.game = game;
      this.eye = eye;
      this.solids = solids;
      this.group = new THREE.Group();
      this.post = game.render.post;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180, base = game.terrain.heightAt(rec.position[0], rec.position[1]);
      const at = Rome.interiors.frame(rec, base)(...AT);
      this.turn = h;
      this.group.position.set(...at);
      this.group.rotation.y = -h;

      const stone = paint({ vertexColors: true }, this.post), cloth = paint({ vertexColors: true }, this.post, true);
      for (const f of files) for (const p of f.parts) this._mesh(p, p.folds ? cloth : stone);
      const map = new THREE.Texture(), image = new Image();
      image.onload = () => { map.needsUpdate = true; };
      image.src = sheets.picture;
      Object.assign(map, { image, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
      this.ready = image.decode().catch(() => {});
      this._mesh(sheets, paint({ map }, this.post));
      this._dark();
      this.group.updateMatrixWorld(true);
      this.entity = game.factories.crowdField(this);
    }

    _mesh(p, material) {
      const q = shorts(p.positions), n = q.length / 3, pos = new Float32Array(q.length), g = new THREE.BufferGeometry();
      for (let i = 0; i < n; i++) {
        const [x, y, z] = [0, 1, 2].map((k) => p.lo[k] + (q[i * 3 + k] / 65535) * p.size[k]);
        pos.set([x, z, -y], i * 3);
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (p.colors) { // written as the screen has them; the shader wants light
        const c = bytes(p.colors), out = new Float32Array(c.length);
        for (let i = 0; i < c.length; i++) { const v = c[i] / 255; out[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
        g.setAttribute('color', new THREE.BufferAttribute(out, 3));
      } else g.setAttribute('uv', new THREE.BufferAttribute(shorts(p.uvs), 2, true));
      if (p.folds) { // from 1/256 radian, and from the share of 65535
        const q2 = shorts(p.folds), out = new Float32Array(q2.length);
        for (let i = 0; i < q2.length; i += 2) { out[i] = q2[i] / 256; out[i + 1] = q2[i + 1] / 65535; }
        g.setAttribute('aFolds', new THREE.BufferAttribute(out, 2));
      }
      g.setIndex(new THREE.BufferAttribute(shorts(p.indices), 1));
      const m = new THREE.Mesh(g, material);
      m.layers.set(LAYER);
      m.raycast = () => {}; // the city's crosshair does not aim at it
      m.userData.noFarShadow = true;
      this.group.add(m);
    }

    /** A dark box round it all, so that no light comes in where two pieces do not quite meet. */
    _dark() {
      const [x0, x1, y0, y1] = this.solids.room, m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 2, 16, y1 - y0 + 2), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false }));
      m.position.set((x0 + x1) / 2, 7.5, -(y0 + y1) / 2);
      m.layers.set(LAYER);
      m.raycast = () => {};
      this.group.add(m);
    }

    /** The camera sees the scene and nothing else, or the city again. */
    show(on) { this.game.render.camera.layers.set(on ? LAYER : 0); }

    /** A place of the scene in the world, as { x, y, z }. */
    world(x, y, z) { return new THREE.Vector3(x, z, -y).applyMatrix4(this.group.matrixWorld); }

    /** The highest floor at (x, y) that one can step on from height `z`. */
    floorAt(x, y, z) {
      let best = 0;
      for (const [x0, x1, y0, y1, top] of this.solids.floors) if (x > x0 && x < x1 && y > y0 && y < y1 && top > best && top <= z + STEP) best = top;
      return best;
    }

    /** Where one ends up who is at p = { x, y, z } and wants to go by (dx, dy): round people and things, and not up what is too high. */
    walk(p, dx, dy) {
      let x = p.x + dx, y = p.y + dy;
      const S = this.solids, [rx0, rx1, ry0, ry1] = S.room;
      for (let turn = 0; turn < 3; turn++) {
        for (const [cx, cy, r] of S.rounds) {
          const ex = x - cx, ey = y - cy, d = Math.hypot(ex, ey) || 1e-6, need = r + BODY;
          if (d < need) { x = cx + (ex / d) * need; y = cy + (ey / d) * need; }
        }
        for (const [x0, x1, y0, y1, z0, z1] of S.boxes) {
          if (p.z + 1.7 < z0 || p.z + STEP > z1) continue;
          const l = x - (x0 - BODY), r = x1 + BODY - x, f = y - (y0 - BODY), b = y1 + BODY - y, least = Math.min(l, r, f, b);
          if (least <= 0) continue;
          if (least === l) x -= l; else if (least === r) x += r; else if (least === f) y -= f; else y += b;
        }
      }
      x = Math.max(rx0 + BODY, Math.min(rx1 - BODY, x));
      y = Math.max(ry0 + BODY, Math.min(ry1 - BODY, y));
      const step = (qx, qy) => S.floors.every(([x0, x1, y0, y1, top]) => !(qx > x0 && qx < x1 && qy > y0 && qy < y1) || top <= this.floorAt(qx, qy, p.z) || top <= p.z + STEP);
      if (!step(x, y)) { if (step(x, p.y)) y = p.y; else if (step(p.x, y)) x = p.x; else return; }
      p.x = x; p.y = y; p.z = this.floorAt(x, y, p.z);
    }

    dispose() {
      this.show(false);
      this.game.world.destroy(this.entity);
      const seen = new Set();
      for (const m of this.group.children) { m.geometry.dispose(); seen.add(m.material); }
      for (const m of seen) { if (m.map) m.map.dispose(); m.dispose(); }
    }
  }

  C.Scene = Scene;
})(window.Rome);

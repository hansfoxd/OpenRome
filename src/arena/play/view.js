/**
 * Draws a fight (world.js) from the player's eyes: the others with their stances and blows, the player's own hands, what flies and
 * lies about, dust and blood, and the camera. It hangs in the group of the arena's Stage and reads the world without changing it.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), R = K.rules, M = K.models;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
  const near = (now, want, k, dt) => now + (want - now) * (1 - Math.exp(-k * dt)), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const BITS = 320, OWN = 0.25; // the player's hands are drawn small and close, so that they never go into anyone

  /**
   * The weapon arm: [upper arm, forearm, where the weapon points (0 up, a quarter turn forward), turn of the chest], ready, drawn
   * back and as the blow lands. HAND is the same for the player's own hand: [x, y, z before the eye, where it points, turn, roll].
   */
  const POSE = {
    thrust: [[0.4, -1.75, 1.2, -0.3], [0.95, -2.0, 1.5, -0.6], [-1.3, -0.15, 1.62, 0.3]],
    cut: [[0.15, -1.75, 0.7, -0.25], [-2.2, -1.35, -0.7, -0.55], [-1.0, -0.4, 2.0, 0.4]],
    shaft: [[0.5, -1.7, 1.36, -0.4], [0.95, -1.9, 1.4, -0.65], [-1.05, -0.35, 1.5, 0.2]],
    javelin: [[-0.4, -1.9, 1.35, -0.3], [-1.9, -1.5, 1.4, -0.7], [-1.7, -0.3, 1.8, 0.4]],
  };
  const HAND = {
    thrust: [[0.3, -0.27, -0.66, 0.92, 0.3, 0.1], [0.33, -0.27, -0.5, 1.2, 0.22, 0.1], [0.1, -0.17, -1.02, 1.42, 0.1, 0.05]],
    cut: [[0.31, -0.29, -0.68, 0.62, 0.35, 0.05], [0.36, -0.02, -0.6, -0.25, 0.3, -0.35], [-0.02, -0.24, -0.86, 1.25, 0.55, 0.75]],
    shaft: [[0.31, -0.29, -0.6, 1.4, 0.16, 0], [0.33, -0.27, -0.36, 1.42, 0.16, 0], [0.13, -0.21, -1.1, 1.5, 0.05, 0]],
  };
  /** A cut that comes back from the other side, for whoever strikes again at once (`turns` in World.quick). */
  const BACK = [HAND.cut[0], [-0.24, -0.06, -0.62, 0.1, 0.9, 0.95], [0.3, -0.2, -0.88, 1.25, -0.35, -0.75]];
  /** How far a blow has come: from 0 ready, 1 drawn back, to 2 landed, and home again to 0. */
  function swing(A) {
    if (!A) return 0;
    if (A.t < A.wind) { const p = A.t / A.wind, k = 0.62; return p < k ? ease(p / k) : 1 + ((p - k) / (1 - k)) ** 1.6; }
    const q = (A.t - A.wind - 0.07) / Math.max(0.1, A.rest - 0.07); return q <= 0 ? 2 : -2 * (1 - ease(clamp(q, 0, 1))); // the way home, told apart by its sign
  }
  /** How far a man is thrown out by a blow `t` seconds ago: at once, and slowly back. */
  const reel = (t) => (t < 0.05 ? t / 0.05 : 1 - ease(clamp((t - 0.05) / 0.4, 0, 1)));
  const along = (P, s) => (s < 0 ? mix(P[0], P[2], -s / 2) : s <= 1 ? mix(P[0], P[1], s) : mix(P[1], P[2], s - 1));

  /** The soft shade right under someone's feet, which the sun's shadow map is too coarse to show. */
  function shade(w, d) {
    if (!shade.mat) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(40,26,12,.62)'); g.addColorStop(0.5, 'rgba(40,26,12,.34)'); g.addColorStop(1, 'rgba(40,26,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); shade.mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), shade.mat); m.raycast = () => {}; m.renderOrder = 1; m.userData.noFarShadow = true; return m;
  }

  class View {
    constructor(stage) {
      this.stage = stage; this.frame = stage.frame; this.cam = stage.game.render.camera;
      this.group = new THREE.Group(); this.group.userData.noFarShadow = true; stage.group.add(this.group);
      this.men = new Map(); this.shots = new Map(); this.p = { x: 0, y: 0, z: 0 }; this.u = M.uniforms(0.2); this.mat = M.material(this.u);
      this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), BITS); this.bits.frustumCulled = false; this.bits.raycast = () => {}; this.bits.castShadow = false; this.bits.userData.noFarShadow = true; this.group.add(this.bits);
      this.bit = []; for (let i = 0; i < BITS; i++) { this.bit.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0.05, t: 1, g: 9 }); this.bits.setColorAt(i, new THREE.Color(1, 1, 1)); } this.bitAt = 0;
      this.own = null; this.fov = 70; this.kick = 0; this.jar = 0; this.bite = 0; // of the player's own blow: thrown back by a shield, or gone home
      this.bob = 0; this.qa = new THREE.Quaternion(); this.ax = new THREE.Vector3(1, 0, 0); this.eye = R.eye; this.m4 = new THREE.Matrix4(); this.dayK = 1; this.calm = false;
    }
    dispose() { this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.stage.group.remove(this.group); this.men.clear(); }
    clear() { for (const m of [this.men, this.shots]) { for (const v of m.values()) this._drop(v); m.clear(); } if (this.own) { this._drop(this.own); this.own = null; } for (const b of this.bit) b.life = 0; }
    _drop(v) { const r = v.root || v; r.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.group.remove(r); if (v.under) { v.under.geometry.dispose(); this.group.remove(v.under); } if (v.mat && v.mat !== this.mat) v.mat.dispose(); }

    // ---- dust and blood ------------------------------------------------------------------------------------------------
    /** Throws `n` bits at a floor point; o = { colour, speed, up, size, time, spread, g }. */
    puff(x, y, z, n, o) {
      const c = new THREE.Color(o.colour), w = this.frame.toWorld(x, y, z, {});
      for (let i = 0; i < n; i++) {
        const k = this.bitAt = (this.bitAt + 1) % BITS, b = this.bit[k], q = Math.random() * 6.283, s = o.speed * (0.3 + 0.7 * Math.random()), sp = o.spread || 0.1;
        b.p.set(w.x + (Math.random() - 0.5) * sp, w.y + (Math.random() - 0.5) * sp, w.z + (Math.random() - 0.5) * sp); b.v.set(Math.cos(q) * s, (o.up || 1) * (0.4 + 0.6 * Math.random()), Math.sin(q) * s);
        b.s = o.size * (0.5 + 0.8 * Math.random()); b.life = b.t = o.time * (0.6 + 0.6 * Math.random()); b.g = o.g == null ? 9 : o.g; this.bits.setColorAt(k, c.clone().multiplyScalar(0.8 + 0.3 * Math.random()));
      }
      this.bits.instanceColor.needsUpdate = true;
    }
    _bits(dt) {
      const m = this.m4;
      this.bit.forEach((b, i) => {
        if (b.life > 0) { b.life -= dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < this.frame.Y + 0.01) { b.p.y = this.frame.Y + 0.01; b.v.set(0, 0, 0); } }
        const s = b.life > 0 ? b.s * Math.min(1, (2.5 * b.life) / b.t) : 0; m.makeScale(s, s, s); m.setPosition(b.p); this.bits.setMatrixAt(i, m);
      });
      this.bits.instanceMatrix.needsUpdate = true;
    }

    // ---- the others ------------------------------------------------------------------------------------------------------
    _weapon(v, kind) { if (v.kind === kind) return; if (v.held) { v.hand.remove(v.held); v.held.geometry.dispose(); v.held = null; } v.kind = kind; if (kind) { v.held = M.weaponMesh(kind, v.mat, true); v.hand.add(v.held); } }
    _actor(a, dt, k) {
      let v = this.men.get(a);
      if (!v) { v = a.kind === 'beast' ? M.beast(a.type) : M.man(a.type, a.colour || Rome.palette.woolUndyed, a); v.root.rotation.order = 'YXZ'; if (a.size) v.root.scale.setScalar(a.size); v.under = a.kind === 'beast' ? shade(v.S.w * 3, a.r * 4.4) : shade(1, 1); this.group.add(v.root, v.under); this.men.set(a, v); v.lean = 0; v.pose = [0.4, -1.7, 1.2, -0.3]; v.down = 0; }
      const r = v.root, psi = a.ppsi + C.angDiff(a.psi, a.ppsi) * k; r.visible = !a.away; v.under.visible = !a.away && !a.sunk; if (a.away) return;
      this.frame.toWorld(lerp(a.px, a.x, k), lerp(a.py, a.y, k), lerp(a.pz, a.z, k), this.p); r.position.set(this.p.x, this.p.y - (a.sunk || 0), this.p.z); r.rotation.y = this.frame.yaw(psi); v.under.position.set(this.p.x, this.frame.Y + 0.015, this.p.z); v.under.rotation.y = r.rotation.y; v.u.fill.value = (a.kind === 'beast' ? 0.16 : 0.2) * this.dayK;
      if (!this.calm) while (v.marks < Math.min(9, a.marks.length)) { (a.kind === 'beast' ? M.beastWound : M.wound)(v, a.marks[v.marks]); v.marks++; }
      const cp = Math.cos(a.psi), sp = Math.sin(a.psi), ahead = a.vx * cp + a.vy * sp, beside = a.vx * sp - a.vy * cp, fast = Math.hypot(ahead, beside);
      if (a.kind === 'beast') this._beast(a, v, dt, fast); else this._man(a, v, dt, ahead, beside, fast);
    }
    _man(a, v, dt, ahead, beside, fast) {
      v.stride += dt * (Math.abs(ahead) > 0.3 ? ahead * 2.5 : Math.abs(beside) * 2.8); const s = Math.sin(v.stride), c = Math.cos(v.stride), go = clamp(fast / 2.6, 0, 1), run = clamp((fast - 3.2) / 1.5, 0, 1), amp = (0.3 + 0.35 * run) * go;
      const man = a.kind === 'man', fallen = !a.alive, still = man && !fallen ? 1 - 0.7 * run : 0; v.down = near(v.down, fallen ? 1 : 0, 5, dt); const d = v.down;
      // the legs: the left foot before the right, the knees a little bent, and steps on top of that
      const L = [-0.42 * still + s * amp, 0.5 * still + 0.05 + Math.max(0, -c) * amp * 1.5], Q = [0.2 * still - s * amp, 0.4 * still + 0.05 + Math.max(0, c) * amp * 1.5];
      const kneel = a.kneels !== false; v.legL.rotation.x = lerp(L[0], kneel ? -1.5 : -0.2, d); v.shinL.rotation.x = lerp(L[1], kneel ? 1.5 : 0.4, d); v.legR.rotation.x = lerp(Q[0], kneel ? 0.05 : 0.1, d); v.shinR.rotation.x = lerp(Q[1], kneel ? 1.55 : 0.3, d);
      const side = clamp(beside * 0.05, -0.16, 0.16); v.legL.rotation.z = -side * Math.abs(s) + 0.07 * still; v.legR.rotation.z = -side * Math.abs(c) - 0.07 * still;
      v.hips.position.y = lerp(0.92 - 0.055 * still + Math.abs(c) * amp * 0.05 - 0.02 * run, kneel ? 0.5 : 0.92, d); v.root.rotation.x = kneel ? 0 : -1.45 * d; if (!kneel) v.root.position.y += 0.13 * d;
      v.skirt.scale.z = 1 + 0.75 * Math.min(0.9, Math.abs(v.legL.rotation.x - v.legR.rotation.x)); // a skirt opens with the stride
      // breath can be seen, and a man at the end of it bends over
      const deep = clamp(1 - a.breath / 60, 0, 1), air = Math.sin(a.age * (2.2 + 3.5 * deep)) * (0.008 + 0.035 * deep), flinch = fallen ? 0 : reel(a.hurtT) * clamp(a.hurtDmg / 18, 0.4, 1.2);
      const hf = flinch ? C.angDiff(a.hurtFrom, a.psi) : 0, back = Math.cos(hf) * flinch, aside = Math.sin(hf) * flinch, at = flinch ? a.lastPart : ''; // away from where the blow came, and the struck part most
      if (at === 'legs') { v.hips.position.y -= 0.12 * flinch; v.shinL.rotation.x += 0.5 * flinch; v.shinR.rotation.x += 0.4 * flinch; }
      v.lean = near(v.lean, fallen ? 0.42 : man ? 0.1 + 0.16 * run + 0.16 * deep * (a.winded ? 1.5 : 0.6) + (a.act && a.act.done ? 0.14 : 0) : 0.02, 9, dt);
      const bx = v.lean + air - back * (at === 'legs' ? -0.35 : 0.42); v.body.rotation.x = bx;
      const W = man ? a.show || a.weapon : null; if (man) this._weapon(v, W);
      const way = !man ? null : W === 'javelin' ? 'javelin' : a.arm ? a.arm.way : null, sw = a.act && a.act.kind !== 'shove' && a.act.kind !== 'net' ? swing(a.act) : 0;
      let P = way ? along(POSE[way], sw) : [-0.25 - (a.staff || 0) * 1.1, -0.9 + (a.staff || 0) * 0.7, 1.0 + (a.staff || 0) * 0.55, 0]; if (a.act && a.act.kind === 'lunge' && sw) P = P.slice(), P[0] -= 0.15;
      if (!man) P[0] += s * amp * 0.4; else if (!sw) { P = P.slice(); P[0] += s * amp * 0.35 + 0.25 * deep; P[2] += 0.35 * deep; }
      if (a.blocking && a.shield === 'none') P = [-0.75, -1.0, 0.75, -0.2]; if (fallen && man) P = [0.1, -0.5, 2.6, 0];
      v.pose = v.pose.map((q, i) => near(q, P[i], sw ? 45 : 14, dt)); const [U, F, A, T] = v.pose;
      v.body.rotation.y = T + flinch * (at === 'arm' ? -0.6 : 0.25); v.body.rotation.z = aside * 0.3; v.armR.rotation.set(U + (at === 'arm' ? 0.9 : 0.35) * flinch, 0, -0.1 - 0.3 * flinch); v.foreR.rotation.x = F; if (v.held) { this.qa.copy(v.body.quaternion).multiply(v.armR.quaternion).multiply(v.foreR.quaternion).invert(); v.held.quaternion.setFromAxisAngle(this.ax, A).premultiply(this.qa); } // whatever the arm does, the weapon points straight at the other
      v.head.rotation.set(clamp(-a.pitch, -0.4, 0.4) - bx * 0.8 + (fallen ? 0.45 : 0) - back * (at === 'head' ? 0.75 : -0.25), -T + (at === 'head' ? 0.5 * flinch : 0), 0);
      // the shield: before the left side, before the body when raised, thrust out in a shove
      const up = a.blocking ? 1 : 0; v.up = near(v.up || 0, up, 22, dt); const u = v.up, sh = a.act && a.act.kind === 'shove' ? Math.max(0, Math.abs(swing(a.act)) - 1) : 0, low = near(v.low || 0, a.downT > 0 || a.stunT > 0.2 ? 1 : 0, 14, dt); v.low = low;
      const S = R.shields[a.shield], G = a.hang, tired = deep * 0.07;
      if (v.shieldAt && G) {
        const h = (q) => (q[2] + q[3]) / 2 - v.hips.position.y; v.shieldAt.position.set(lerp(G[0], S.up[0], u) + low * 0.2, lerp(h(G) - tired, h(S.up), u) - low * 0.24, lerp(0.55, 0.62, u) + 0.28 * sh); v.shieldAt.rotation.set(low * 0.5 + (1 - u) * 0.06, lerp(0.35, 0.05, u) + low * 0.6, low * 0.25 * (1 - d));
        if (d > 0.01) { v.shieldAt.position.lerp(new THREE.Vector3(0.45, -0.05, 0.2), d); v.shieldAt.rotation.y = lerp(v.shieldAt.rotation.y, 1.2, d); }
      }
      let LU = lerp(-0.5, -0.75, u) - sh * 0.6, LF = lerp(-1.1, -0.95, u) + sh * 0.6, LZ = 0.12;
      if (a.shield === 'none') { LU = -0.35 - s * amp * 0.4; LF = -0.9; LZ = 0.3; if (W !== 'javelin' && man) { LU = -0.55; LF = -1.0; } if (a.act && a.act.kind === 'net') { const q = Math.abs(swing(a.act)); LU = q <= 1 ? lerp(-0.5, 0.7, q) : lerp(0.7, -1.7, q - 1); LF = -0.4; } } else if (!man) { LU = -s * amp * 0.5; LF = -0.3; LZ = 0.08; }
      if (fallen && man && kneel) { const q = ease(clamp((a.deadT - 0.5) / 0.6, 0, 1)); LU = lerp(-0.3, -2.75, q); LF = -0.25; LZ = 0.15; } // a finger raised: he asks for his life
      v.arm2 = (v.arm2 || [LU, LF, LZ]).map((q, i) => near(q, [LU, LF, LZ][i], 18, dt)); v.armL.rotation.set(v.arm2[0], 0, v.arm2[2]); v.foreL.rotation.x = v.arm2[1];
      if (v.net) v.net.visible = a.net === 'hand';
    }
    _beast(a, v, dt, fast) {
      const S = v.S, hurt = 1 - a.hp / a.max, gal = clamp((fast - 4.5) / 3, 0, 1); v.stride += dt * (fast * 2.4) / (0.35 + S.leg); const amp = clamp(fast * 0.16, 0, 0.42) + 0.3 * gal, q = v.stride; v.down = near(v.down, a.alive ? 0 : 1, 6, dt);
      const charge = a.beast.way === 'charge', bear = a.type === 'bear', cat = a.beast.way === 'pounce'; v.tell = near(v.tell || 0, a.telling ? 1 : 0, 9, dt); const T = v.tell;
      v.legs.forEach((l, i) => {
        const ph = gal > 0.5 ? (l.front ? 0 : 2.4) + (i % 2) * 0.5 : l.s > 0 ? 0 : Math.PI, w = q + ph; let h = Math.sin(w) * amp, k = Math.max(0, Math.cos(w)) * amp * 1.3; const bend = l.front ? -1 : 1;
        if (!a.ground) { h = l.front ? -1.0 : 0.9; k = 0.2; } if (cat && T > 0.05) { h += (l.front ? -0.35 : -0.5) * T; k += 0.8 * T; } if (charge && T > 0.3 && i === 0) h += Math.sin(a.age * 9) * 0.4 * T - 0.2; if (bear && l.front) h -= 1.1 * T;
        if (hurt > 0.45 && i === 1) k *= 0.3; // it limps
        l.hip.rotation.x = h * (1 - v.down) + 0.3 * v.down * (l.front ? -1 : 1); l.knee.rotation.x = (l.front ? k : 0.12 + k * 0.8) * (bend > 0 ? 1 : 1) * (1 - v.down);
      });
      v.body.rotation.x = (bear ? -0.6 : 0.06) * T + Math.sin(q * 2) * 0.03 * gal; v.body.position.y = (bear ? 0.3 : cat ? -0.13 : 0) * T + Math.abs(Math.sin(q)) * (0.02 + 0.06 * gal) * clamp(fast, 0, 1) - 0.05 * hurt; for (const l of v.legs) l.hip.position.y = S.leg + 0.02 + (cat ? -0.13 * T : 0);
      v.head.rotation.x = (charge ? 0.45 : cat ? 0.1 : -0.1) * T + (charge && a.speed > 6 ? 0.4 : 0) + 0.25 * hurt + Math.sin(a.age * 1.7) * 0.04; if (v.tail) { v.tail.rotation.x = 0.35 + 0.5 * gal; v.tail.rotation.z = Math.sin(a.age * 2.3) * 0.25; }
      v.root.rotation.z = 1.45 * v.down; v.root.position.y += v.down * S.w * 0.55;
    }

    // ---- things thrown ---------------------------------------------------------------------------------------------------
    _things(world) {
      const f = this.frame; for (const [k, v] of this.shots) if (!world.shots.includes(k)) { this._drop(v); this.shots.delete(k); }
      for (const s of world.shots) {
        let m = this.shots.get(s);
        if (!m) { const kind = s.kind === 'arrow' ? 'javelin' : s.kind; m = new THREE.Group(); if (kind === 'net') { m.userData.flat = M.netMesh(this.mat); m.userData.over = M.netOver(this.mat); m.add(m.userData.flat, m.userData.over); } else m.add(M.weaponMesh(kind, this.mat, true)); if (s.kind === 'arrow') m.scale.set(0.6, 0.55, 0.6); m.rotation.order = 'YXZ'; this.group.add(m); this.shots.set(s, m); }
        const w = f.toWorld(s.x, s.y, s.kind === 'net' ? (s.on ? s.on.z + s.on.h * 0.72 : s.down ? 0.01 : s.z) : s.z, this.p), yaw = f.yaw(Math.atan2(s.vy, s.vx)); m.position.set(w.x, w.y, w.z);
        if (s.kind === 'net') { const { flat, over } = m.userData; flat.visible = !s.on; over.visible = !!s.on; m.rotation.set(s.on || s.down ? 0 : 0.5, s.on || s.down ? 0.4 : s.t * 5, 0); const q = s.down ? 0.85 : Math.min(1, 0.25 + s.t * 2.6); m.scale.set(s.on ? 1 : q, 1, s.on ? 1 : q); if (s.on && s.on.beast) m.scale.set(1.6, 0.8, 1.6); }
        else if (s.down) { m.rotation.set(2.2, yaw, 0); m.position.y += 0.28; } else m.rotation.set(Math.PI / 2 - Math.atan2(s.vz, Math.hypot(s.vx, s.vy)), yaw, 0);
      }
    }

    // ---- the player's own hands ------------------------------------------------------------------------------------------
    /** `show` names what is held if it is not the actor's weapon (the hunter's javelin and bow). */
    _own(a, dt, show, draw) {
      const kind = show || a.weapon, T = C.rules.types[a.type];
      if (!this.own || this.own.a !== a) {
        if (this.own) this._drop(this.own);
        const u = M.uniforms(0.24), mat = M.material(u), root = new THREE.Group(), right = new THREE.Group(), left = new THREE.Group(), skin = Rome.palette.skinMid, cloth = a.type === 'venator' || !!T.wears; root.add(right, left); root.scale.setScalar(OWN); this.group.add(root);
        const fore = (at, sleeve, dir) => { const m = M.mesh((g) => M.ownArm(g, skin, sleeve), mat, false), d = new THREE.Vector3(...dir).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); m.position.copy(d).multiplyScalar(-0.285); const g = new THREE.Group(); g.add(m); at.add(g); return g; };
        const o = (this.own = { a, root, right, left, u, mat, kind: null, held: null, up: 0, drop: 0, low: 0, tired: 0, pose: null }); o.arm = fore(this.group, !cloth && a.type !== 'retiarius', [-0.22, 0.3, -0.93]); this.group.remove(o.arm); root.add(o.arm);
        if (T.shield !== 'none') { o.shield = M.shieldMesh(a.type, a.board || a.colour, mat, false); o.shield.rotation.y = Math.PI; o.shield.position.z = -0.07; left.add(o.shield); fore(left, false, T.shield === 'large' ? [0.86, 0.25, -0.45] : [0.55, 0.45, -0.7]); } else if (T.net) { o.net = M.mesh(M.foldedNet, mat, false); o.net.position.y = 0.02; left.add(o.net); fore(left, true, [0.3, 0.45, -0.84]); }
      }
      const o = this.own, cam = this.cam;
      if (o.kind !== kind) { if (o.held) { o.right.remove(o.held); o.held.geometry.dispose(); } o.kind = kind; o.held = M.weaponMesh(kind, o.mat, false); o.right.add(o.held); o.drop = 0.7; o.pose = null; }
      o.root.visible = a.alive; if (!a.alive) return;
      o.u.fill.value = 0.24 * this.dayK; o.drop = near(o.drop, 0, 7, dt); o.root.position.copy(cam.position); o.root.quaternion.copy(cam.quaternion); o.tired = near(o.tired, clamp(1 - a.breath / 45, 0, 1), 4, dt);
      const go = clamp(a.speed2 / 4, 0, 1), bx = Math.cos(this.bob) * 0.014 * go, by = Math.abs(Math.sin(this.bob)) * 0.02 * go + Math.sin(a.age * (1.8 + 3 * o.tired)) * (0.004 + 0.012 * o.tired) + 0.07 * o.tired, runs = a.running ? 1 : 0;
      const A = a.act, sw = A && A.kind !== 'shove' && A.kind !== 'net' ? swing(A) : 0; let P;
      if (kind === 'bow') P = [lerp(-0.12, -0.05, draw), -0.17, -0.8, 0, 0, 0.3]; else if (kind === 'javelin') { const t = a.throwT; P = t < 0.4 ? [lerp(0.3, 0.12, Math.min(1, t / 0.12)), -0.1, -0.95, 1.7, 0.1, 0] : [0.33, -0.05, -0.8, 1.45, 0.12, 0]; } else { P = along(HAND[a.arm.way], sw).slice(); if (A && A.back && sw) P = along(BACK, sw).slice(); }
      if (!sw && kind !== 'bow') { P[0] += 0.05 * runs; P[1] -= 0.06 * runs; } if (a.blocking && a.shield === 'none') P = [0.2, -0.24, -0.75, 0.4, 0, 0.85]; if (A && A.kind === 'hook' && sw) P[4] += 0.25;
      P[2] += 0.2 * this.jar - 0.07 * this.bite; P[1] += 0.05 * this.jar; P[3] -= 0.45 * this.jar; P[5] += 0.25 * this.bite;
      o.pose = o.pose ? o.pose.map((v, i) => near(v, P[i], sw ? 60 : 13, dt)) : P; const [x, y, z, aim, ty, roll] = o.pose;
      o.right.rotation.order = 'YXZ'; o.right.position.set(x + bx, y - by - o.drop, z); o.right.rotation.set(-aim, ty, roll); if (kind === 'bow') o.right.rotation.set(0, Math.PI, 0.25); if (kind === 'javelin') o.held.visible = a.ammo.jav > 0 && a.throwT > 0.45; else o.held.visible = true;
      o.arm.position.copy(o.right.position); o.arm.rotation.set(kind === 'javelin' ? 1.0 : 0.12 * Math.min(1, Math.abs(sw)), 0, 0); o.arm.scale.x = kind === 'bow' ? -1 : 1; // the bow is held in the left hand
      if (kind === 'bow') { if (!o.nock) { o.nock = M.weaponMesh('javelin', o.mat, false); o.nock.scale.set(0.5, 0.5, 0.5); o.nock.rotation.x = -Math.PI / 2; o.root.add(o.nock); } o.nock.position.set(x + bx + 0.015, y - by + 0.05 - o.drop, z + 0.1 + 0.28 * draw); } if (o.nock) o.nock.visible = kind === 'bow' && draw > 0 && a.ammo.arrow > 0;
      const up = a.blocking || (A && A.kind === 'shove') ? 1 : 0; o.up = near(o.up, up, 20, dt); o.low = near(o.low, a.downT > 0 ? 1 : 0, 12, dt); const q = o.up, big = T.shield === 'large', out = A && A.kind === 'shove' ? Math.max(0, Math.abs(swing(A)) - 1) : 0;
      if (o.shield) { const lo = big ? [-0.5, -0.66, -0.62] : [-0.42, -0.43, -0.66], hi = big ? [-0.2, -0.5, -0.66] : [-0.13, -0.27, -0.68]; o.left.position.set(lerp(lo[0], hi[0], q) - bx, lerp(lo[1], hi[1], q) - by * 0.6 - 0.3 * o.low, lerp(lo[2], hi[2], q) - 0.4 * out); o.left.rotation.set(0.05 - 0.4 * o.low, lerp(0.4, 0.06, q), lerp(0.05, 0, q)); o.left.visible = kind !== 'bow'; }
      else if (o.net) { const n = A && A.kind === 'net' ? Math.abs(swing(A)) : 0; o.left.position.set(-0.34 + 0.2 * Math.max(0, n - 1), -0.32 - by + 0.25 * Math.max(0, n - 1), -0.62 + 0.25 * Math.min(1, n) - 0.6 * Math.max(0, n - 1)); o.net.visible = a.net === 'hand'; }
    }

    // ---- one picture -----------------------------------------------------------------------------------------------------
    /** Everybody in `list`, which is all there is to see when nobody plays. `k`: how far it is to the next step. */
    others(world, list, dt, k) {
      this.dayK = Rome.sky && Rome.sky.daylight != null ? 0.25 + 0.75 * Rome.sky.daylight : 1; this.u.fill.value = 0.2 * this.dayK;
      for (const a of list) this._actor(a, dt, k);
      for (const [a, v] of this.men) if (!world.actors.includes(a)) { this._drop(v); this.men.delete(a); } else if (!list.includes(a)) v.root.visible = v.under.visible = false;
      this._things(world); this._bits(dt);
    }
    /** o = { look: { yaw, pitch }, alpha, show, draw }. `list`: whom to draw, if not everybody. */
    draw(world, me, dt, o, list) {
      const k = o.alpha, cam = this.cam;
      this.others(world, list || world.actors.filter((a) => a !== me), dt, k);
      const x = lerp(me.px, me.x, k), y = lerp(me.py, me.y, k), z = lerp(me.pz, me.z, k), go = clamp(me.speed2 / 4.5, 0, 1);
      this.bob += dt * me.speed2 * 2.1; this.eye = near(this.eye, me.alive ? R.eye - (me.blocking ? 0.05 : 0) - (me.stepT > 0 ? 0.08 : 0) : me.kneels === false ? 0.3 : 0.98, me.alive ? 9 : 4, dt);
      this.frame.toWorld(x, y, z + this.eye + Math.abs(Math.sin(this.bob)) * 0.035 * go, this.p); cam.position.set(this.p.x, this.p.y, this.p.z);
      const hurt = me.hurtT < 0.35 ? Math.sin((me.hurtT / 0.35) * Math.PI) : 0, side = me.hurtFrom != null ? Math.sin(C.angDiff(me.hurtFrom, o.look.yaw)) : 0; this.kick = near(this.kick, 0, 11, dt); this.jar = near(this.jar, 0, 9, dt); this.bite = near(this.bite, 0, 10, dt);
      const p = clamp(o.look.pitch + this.kick, -1.5, 1.5), d = this.frame.dir(o.look.yaw, {}), cp = Math.cos(p); cam.up.set(0, 1, 0); cam.lookAt(this.p.x + d.x * cp, this.p.y + Math.sin(p), this.p.z + d.z * cp); cam.rotateZ(hurt * 0.045 * (side >= 0 ? 1 : -1) + Math.cos(this.bob) * 0.003 * go + this.bite * 0.022 - this.jar * 0.012);
      this.fov = near(this.fov, 70 + (me.running ? 3 : 0) - (o.draw || 0) * 13, 7, dt); if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
      this._own(me, dt, o.show, o.draw || 0);
    }

    /** Dust, blood and splinters for what happened. */
    event(e, me, calm) {
      const a = e.who; this.calm = calm; if (!a) return; const by = e.by && e.by !== a ? Math.atan2(e.by.y - a.y, e.by.x - a.x) : a.psi, sand = 0xcdb489, at = (h, r, n, o) => this.puff(a.x + Math.cos(by) * r, a.y + Math.sin(by) * r, a.z + h, n, o);
      switch (e.type) {
        case 'hit': {
          const hard = clamp(e.dmg / 18, 0.4, 1.3), n = e.by === me || a === me ? 2 : 1;
          if (!calm) at(e.z || 1.1, a.r * 0.8, Math.round(7 * n * hard), { colour: 0x6e1a12, speed: 1.9, up: 1.5, size: 0.026, time: 0.55 });
          if (a !== me) at(e.z || 1.1, a.r * 0.9, Math.round(5 * n * hard), { colour: calm && a.colour ? new THREE.Color(a.colour).lerp(new THREE.Color(sand), 0.45) : sand, speed: 1.6, up: 1, size: 0.028, time: 0.38, spread: 0.2, g: 5 }); // dust out of the cloth
          at(0.06, 0, 5, { colour: sand, speed: 1.2, up: 0.5, size: 0.045, time: 0.5 }); if (e.by === me) { this.kick = -0.02 * hard; this.bite = hard; } if (a === me) this.kick = 0.03; break;
        }
        case 'glance': case 'turned': if (e.type === 'turned' && e.by === me) this.jar = 1.4; at(e.z || 1.2, 0.4, 5, { colour: 0xf2dfae, speed: 2.2, up: 1.4, size: 0.012, time: 0.22 }); break;
        case 'block': at(e.z || 1.1, 0.5, 7, { colour: 0x8a6a48, speed: 1.8, up: 1.2, size: 0.026, time: 0.45 }); if (e.by === me) { this.jar = 1; this.kick = 0.01; } if (a === me) this.kick = 0.012; break;
        case 'step': case 'land': case 'lunge': case 'shoved': at(0.05, 0, 7, { colour: sand, speed: 1.3, up: 0.6, size: 0.045, time: 0.6, spread: 0.4 }); break;
        case 'crash': case 'fall': at(0.08, 0, 14, { colour: sand, speed: 1.6, up: 0.9, size: 0.06, time: 0.9, spread: 0.7 }); break;
        default: break;
      }
    }
  }
  K.View = View;
})(window.Rome);

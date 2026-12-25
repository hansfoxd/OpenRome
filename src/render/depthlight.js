/**
 * DepthLight: what light does between the things in the picture, worked out from how far each pixel is (render/post.js runs it after
 * the scene is drawn). Three effects, each with a switch of its own (ui/quality.js, `effects`):
 *
 *   mirrors  water and wet paving mirror what is in the picture. The materials do that themselves
 *            (`romeMirror` in GLSL below, render/textures.js calls it): the mirrored ray is followed through the picture before
 *            this one, `view`. Where it leaves the picture they show the sky, as they do without it.
 *   shading  shade where things meet, over a metre or two, and light thrown on by a sunlit wall or paving close by.
 *   beams    the dust and smoke of the air, lit where the sun gets to it and dark where it does not, from the sun's two shadow maps.
 *
 * No part of the city is drawn again for any of it. `view` is the picture at half its size, with the distance in the fourth
 * channel; shading and beams are worked out at that size too, on a raster of four by four pixels that a blur along the surfaces
 * takes out again. The numbers of the raster are fixed, so nothing swims while the camera stands still.
 */
(function (Rome) {
  'use strict';

  const settings = {
    shade: 2, // m, how far things shade each other
    dark: 1.0, // how much
    glow: 5, // m, how far a lit wall throws its light
    thrown: 1.5, // how much
    end: 240, // m from the eye where shading ends
    air: 0.0006, // the dust that shows beams: density a metre with the sun high in clear weather
    low: 5, // how much more of it tells when the sun is low
    beams: 170, // m, how far they are followed
  };

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  /** `uLens`: the tangents of half the view across and up, and the camera's near and far. */
  const COMMON = `varying vec2 vUv; uniform highp sampler2D tDepth; uniform vec4 uLens; uniform vec2 uTexel;
    /** The middle of the pixel of the depth that uv falls in: a point is only as true as the place it was measured at. */
    vec2 pixel(vec2 uv) { return (floor(uv / uTexel) + 0.5) * uTexel; }
    /** The pixel of the whole picture that this one of a half-size target was taken from. */
    vec2 taken() { return (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTexel; }
    float metres(float d) { return uLens.z * uLens.w / (uLens.w - d * (uLens.w - uLens.z)); }
    vec3 seenAt(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uLens.xy * z, -z); }
    /** The place of a pixel in the raster of four by four, 0 to 1. */
    float raster() {
      ivec2 p = ivec2(gl_FragCoord.xy) & 3;
      int a = (p.x ^ p.y) & 1, b = p.y & 1, c = ((p.x ^ p.y) >> 1) & 1, d = (p.y >> 1) & 1;
      return (float(a * 8 + b * 4 + c * 2 + d) + 0.5) / 16.0;
    }`;

  /** The picture at half size, and the distance (m along the view; 60000 for the sky). */
  const VIEW = `${COMMON} uniform sampler2D tScene;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy) * 2;
      float d = texelFetch(tDepth, at, 0).r;
      vec3 c = clamp(texture2D(tScene, vUv).rgb, 0.0, 40.0);
      if (!(c.r + c.g + c.b < 200.0)) c = vec3(0.0); // no number: it would spread
      gl_FragColor = vec4(c, d >= 1.0 ? 60000.0 : metres(d));
    }`;

  const SHADE_STEPS = 12;
  /** rgb: the light thrown on to this point; a: how open it is, 0 to 1. */
  const SHADE = `${COMMON} uniform sampler2D tView;
    void main() {
      vec2 here = taken();
      float d0 = texture2D(tDepth, here).r, z = metres(d0);
      if (d0 >= 1.0 || z > ${settings.end.toFixed(1)}) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec3 p = seenAt(here, z);
      // The face it lies on: each way, from the side whose next two pixels run straight on to this one, so that neither an edge nor a corner is taken for a slope.
      vec2 ox = vec2(uTexel.x, 0.0), oy = vec2(0.0, uTexel.y);
      float l = texture2D(tDepth, here - ox).r, r = texture2D(tDepth, here + ox).r, b = texture2D(tDepth, here - oy).r, t = texture2D(tDepth, here + oy).r;
      float l2 = texture2D(tDepth, here - 2.0 * ox).r, r2 = texture2D(tDepth, here + 2.0 * ox).r, b2 = texture2D(tDepth, here - 2.0 * oy).r, t2 = texture2D(tDepth, here + 2.0 * oy).r;
      vec3 dx = abs(2.0 * l - l2 - d0) < abs(2.0 * r - r2 - d0) ? p - seenAt(here - ox, metres(l)) : seenAt(here + ox, metres(r)) - p;
      vec3 dy = abs(2.0 * b - b2 - d0) < abs(2.0 * t - t2 - d0) ? p - seenAt(here - oy, metres(b)) : seenAt(here + oy, metres(t)) - p;
      vec3 n = normalize(cross(dx, dy));
      vec2 reach = min(${settings.glow.toFixed(1)} / (2.0 * uLens.xy * z), vec2(0.3) * vec2(uLens.y / uLens.x, 1.0));
      float turn = raster() * 6.2832, shut = 0.0, weight = 0.0;
      vec3 thrown = vec3(0.0);
      for (int i = 0; i < ${SHADE_STEPS}; i++) {
        float f = (float(i) + 0.35 + 0.6 * fract(turn * 2.7)) / ${SHADE_STEPS}.0, a = turn + float(i) * 2.39996;
        vec2 uv = pixel(here + vec2(cos(a), sin(a)) * reach * f * f);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
        float zq = metres(texture2D(tDepth, uv).r);
        vec3 v = seenAt(uv, zq) - p;
        float len = length(v), c = max(dot(v, n) / max(len, 0.001) - 0.06 - 0.0015 * z, 0.0);
        float near = max(1.0 - len / ${settings.shade.toFixed(2)}, 0.0);
        shut += c * near * (2.0 - near) * smoothstep(0.0, 0.3, len); // not from a hand's breadth: a corner would get a line of dashes
        float wide = max(1.0 - len / ${settings.glow.toFixed(1)}, 0.0);
        if (c > 0.0 && wide > 0.0) thrown += min(texture2D(tView, uv).rgb, vec3(3.0)) * c * wide * (0.35 + f);
      }
      float fade = 1.0 - smoothstep(${(settings.end * 0.5).toFixed(1)}, ${settings.end.toFixed(1)}, z);
      gl_FragColor = vec4(thrown * fade / ${SHADE_STEPS}.0, clamp(1.0 - shut * fade * 3.0 / ${SHADE_STEPS}.0, 0.0, 1.0));
    }`;

  const BEAM_STEPS = 18;
  /** rgb: light of the air between the eye and this pixel; a: how much of what lies behind comes through. */
  const beams = () => `${COMMON} ${Rome.atmosphere.glsl()} ${Rome.Openness.GLSL}
    uniform sampler2D tView; uniform mat4 uCam; uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMatrix; uniform vec4 uSunBox;
    uniform highp sampler2DShadow uFarMap; uniform mat4 uFarMatrix;
    float sunny(vec3 p) {
      if (uSunBox.w > 0.5) {
        vec4 q = uSunMatrix * vec4(p, 1.0);
        vec3 s = q.xyz / q.w;
        if (min(s.x, s.y) > 0.01 && max(s.x, s.y) < 0.99 && s.z < 1.0) return texture(uSunMap, s);
      }
      vec3 q = (uFarMatrix * vec4(p, 1.0)).xyz;
      return min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0 || q.z > 1.0 ? 1.0 : texture(uFarMap, q);
    }
    void main() {
      vec2 here = taken();
      float d0 = texture2D(tDepth, here).r, z = d0 >= 1.0 ? 60000.0 : metres(d0);
      vec3 ray = mat3(uCam) * seenAt(here, 1.0), eye = uCam[3].xyz;
      float far = length(ray), reach = min(z * far, ${settings.beams.toFixed(1)});
      vec3 dir = ray / far;
      float low = 1.0 - smoothstep(0.12, 0.7, R_SUN_DIR.y);
      float dust = ${settings.air.toFixed(6)} * (1.0 + ${settings.low.toFixed(1)} * low) * sqrt(uFogMul) * (1.0 - 0.6 * uNight);
      float all = 0.0, lit = 0.0, last = 0.0, j = raster();
      for (int i = 0; i < ${BEAM_STEPS}; i++) {
        float f = (float(i) + 1.0) / ${BEAM_STEPS}.0, to = reach * f * sqrt(f), at = mix(last, to, j);
        vec3 p = eye + dir * at;
        vec2 o = romeOpenness(p, vec3(0.0));
        // Smoke and dust hang in lanes and under roofs, and lie thickest near the ground.
        float w = (to - last) * (1.0 + 3.2 * o.y + 16.0 * smoothstep(0.75, 0.35, o.x)) * exp(-max(p.y - eye.y, 0.0) * 0.03);
        all += w;
        lit += w * sunny(p);
        last = to;
      }
      float od = all * dust, share = lit / max(all, 0.001), mu = max(dot(dir, R_SUN_DIR), 0.0), gone = 1.0 - exp(-od);
      vec3 sun = uLightColor * romeCloudShadow(eye + dir * reach * 0.5) * (0.35 + 0.9 * mu * mu + 1.5 * pow(mu, 8.0));
      vec3 air = sun * share + uHazeShade * 0.12;
      gl_FragColor = vec4(air * gone, 1.0 - gone);
    }`;

  /** Takes the raster out again: the mean of four by four pixels that lie on the same surface. */
  const SMOOTH = `uniform sampler2D tSrc; uniform sampler2D tView; uniform float uLoose;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy), most = textureSize(tSrc, 0) - 1;
      float z = texelFetch(tView, at, 0).a, sum = 0.0;
      // how the surface runs on from here, by the nearer neighbour each way
      float l = z - texelFetch(tView, clamp(at - ivec2(1, 0), ivec2(0), most), 0).a, r = texelFetch(tView, clamp(at + ivec2(1, 0), ivec2(0), most), 0).a - z;
      float b = z - texelFetch(tView, clamp(at - ivec2(0, 1), ivec2(0), most), 0).a, t = texelFetch(tView, clamp(at + ivec2(0, 1), ivec2(0), most), 0).a - z;
      vec2 run = vec2(abs(l) < abs(r) ? l : r, abs(b) < abs(t) ? b : t);
      vec4 c = vec4(0.0);
      for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) {
        ivec2 q = clamp(at + ivec2(i, j), ivec2(0), most);
        float w = 1.0 / (0.001 + max(abs(texelFetch(tView, q, 0).a - z - dot(run, vec2(i, j))) / z - 0.003, 0.0) * uLoose);
        vec4 s = texelFetch(tSrc, q, 0);
        if (!(abs(s.r + s.g + s.b + s.a) < 1.0e4)) continue; // no number
        c += s * w;
        sum += w;
      }
      gl_FragColor = sum > 0.0 ? c / sum : vec4(0.0, 0.0, 0.0, 1.0);
    }`;

  /** Lays shading and beams over the picture. Of the four small pixels round each, those on its own surface count. */
  const LAY = `${COMMON} uniform sampler2D tScene; uniform sampler2D tView; uniform sampler2D tShade; uniform sampler2D tBeam; uniform vec2 uOn; uniform float uDark;
    void main() {
      vec4 scene = texture2D(tScene, vUv);
      vec3 c = scene.rgb;
      if (!(c.r + c.g + c.b < 1.0e5)) c = texture2D(tView, vUv).rgb;
      float d0 = texture2D(tDepth, vUv).r, z = d0 >= 1.0 ? 60000.0 : metres(d0);
      vec2 g = (gl_FragCoord.xy - 0.5) * 0.5, f = fract(g);
      ivec2 at = ivec2(floor(g)), most = textureSize(tView, 0) - 1;
      vec4 shade = vec4(0.0), beam = vec4(0.0);
      float sum = 0.0;
      for (int k = 0; k < 4; k++) {
        ivec2 e = ivec2(k & 1, k >> 1), q = clamp(at + e, ivec2(0), most);
        float w = (e.x == 1 ? f.x : 1.0 - f.x) * (e.y == 1 ? f.y : 1.0 - f.y) + 0.001;
        w /= 0.03 + abs(texelFetch(tView, q, 0).a - z) / z;
        shade += texelFetch(tShade, q, 0) * w;
        beam += texelFetch(tBeam, q, 0) * w;
        sum += w;
      }
      if (uOn.x > 0.5) {
        shade /= sum;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float open = mix(1.0, shade.a * shade.a, uDark);
        c *= mix(open, 1.0, 0.65 * smoothstep(0.35, 1.6, l)); // what the sun itself falls on is not shut off by what stands beside it
        vec3 own = c / max(max(c.r, max(c.g, c.b)), 0.02); // its own colour, as far as the picture tells
        c += shade.rgb * mix(vec3(1.0), own, 0.75) * ${settings.thrown.toFixed(2)} * smoothstep(0.0, 0.05, l);
      }
      if (uOn.y > 0.5) { beam /= sum; c = c * beam.a + beam.rgb; }
      gl_FragColor = vec4(c, scene.a);
    }`;

  class DepthLight {
    /** `post` is the PostChain, whose `sceneTarget` has a depth texture. */
    constructor(post) {
      this.post = post;
      const half = (filter) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: filter, magFilter: filter, depthBuffer: false });
      this.view = half(THREE.LinearFilter);
      this.shade = [half(THREE.NearestFilter), half(THREE.NearestFilter)];
      this.beam = [half(THREE.NearestFilter), half(THREE.NearestFilter)];
      this.out = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      this.lens = { value: new THREE.Vector4(1, 1, 0.1, 1000) };
      this.depth = { value: post.sceneTarget.depthTexture };
      const V = (v) => ({ value: v });
      this.texel = V(new THREE.Vector2(1, 1)); // of the whole picture
      const view = V(this.view.texture), scene = (this.scene = V(null));
      const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: Object.assign({ tDepth: this.depth, uLens: this.lens, uTexel: this.texel }, uniforms), depthTest: false, depthWrite: false, toneMapped: false });
      this.viewMat = pass(VIEW, { tScene: scene });
      this.shadeMat = pass(SHADE, { tView: view });
      this.smoothMat = pass(SMOOTH, { tSrc: V(null), tView: view, uLoose: V(60) });
      this.on = V(new THREE.Vector2());
      this.layMat = pass(LAY, { tScene: scene, tView: view, tShade: V(this.shade[1].texture), tBeam: V(this.beam[1].texture), uOn: this.on, uDark: V(1) });
      this.beamMat = null; // made when it is first wanted: it needs what RenderContext makes later
      this._pass = pass;
    }

    resize(w, h) {
      this.out.setSize(w, h);
      this.texel.value.set(1 / w, 1 / h);
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      for (const t of [this.view, ...this.shade, ...this.beam]) t.setSize(w, h);
      mirror.uMirrorOn.value = 0; // the picture before this one is of another size
    }

    /**
     * Works out the effects that are on over the picture in `source`, seen from `camera` and drawn last, and returns the target with the
     * result (`source` itself if there is nothing to do). `still`: for the averaged picture of max render, whose sky shades already.
     */
    run(source, camera, still) {
      const post = this.post, fx = post.effects, render = this.render, sun = render && render.sun;
      const shading = fx.shading, beaming = fx.beams && !!render && sun.castShadow && !!sun.shadow.map;
      if (!fx.mirrors) mirror.uMirrorOn.value = 0;
      if (!fx.mirrors && !shading && !beaming) return source;
      const e = camera.projectionMatrix.elements;
      this.lens.value.set(1 / e[0], 1 / e[5], camera.near, camera.far);
      this.scene.value = source.texture;
      post.pass(this.viewMat, this.view);
      if (fx.mirrors) {
        mirror.uMirrorMap.value = this.view.texture;
        mirror.uMirrorMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        mirror.uMirrorOn.value = 1;
      }
      if (!shading && !beaming) return source;
      if (shading) {
        post.pass(this.shadeMat, this.shade[0]);
        this._smooth(this.shade, 60);
      }
      if (beaming) {
        if (!this.beamMat) {
          this.beamMat = this._pass(beams(), {
            tView: { value: this.view.texture }, uCam: { value: new THREE.Matrix4() }, uSunMap: { value: null }, uSunMatrix: { value: null }, uSunBox: { value: new THREE.Vector4() },
            uFarMap: render.farShadow.map, uFarMatrix: render.farShadow.matrix, uOpenMap: render.openness.map, uOpenBox: render.openness.box,
          });
        }
        const u = this.beamMat.uniforms;
        u.uCam.value.copy(camera.matrixWorld);
        u.uSunMap.value = sun.shadow.map.depthTexture;
        u.uSunMatrix.value = sun.shadow.matrix;
        u.uSunBox.value.w = 1;
        post.pass(this.beamMat, this.beam[0]);
        this._smooth(this.beam, 12);
      }
      this.on.value.set(+shading, +beaming);
      this.layMat.uniforms.uDark.value = (still ? 0.3 : 1) * settings.dark * Rome.looks.now.shade;
      post.pass(this.layMat, this.out);
      return this.out;
    }

    _smooth(pair, loose) {
      const u = this.smoothMat.uniforms;
      u.tSrc.value = pair[0].texture;
      u.uLoose.value = loose;
      this.post.pass(this.smoothMat, pair[1]);
    }
  }

  const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  NONE.needsUpdate = true;
  /** For the materials that mirror (render/textures.js): the picture before this one, and how it was seen. */
  const mirror = { uMirrorMap: { value: NONE }, uMirrorMatrix: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } };

  /**
   * GLSL: `romeMirror(p, r, dist)`: what a mirror at world point p, `dist` m from the eye, shows in direction r. a: how sure that is, 0 where
   * the ray leaves the picture or goes behind something. The steps grow with the way, and a crossing is then closed in on.
   */
  DepthLight.GLSL = `uniform sampler2D uMirrorMap; uniform mat4 uMirrorMatrix; uniform float uMirrorOn;
          vec4 romeMirror(vec3 p, vec3 r, float dist) {
            if (uMirrorOn < 0.5) return vec4(0.0);
            float t = 0.15 + dist * 0.012, before = 0.0, grow = 1.2;
            vec3 last = vec3(0.0), hid = vec3(0.0); // where the ray is, and where it first went behind something
            for (int i = 0; i < 30; i++) {
              vec4 q = uMirrorMatrix * vec4(p + r * t, 1.0);
              vec2 uv = q.xy / q.w * 0.5 + 0.5;
              if (q.w < 0.1 || uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) { last.z = -1.0; break; }
              float z = textureLod(uMirrorMap, uv, 0.0).a;
              if (q.w > z) { // behind something: between the last step and this one, or it was hidden all along
                float a = before, b = t;
                for (int k = 0; k < 5; k++) {
                  float m = 0.5 * (a + b);
                  q = uMirrorMatrix * vec4(p + r * m, 1.0);
                  uv = q.xy / q.w * 0.5 + 0.5;
                  z = textureLod(uMirrorMap, uv, 0.0).a;
                  if (q.w > z) b = m; else a = m;
                }
                if (abs(q.w - z) < 0.25 + 0.03 * z) { t = b; last = vec3(uv, 1.0); break; }
                if (hid.z < 0.5) hid = vec3(uv, 1.0);
              }
              last = vec3(uv, 0.0);
              before = t;
              t *= grow;
              if (t > 1500.0) break;
            }
            if (last.z < 0.5) { // nothing met: the sky, with its clouds, if that is what the picture shows there
              if (last.z < 0.0 || textureLod(uMirrorMap, last.xy, 0.0).a < 5000.0) {
                if (hid.z < 0.5) return vec4(0.0);
                last = hid; // it ends out of sight: what hides it is a better guess than a bright sky
              }
            }
            vec2 edge = smoothstep(vec2(0.0), vec2(0.07), last.xy) * smoothstep(vec2(1.0), vec2(0.93), last.xy);
            return vec4(min(textureLod(uMirrorMap, last.xy, 0.0).rgb, vec3(12.0)), edge.x * edge.y);
          }`;
  DepthLight.mirror = mirror;
  DepthLight.settings = settings;
  Rome.DepthLight = DepthLight;
})(window.Rome);

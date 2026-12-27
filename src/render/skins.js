/**
 * Skins: what the people of the city are painted with, in place of one plain colour for each block. The pictures are of cloth, hair,
 * skin, leather, metal, of eight faces and of the mouths that go on them (render/mouths.js), and belong to nobody: they are grey, or lighter and darker than the skin round them, and
 * the shaders multiply each person's own colours by them. So everybody keeps their clothes, dyes, stripes and hems, a new garment
 * needs no new picture, and a thousand people share one small texture array.
 *
 * Which picture a block gets follows from its colour (render/garments.js COLOURS), or from the palette key it is drawn in (`ofKey`).
 * Cloth goes round the figure and straight down, so its folds run on over the edges of a block; a face is laid on the front of the head.
 *
 *   the crowd and the named                     `GLSL.vertex` and `GLSL.paint` in the shader of render/crowd.js
 *   people set down as props                    corners from `side` and `front` (world/props/people.js); layers from PROPS up in the
 *                                               attribute aTex, which render/textures.js draws plain while the skins are off
 *   drivers, fighters, players and the like     the same corners, in an attribute of their own (render/person.js)
 *
 * On unless switched off in the settings (`EFFECTS` in ui/quality.js). While they are off nothing is loaded and every shader is what it
 * would be without them. The pictures are written by tools/skins/build.py.
 */
(function (Rome) {
  'use strict';

  /** The layers, in the order of data/skins.js, and after them `wood`, which is that of the city's own timber. [metres round, metres down] one picture covers. */
  const LAYERS = { wool: [0.62, 1.15], mantle: [0.6, 0.75], curls: [0.2, 0.2], waves: [0.24, 0.3], leather: [0.35, 0.35], metal: [0.24, 0.24], skin: [0.4, 0.4], men: null, women: null, mouths: null, wood: [0.5, 0.5] };
  const names = Object.keys(LAYERS), L = Object.fromEntries(names.map((n, i) => [n, i]));
  /** What each colour of render/garments.js is made of; those that are not here stay plain. */
  const MADE_OF = { skin: 'skin', hair: 'curls', tunic: 'wool', cloak: 'mantle', trim: 'wool', leather: 'leather', shoe: 'leather', bronze: 'metal', iron: 'metal', straw: 'wood', load: 'wood', red: 'wool', wood: 'wood', white: 'wool', undyed: 'wool', grey: 'wool', fur: 'curls' };
  const KEYS = [[/^skin/, 'skin'], [/^hair/, 'curls'], [/^(wool|tunicRed|legionRed|hemp)/, 'wool'], [/^leather|^shoe/, 'leather'], [/^(bronze|armourIron)/, 'metal']];

  const FACES = 16; // added to the number of a face, of 8, to tell it from a layer. Men: young, grown, old, a boy; from 4 on women, the same. 8 more for each step of what the mouth does
  const BEARD = 8 * Rome.mouths.BEARD; // added to that for the front of a beard, which has the mouth on it but no face
  const PROPS = 64; // added to either in the attribute aTex of a prop
  const FACE = { x: 0.16, y0: 1.418, y1: 1.656 }; // m: what the picture of a face covers, on a head that stands as in the tables

  const MOUTH = [192 / 384, 398 / 512, 270 / 384, 180 / 512].map((v, i) => (i % 2 ? v : i ? v * 222 / 256 : 0.5)); // on that picture, from its top left: the middle of the mouth, and how wide and high the picture of one is

  const f1 = (v) => v.toFixed(4), N = (key) => Rome.mouths.of(key).toFixed(1);

  // ---- on the card -------------------------------------------------------------------------------------------------
  const GLSL = {
    /**
     * For the vertex shader of the crowd: u and v, and in z the layer, FACES and a face, or -1. `around`: how far round its block the
     * corner is, 0 to 1; `o`: what npcFigure said of it. The phase and its steps (render/mouths.js) are the crowd's to declare.
     */
    vertex: () => `
      const vec2 SKIN_SIZE[${names.length}] = vec2[${names.length}](${names.map((n) => 'vec2(' + (LAYERS[n] || [1, 1]).map(f1).join() + ')').join()});
      const float SKIN_OF[${Rome.garments.COLOURS.length}] = float[${Rome.garments.COLOURS.length}](${Rome.garments.COLOURS.map((c) => (MADE_OF[c] ? L[MADE_OF[c]] : -1).toFixed(1)).join()});
      vec3 npcSkin(vec3 n, float slot, float around, NpcPoint o, vec4 look, vec4 misc, vec4 dress) {
        float layer = SKIN_OF[int(o.k.x + 0.5)], own = fract(npcPhase(misc.x) * ${f1(112 / (32 * Math.PI))});
        if (layer < -0.5) return vec3(0.0, 0.0, -1.0);
        bool woman = npcCell(${Rome.garments.SLOTS.garment * 4 + 1}, int(dress.x + 0.5)).x + npcCell(${Rome.garments.SLOTS.garment * 4 + 1}, ${Rome.garments.FIRST.head} + int(dress.y + 0.5)).x > 0.5;
        bool beard = o.k.x > 0.5 && o.k.x < 1.5 && n.z > 0.1 && o.rest.z > 0.05 && abs(slot - ${f1(Rome.garments.SLOTS.garment + 3)}) < 0.5;
        if (beard || o.k.x < 0.5 && n.z > 0.1 && slot > ${f1(Rome.garments.SLOTS.garment - 0.5)} && slot < ${f1(Rome.garments.SLOTS.garment + Rome.garments.SLOTS.head - 0.5)}) {
          float age = look.w < 0.82 ? 3.0 : look.z > 8.5 && look.z < 11.5 ? 2.0 : own < 0.5 ? 0.0 : 1.0;
          float way = npcWay(misc.x), says = npcSays(misc.x);
          if (way < 0.5) { // by itself
            NpcState s = npcState(aSeg1, aSeg2, misc);
            way = says > 1.5 ? ${N('loud')} : says > 0.5 ? ${N('talk')} : abs(dress.z - ${Rome.schema.CLOTHES.HANDS.indexOf('double pipe')}.0) < 0.5 ? ${N('blow')}
              : abs(misc.w - 7.0) < 0.5 || abs(misc.w - 11.0) < 0.5 ? ${N('sleep')} : misc.w > 8.5 && misc.w < 10.5 && s.moving < 0.5 ? ${N('strain')} : s.run > 0.5 ? ${N('pant')} : 0.0;
          }
          return vec3(o.rest.x / ${f1(FACE.x)} + 0.5 + ${f1(Rome.mouths.OWN)} * floor(own * 32.0), (o.rest.y - ${f1(FACE.y0)}) / ${f1(FACE.y1 - FACE.y0)}, ${FACES}.0 + (beard ? ${f1(BEARD)} : (woman ? 4.0 : 0.0) + age) + 8.0 * way);
        }
        if (o.k.x > 0.5 && o.k.x < 1.5 && (woman || own > 0.6)) layer = ${L.waves}.0;
        vec2 size = SKIN_SIZE[int(layer + 0.5)], at = vec2(own * 3.7, own * 5.3);
        if (abs(n.y) > 0.5) return vec3(o.rest.xz / size + at, layer);
        return vec3(around * max(1.0, floor(o.rest.w / size.x + 0.5)) + at.x, o.rest.y / size.y + at.y, layer);
      }`,
    /** For any fragment shader, with `uniforms`: colour `dye` painted with what is at `at` (u, v, layer). `deep`: how strongly. */
    paint: `
      uniform mediump sampler2DArray uSkins;
      ${Rome.mouths.GLSL.shape}
      vec3 npcPainted(vec3 dye, vec3 at, float deep) {
        if (at.z < -0.5) return dye;
        if (at.z < ${f1(FACES - 0.5)}) return dye * mix(vec3(1.0), 2.0 * texture(uSkins, vec3(at.xy, floor(at.z + 0.5))).rgb, deep);
        float face = floor(at.z - ${f1(FACES - 0.5)}), way = floor(face / 8.0), four = mod(face, 4.0), own = floor(at.x / ${f1(Rome.mouths.OWN)} + 0.5);
        face -= way * 8.0;
        bool beard = way > ${f1(Rome.mouths.BEARD - 0.5)};
        if (beard) way -= ${f1(Rome.mouths.BEARD)};
        vec2 uv = clamp(vec2(at.x - own * ${f1(Rome.mouths.OWN)}, 1.0 - at.y), 0.012, 0.988);
        vec4 t = texture(uSkins, beard ? vec3(uv * vec2(${f1(FACE.x / LAYERS.curls[0])}, ${f1((FACE.y1 - FACE.y0) / LAYERS.curls[1])}), ${L.curls}.0) : vec3((uv + vec2(mod(four, 2.0), floor(four / 2.0))) * 0.5, ${L.men}.0 + floor(face / 4.0)));
        vec3 seen = mix(t.rgb * t.rgb, dye * 2.0 * t.rgb, t.a); // the eyes keep their own colour
        float mouth = npcMouth(way, own);
        uv = clamp((uv - vec2(${MOUTH.slice(0, 2).map(f1)})) / vec2(${MOUTH.slice(2).map(f1)}) + 0.5, 0.02, 0.98); // bare skin at the edges
        t = texture(uSkins, vec3((uv + vec2(mod(mouth, 4.0), floor(mouth / 4.0))) * 0.25, ${L.mouths}.0));
        vec3 lips = beard ? mix(vec3(0.3, 0.07, 0.045), seen, smoothstep(0.1, 0.45, t.g)) : seen * 2.0 * t.rgb; // in a beard they have a colour of their own: dark on dark would not be seen
        return mix(t.rgb * t.rgb, lips, t.a); // and so do teeth
      }`,
  };

  // ---- corners for what is made in the page --------------------------------------------------------------------------
  /** The layer for palette key `key`, or -1. */
  const ofKey = (key) => { const k = KEYS.find(([re]) => re.test(key)); return k ? L[k[1]] : -1; };
  /** The layer for colour `name` of render/garments.js, or -1. */
  const ofColour = (name) => (MADE_OF[name] ? L[MADE_OF[name]] : -1);
  /** u and v on the side of block `b` in layer `layer`: `share` 0 to 1 round it, `y` m up. */
  function side(b, layer, share, y) {
    const [w, h] = LAYERS[names[layer]];
    return [share * Math.max(1, Math.round((b.low[0] + b.low[1] + b.high[0] + b.high[1]) / w)), y / h];
  }
  /** u and v of a face at height `y`, `x` m to the left of the middle of the head. */
  const front = (x, y) => [x / FACE.x + 0.5, (y - FACE.y0) / (FACE.y1 - FACE.y0)];
  /** The number of a face; `age` 0 young, 1 grown, 2 old, 3 a child. `mouth`: what it does, a key of `Rome.mouths.WAYS`; none: at rest. */
  const faceOf = (woman, age, mouth) => FACES + (woman ? 4 : 0) + age + 8 * Rome.mouths.of(mouth);

  /** The number of the front of a beard, with the mouth that is seen in it. Its corners lie as those of a face (`front`). */
  const beardOf = (mouth) => FACES + BEARD + 8 * Rome.mouths.of(mouth);

  // ---- the pictures ----------------------------------------------------------------------------------------------------
  const texture = { value: null }, uniforms = { uSkins: texture, uMouthTime: Rome.mouths.time };
  let loading = null, wanted = false;

  const picture = (uri) => { const im = new Image(); im.src = uri; return im.decode().then(() => im); };

  async function make() {
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'data/skins.js'; s.onload = res; s.onerror = () => rej(new Error('could not load the skins'));
      document.head.append(s);
    });
    const { size: S, layers } = Rome.data.get('skins'), bytes = new Uint8Array(S * S * 4 * names.length).fill(128);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const read = async (uri) => { const im = await picture(uri); ctx.drawImage(im, 0, 0, S, S); return ctx.getImageData(0, 0, S, S).data; };
    const timber = Rome.data.get('textures') && Rome.data.get('textures').layers.find((l) => l.name === 'timber');
    for (let i = 0; i < names.length; i++) {
      const l = layers[i] || timber, at = i * S * S * 4;
      if (!l) { for (let k = 3; k < S * S * 4; k += 4) bytes[at + k] = 255; continue; }
      bytes.set(await read(l.uri), at);
      if (!l.mask) continue;
      const m = await read(l.mask);
      for (let k = 0; k < m.length; k += 4) bytes[at + k + 3] = m[k];
    }
    const t = new THREE.DataArrayTexture(bytes, S, S, names.length);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    Rome.data.define('skins', undefined); // read
    texture.value = t;
  }

  /** Everything that is painted has its shader made again. */
  function refresh() {
    const render = Rome.game && Rome.game.render;
    if (!render) return;
    const seen = new Set([render.propMaterial]);
    render.scene.traverse((o) => { if (o.material && o.material.userData && o.material.userData.skins) seen.add(o.material); });
    for (const m of seen) if (m) m.needsUpdate = true;
  }

  const skins = {
    on: false,
    LAYERS: L, FACES, PROPS, GLSL, texture, uniforms, ofKey, ofColour, side, front, faceOf, beardOf,
    /** Metres that one picture of layer `i` covers, for faces without corners of their own. */
    sizeOf: (i) => (LAYERS[names[i]] || [1])[0],

    /** Paints the people, or leaves them plain. The pictures come in the first time; until then they stay as they are. */
    async set(on) {
      wanted = on;
      if (on === skins.on) return;
      if (on) {
        loading = loading || make().catch((err) => { loading = null; console.error(err); });
        await loading;
        if (!texture.value || wanted !== on || skins.on === on) return;
      }
      skins.on = on;
      refresh();
    },
  };

  Rome.skins = skins;
})(window.Rome);

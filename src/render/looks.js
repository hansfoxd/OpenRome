/**
 * Looks: how hard or soft the picture is, one choice for the whole game (the settings, Graphics; `?look=gentle` for one visit).
 * `gentle` is what it starts with, `clear` is the hardest, with every number at 1 or 0. A look only turns numbers that render/sky.js, render/post.js and the
 * materials already read, except `paint`, which is one more pass over the picture.
 *
 *   gain     times the exposure
 *   curve    the range of light, 1 as it is: below that dark parts rise and bright ones come down a little
 *   contrast, saturation, vignette   times those of the post chain
 *   mute     how far the strongest colours come down, 0 to 1; pale ones stay
 *   warm     how far shade leans from blue to sand, 0 to 1
 *   gold     how far haze and light lean to gold, 0 to 1
 *   calm     how far the pattern of brick, stone and paving fades into its own colour, 0 to 1
 *   sun, fill, bounce   times the light of the sun, of the sky and of what the ground throws back
 *   edge     width of the sun's shadow edges, times the usual; from 2 on they are taken from twelve points, not five
 *   shade    times the soft shading (render/depthlight.js)
 *   air      times the haze
 *   bloom, knee   times the glow, and times how bright a thing has to be to glow
 *   blur     [near, far] how far the picture is smoothed, in pixels, by the eye and from `FAR` m on
 *   paint    radius of the brush in pixels, 0 for none
 */
(function (Rome) {
  'use strict';

  const CLEAR = { gain: 1, curve: 1, contrast: 1, saturation: 1, vignette: 1, mute: 0, warm: 0, gold: 0, calm: 0, sun: 1, fill: 1, bounce: 1, edge: 1, shade: 1, air: 1, bloom: 1, knee: 1, blur: [0, 0], paint: 0 };
  const LOOKS = {
    clear: { title: 'Clear', note: 'crisp edges, deep shade and strong colours' },
    gentle: { title: 'Gentle', note: 'golden light, warm soft shade, calmer walls and a glow on bright stone', gain: 1.12, curve: 0.8, contrast: 0.5, vignette: 0.6, mute: 0.25, warm: 0.9, gold: 1, calm: 0.35, sun: 0.97, fill: 1.25, bounce: 1.45, edge: 3, shade: 0.8, air: 1.25, bloom: 2.4, knee: 0.72, blur: [0.25, 0.7] },
    painted: { title: 'Painted', note: 'flat strokes of colour, as in a landscape painting', gain: 1.06, curve: 0.8, contrast: 0.8, saturation: 1.04, vignette: 0.8, mute: 0.15, warm: 0.8, calm: 0.45, fill: 1.15, bounce: 1.4, edge: 3, shade: 0.9, air: 1.4, bloom: 1.2, paint: 3 },
    hazy: { title: 'Hazy', note: 'pale colours, golden dust in the air and a glow on bright stone', gain: 1.22, curve: 0.72, contrast: 0.2, saturation: 0.88, vignette: 0.3, mute: 0.35, warm: 1, gold: 1, calm: 0.5, sun: 0.95, fill: 1.25, bounce: 1.6, edge: 4, shade: 0.6, air: 1.8, bloom: 2.6, knee: 0.7, blur: [0.45, 1] },
  };
  for (const name in LOOKS) LOOKS[name] = Object.assign({}, CLEAR, LOOKS[name]);

  const asked = new URLSearchParams(window.location.search).get('look');
  const looks = {
    LOOKS,
    /** Metres from which on the picture has all of its `blur`. */
    FAR: 250,
    now: LOOKS.clear,
    name: 'clear',
    set(name) {
      if (!LOOKS[name]) return;
      looks.name = name;
      looks.now = LOOKS[name];
      if (Rome.atmosphere) Rome.atmosphere.uniforms.uCalm.value = looks.now.calm; // the tools run without it
    },
  };
  Rome.looks = looks;

  // three.js takes five points for a shadow's edge, turned by a raster: too few for a wide one, which gets twelve.
  const chunk = THREE.ShaderChunk, five = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/;
  chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace(five, (as) => `if ( shadowRadius < 3.0 ) { ${as} } else {
          shadow = 0.0;
          for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi ) * radius, shadowCoord.z ) );
          shadow /= 12.0;
        }`);
  const kept = Rome.quality && Rome.quality.saved.look;
  looks.set(LOOKS[asked] ? asked : LOOKS[kept] ? kept : 'gentle');
})(window.Rome);

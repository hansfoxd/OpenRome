/**
 * Map-marker icons for the monuments (ecs/systems/markers.js). One flat white glyph per landmark `use`
 * (plan/schema.js LANDMARK_USES) on a coloured pin, drawn once from SVG path data on a 24 by 24 grid into a
 * small canvas, so a frame only copies sprites. A pin that a click would open turns into a cursive i, with its own glyph for the dot. Colours come from the palette (icon*). The ways in to the games, and the paintings, have a painted
 * medallion on a stand (render/emblems.js, render/gamestand.js).
 */
(function (Rome) {
  'use strict';

  const GLYPHS = {
    religious: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z', // flame
    civic: 'M12 3 3 8v2h18V8zM5 11h2.5v7H5zM10.75 11h2.5v7h-2.5zM16.5 11H19v7h-2.5zM3 19.5h18V22H3z', // columned hall
    military: 'M12 2.5 4.5 5.5v6c0 5 3.2 8.4 7.5 10 4.3-1.6 7.5-5 7.5-10v-6zM11 6h2v4h4v2h-4v6h-2v-6H7v-2h4z', // shield
    infrastructure: 'M2 4h20v4H2zM3 9h18v12H3zM6 21v-6a2.25 2.25 0 0 1 4.5 0v6zM13.5 21v-6a2.25 2.25 0 0 1 4.5 0v6z', // arcade
    entertainment: 'M12 5c5.5 0 10 2.7 10 6v2c0 3.3-4.5 6-10 6S2 16.3 2 13v-2c0-3.3 4.5-6 10-6zM12 8c-3.7 0-6.5 1.2-6.5 2.5S8.3 13 12 13s6.5-1.2 6.5-2.5S15.7 8 12 8z', // arena
    baths: 'M12 2.5c3.5 4.5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0c0-3.5 3-7 6.5-11.5zM8.5 14a3.5 3.5 0 0 0 3.5 3.5v-1.8A1.7 1.7 0 0 1 10.3 14z', // water drop
    palace: 'M3 18.5V7l5 4.5L12 5l4 6.5L21 7v11.5zM3 20h18v2H3z', // crown
    gardens: 'M12 2.5a6 6 0 0 0-4.5 10A4.5 4.5 0 0 0 11 14.7V20H9v2h6v-2h-2v-5.3a4.5 4.5 0 0 0 3.5-2.2A6 6 0 0 0 12 2.5z', // tree
    commercial: 'M3 3.5h18l1.5 6h-21zM3 11.5h18V21H3zM7 14.5h10V18H7z', // shop
    funerary: 'M12 2.5a6 6 0 0 0-6 6V21h12V8.5a6 6 0 0 0-6-6zM11 7h2v3h3v2h-3v5h-2v-5H8v-2h3z', // headstone with cross
    commemorative: 'M7.5 3h9v2.5h-9zM9.5 6.5h5V18h-5zM7 19h10v3H7z', // column
    popina: 'M2.5 11.5h19a9.5 8 0 0 1-6 7.4V21h-7v-2.1a9.5 8 0 0 1-6-7.4zM7.8 3c1.7 1.5-.8 2.7.7 4.2.5.6.4 1.4 0 2.3h-1.7c.6-1.6-1.2-2-.8-3.8.2-1.1 1-1.8 1.8-2.7zM12 3c1.7 1.5-.8 2.7.7 4.2.5.6.4 1.4 0 2.3h-1.7c.6-1.6-1.2-2-.8-3.8.2-1.1 1-1.8 1.8-2.7zM16.2 3c1.7 1.5-.8 2.7.7 4.2.5.6.4 1.4 0 2.3h-1.7c.6-1.6-1.2-2-.8-3.8.2-1.1 1-1.8 1.8-2.7z', // steaming bowl: an eating house, not a use but the `icon` of its record
    lupanar: 'M2 12.5c2.2-.6 4.2-.2 5.6 1h9.2c.4-2.6 4.7-2.6 4.7.8 0 3-2.9 4.2-5.4 3.8-1.5 1.4-3.3 1.9-5.1 1.9-4.2 0-6.6-2.6-9-7.5zM8 20.5h6V22H8zM5 11.6C2.2 10.8 1.6 8 3.2 5.9c.4.9.9 1.2 1.4 1.1C4.3 4.8 5.3 2.8 7.2 1.5 7 3.9 9.3 5.4 8.9 8.4 8.7 10.3 7.2 11.6 5 11.6z', // oil lamp with its flame: a brothel (K70), the `icon` of its record too
    // not uses of a monument
    latrine: 'M2 5h20v14h-4.3v-6.2a2.6 2.6 0 1 0-2.4 0V19H8.7v-6.2a2.6 2.6 0 1 0-2.4 0V19H2z', // a bench with two seats: the public latrines (world/publicrooms.js)
    marker: 'M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.6l-6 3.3 1.3-6.7-5-4.7 6.8-.8z', // star: the person's own markers (ui/usermarks.js)
    painting: 'M2 4h20v16H2zM4.5 6.5v11h15v-11zM5.5 16.5l4.5-6 3 3.5 2-2.2 3.5 4.7zM15.5 7.8a1.4 1.4 0 1 0 .1 0z', // framed picture: the way to a painting from afar (ecs/systems/paintings.js)
    travel: 'M5 2.5h2.2V22H5zM8.4 3.5H21l-3.6 4.6L21 12.7H8.4z', // flag: the travel marker (ui/travelmark.js)
    special: 'M6 4h12l4 6H2zM2.8 11.5h4.7l3 8.2zM9.2 11.5h5.6L12 20.5zM16.5 11.5h4.7l-7.7 8.2z', // gem: places with more to do (plan/places.js)
    // the other kinds of place in the travel menu (plan/places.js)
    square: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z', // paving
    road: 'M8.5 3h1.8L7 21H3zM13.7 3h1.8L21 21h-4zM11.2 4h1.6v3.5h-1.6zM11 10h2v4h-2zM10.7 16.5h2.6V21h-2.6z', // road to the horizon
    gate: 'M3 3h4v2.5h3V3h4v2.5h3V3h4v18h-5v-6a4 4 0 0 0-8 0v6H3z', // battlements and an arch
    hill: 'M2 20 9 6l4 7 2.5-4L22 20z',
    quarter: 'M2 11l5-4.5 5 4.5v10H2zM13.5 21V9.5L10 6.3 14 3l8 6.5V21zM5.5 14v3h3v-3zM16.5 13v3h3v-3z', // houses
    stream: 'M2 7c3.3-3 6.7-3 10 0s6.7 3 10 0v3c-3.3 3-6.7 3-10 0s-6.7-3-10 0zM2 14c3.3-3 6.7-3 10 0s6.7 3 10 0v3c-3.3 3-6.7 3-10 0s-6.7-3-10 0z', // waves
    sculpture: 'M12 2a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM7.5 15c0-4 1.5-6 4.5-6s4.5 2 4.5 6zM9 16h6v3H9zM6.5 20h11v2.5h-11z', // bust on a pillar
    figure: 'M12 2.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 21.5c0-6 3.5-9.5 8-9.5s8 3.5 8 9.5z', // person
  };
  const FALLBACK = 'civic';
  const STEM = 'M6.6 13.3C8.6 10.6 11 8.9 13.6 8.6C15 8.5 15.3 9.6 14.9 11L12.9 18C12.6 19.1 13.1 19.4 13.9 18.9C15 18.2 16 17.2 16.9 16.1L17.7 16.9C15.8 19.6 13.5 21.6 11.2 21.7C9.4 21.8 8.8 20.6 9.3 18.8L11.2 12.2C11.4 11.4 11.1 11.1 10.4 11.5C9.4 12.1 8.4 13 7.5 14.1Z'; // a cursive i without its dot
  /** Names in the legend (ui/iconlegend.js) of the icons that are not a kind of place in the travel menu (plan/places.js GROUPS). */
  const TITLES = { popina: 'Eating houses', games: 'Arena games', races: 'Chariot races', shows: 'Theatre shows', dice: 'Dice games', history: 'Moments of history', painting: 'Paintings', latrine: 'Latrines', lupanar: 'Brothels' };

  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const cache = new Map();

  /** Sprite size in pixels: the pin is W wide and H tall, its tip at the bottom middle. */
  const W = 56, H = 68;
  const PX_AT_100M = 56, MIN_PX = 18, MAX_PX = 52;
  /** How wide a pin over the city is on the screen, in px, seen from `d` metres: one size for the monuments (markers.js) and the paintings (paintings.js). */
  const width = (d) => Math.max(MIN_PX, Math.min(MAX_PX, (PX_AT_100M * 100) / d));
  const known = (use) => (GLYPHS[use] || Rome.emblems.has(use) ? use : FALLBACK);

  /** A canvas holding the pin for this use (built once). `read` gives the one with the i, for a pin that is pointed at and has something to read. */
  function sprite(use, read = false) {
    const key = GLYPHS[use] ? use : FALLBACK, name = read ? key + ' i' : key;
    if (cache.has(name)) return cache.get(name);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const colour = hex(Rome.palette['icon' + key[0].toUpperCase() + key.slice(1)]);
    const cx = W / 2, cy = 26, r = 24;
    // Pin: disc and a short point, white edge, colour inside.
    g.beginPath();
    g.moveTo(cx - 12, cy + 21);
    g.lineTo(cx, H - 2);
    g.lineTo(cx + 12, cy + 21);
    g.arc(cx, cy, r, Math.PI * 0.33, Math.PI * 0.67, true);
    g.closePath();
    g.fillStyle = colour;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = hex(Rome.palette.iconGlyph);
    g.stroke();
    // A shape on the 24 grid, its middle at (x, y).
    const put = (path, x, y, s, fill) => {
      g.save();
      g.translate(x - 12 * s, y - 12 * s);
      g.scale(s, s);
      g.fillStyle = hex(fill);
      g.fill(new Path2D(path), 'evenodd');
      g.restore();
    };
    if (read) {
      put(STEM, cx - 1.5, cy + 2.5, 1.55, Rome.palette.iconGlyph);
      put(GLYPHS[key], cx + 4, cy - 12.2, 1, Rome.palette.iconGoldLight);
    } else put(GLYPHS[key], cx, cy, 1.35, Rome.palette.iconGlyph);
    cache.set(name, cv);
    return cv;
  }

  /** The pin colour of a use, as a CSS colour. */
  function colour(use) {
    const key = known(use);
    return hex(Rome.palette['icon' + key[0].toUpperCase() + key.slice(1)]);
  }

  const urls = new Map();
  /** The bare glyph of a use, white, or the emblem of a game in its colours, as a small image address. */
  function glyphUrl(use) {
    const key = known(use);
    if (urls.has(key)) return urls.get(key);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const g = cv.getContext('2d');
    if (Rome.emblems.has(key)) Rome.emblems.paint(g, key, 24, 24, 58);
    else {
      g.scale(2, 2);
      g.fillStyle = hex(Rome.palette.iconGlyph);
      g.fill(new Path2D(GLYPHS[key]), 'evenodd');
    }
    const url = cv.toDataURL();
    urls.set(key, url);
    return url;
  }

  /** A canvas holding the medallion of a game, for the stand at its entrance (render/gamestand.js). */
  function medal(key) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    Rome.emblems.medallion(cv.getContext('2d'), key, 128, 128, 127);
    return cv;
  }

  /** What an icon stands for, in words. One without a name of its own is called by its key. */
  const title = (use) => TITLES[use] || use[0].toUpperCase() + use.slice(1);

  Rome.icons = { sprite, colour, glyphUrl, medal, title, width, W, H, uses: Object.keys(GLYPHS) };
})(window.Rome);

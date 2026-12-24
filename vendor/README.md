# vendor

`three.min.js` is three.js r187 (MIT) bundled into one classic script that sets
the global `THREE`. three.js only ships ES modules, and browsers refuse to load
modules from `file://`, so the game uses this single-file build instead.

To update it (only needed when changing the three.js version):

```bash
npm i three@<version> esbuild
npx esbuild node_modules/three/build/three.module.js --bundle --format=iife \
  --global-name=THREE --minify --outfile=vendor/three.min.js
```

This is the only step in the project that needs Node, and its output is
committed.

`cinzel.css` is the font Cinzel Medium (SIL Open Font License, `cinzel.LICENSE`),
used for the Latin speech bubbles. It holds only capitals, digits and
punctuation, inside the CSS as base64 so that it loads from `file://`. Made from
the npm package `@fontsource/cinzel` with fonttools' `pyftsubset`.

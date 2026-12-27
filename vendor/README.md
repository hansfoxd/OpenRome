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

`eb-garamond-greek.css` is the font EB Garamond Medium (SIL Open Font License,
`eb-garamond.LICENSE`), used for what is said in Greek, which Cinzel cannot
write. It holds only the 24 Greek capitals, in the same way. Made from the npm
package `@fontsource/eb-garamond` (`files/eb-garamond-greek-500-normal.woff2`)
with `pyftsubset --unicodes=U+0391-03A9`.

`eb-garamond.css` is EB Garamond Medium and Medium Italic, the Latin letters, for
the bar at the foot of the view. The files are
`eb-garamond-latin-500-normal.woff2` and `-italic` of the same package, whole.

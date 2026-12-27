# What the licence covers

The code of OpenRome is under the MIT licence (`LICENSE`), copyright hansfoxd. That includes the 3D models, which are built by the
scripts in `models/`, and the textures drawn by the scripts in `tools/textures/`.

The things below come from others or have terms of their own. The MIT licence does not cover them.

| What | Where | Terms |
| --- | --- | --- |
| three.js | `vendor/three.min.js` | MIT, `vendor/three.LICENSE` |
| The font Cinzel | `vendor/cinzel.css` | SIL Open Font License 1.1, `vendor/cinzel.LICENSE` |
| The font EB Garamond, its Latin letters | `vendor/eb-garamond.css` | SIL Open Font License 1.1, `vendor/eb-garamond.LICENSE` |
| The font EB Garamond, its Greek capitals | `vendor/eb-garamond-greek.css` | SIL Open Font License 1.1, `vendor/eb-garamond.LICENSE` |
| Recorded sounds (Freesound, Kenney, SFX Kit) | `data/sounds/*.js`, `data/Audio/` | CC0 1.0. Everyone is named in `data/sounds/CREDITS.md` |
| Backgrounds such as the market, the marching soldiers and the baths, and the voices of the people | `data/sounds/made/` | Made with AI: the sound tool of ChatGPT. [OpenAI's terms](https://openai.com/policies/terms-of-use/) apply. The list is in `data/sounds/CREDITS.md` |
| The music: "Porticoes", the second piece of the walk, "Ambush in the Subura" and "Gates of Rome" | `data/sounds/music.js`, `music2.js`, `ambush.js` and `gates.js` beside it | Made with AI: ChatGPT. [OpenAI's terms](https://openai.com/policies/terms-of-use/) apply; see `data/sounds/CREDITS.md` |
| The drawings that people are painted with | `data/skins.js`, `tools/skins/` | Made with AI: the picture tool of ChatGPT. [OpenAI's terms](https://openai.com/policies/terms-of-use/) apply |
| The cord and the icons of the bar at the foot of the view | `src/ui/bar-cord.webp`, `src/ui/baricons.js`, `tools/bar/` | Made with AI: the picture tool of ChatGPT. [OpenAI's terms](https://openai.com/policies/terms-of-use/) apply |
| The weather on walls and terraces: fallen plaster, stains, brushwork, stone courses | `tools/textures/wear/`, and packed in `data/textures.js` | Made with AI: the picture tool of ChatGPT. [OpenAI's terms](https://openai.com/policies/terms-of-use/) apply |
| Paintings | `data/paintings/` | Public domain or CC0, from Wikimedia Commons. The source and terms of each are in `data/city/paintings.js` |
| Photographs of the monuments | `data/photos/` | From Wikimedia Commons, scaled down: public domain, CC0, CC BY, CC BY-SA or CC SA. The author, the licence and the page of each are in `data/history.js`, and are shown under it in the game. Each stays under its own licence |
| Ten surface textures from [ambientCG](https://ambientcg.com) | `tools/textures/ambientcg/`, and packed in `data/textures.js` | CC0 1.0 |
| The brick texture | `data/new_brick.webp`, `data/new_brick_flat.webp`, and packed in `data/textures.js` | Generated with Google's AI. [Google's terms](https://policies.google.com/terms) apply |
| The street behind the start and loading screens | `src/ui/loading-loop.webm`, `src/ui/loading-still.webp` | Drawn by the game itself from its own models. The licence of the game applies |
| Map data from OpenStreetMap | parts of `data/city/`, see below | Open Database License (ODbL) 1.0 |
| Heights from the Copernicus DEM | `data/city/terrain.js`, `data/horizon.js`, `data/country.js` | The Copernicus notice below |

## Map data

Contains information from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, partly by way of
Overture Maps, which is made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
It was used for the banks of the Tiber and its island, to take modern buildings out of the heights, and to place remains, streets and
ancient sites. The plan in `data/city/` that is built on it is offered under the same licence: if you pass on a changed version of that
data, share it under the ODbL and keep this credit. `data/city/sources.js` (src-0002) says what was taken.

## Heights

Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by
the European Union and ESA; all rights reserved. The heights were changed here towards the ancient ground. The organisations in charge
of the Copernicus programme are not liable for any use of them.

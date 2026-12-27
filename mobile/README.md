# The city on a phone or a tablet

The game's `index.html` sends phones and tablets here, as they have not the memory to build the city as the game does; `?full` at the end of
its address keeps them there. One walks or flies with two thumbs, sees where one looks on a compass, reads the names of the landmarks, and
travels by the map. There are people in the streets (they can be switched off), sound, music, any hour of the day and four kinds of weather,
smoke, fountains, birds, the writing on the walls with its English, words of one's own on them (switched on in the options), and a card about each landmark, with its grade, its history and photos of what is left. Ordinary houses, shops and stores near by say what they are too, with the history of their kind. The rooms are furnished and have people in them, doors open and shut, the city can be coloured by how
sure each part is, and the game's guided tours play here. There are no animals or carts in the streets, no processions, talk, shops to buy in, flats upstairs or editors: a word of welcome says that the
full game is played on a computer. The tap that closes it also fills the screen and turns it on its side, where the browser can; where it cannot, whoever holds the device upright is asked to turn it.

It draws what the game's own generators made, packed beforehand:

    node tools/mobile/pack.js

writes `mobile/data/` (about 175 MB before base64, in some three minutes; of it a phone loads what is near). It is not kept in git:
`.github/workflows/site.yml` packs it whenever the site is built, so the phone page always shows the same city as the game. To try it here, pack
it yourself; until then the page sends a computer on to the game, and asks a phone to come back later. Packing needs playwright and a browser.

- `tiles.js` loads and unpacks the tiles and chooses how much detail each gets
- `shaders.js` draws them, with the shadows, the sky, the city too far away to be drawn piece by piece, and the land round it. The haze of the
  streets is the page's own, a cheaper one; that of the view from the air, the open country and the hills are the game's
- `life.js` is what moves and sounds: it feeds the game's own crowd, smoke, birds, rain, writing and sound with what was packed of each tile
- `things.js` is what stands in the city in many places: the objects placed by hand, the doors, what hangs and grows at the windows, and who is in the baths and taverns.
  It feeds the game's own files for these. What stands in a room comes with the tiles, for the rooms one is near
- `tours.js` and `tours.css` are the guided tours: the game's own (`data/city/tours.js`, `src/tours/`), loaded when their list is opened first, with buttons for thumbs. A stop up in a flat is passed over
- `map.js` is the map
- `graffiti.js` opens the form for writing on a wall, from the options; the rest of that is the game's
- `panels.js` is what is said in words: the start, the names, the cards and the options
- `city.js` is the player, the thumbs and the frame. Until both thumbs were down at once the stick also steers and one cannot look up into nothing but sky, for whoever tries
  it with one finger

The page loads the game's own files for the player, the walls, the sky and all that moves and sounds (the list is at the end of `index.html`),
so these are the same here as there. An inline script there stands in for the parts of the game that they ask for and this page leaves out. Detail follows the frame rate; `?detail=1.5`
fixes it, and `?x=60&z=60&y=40&yaw=-0.8&pitch=0` (metres, radians) with or without `&walk` starts elsewhere; `?time=20.5` and `?weather=rain` as in the game.

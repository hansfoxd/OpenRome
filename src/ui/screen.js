/**
 * Who has the screen: the city walk, or one of the modes that take it over (the games, the dice, the Ides of March, the guided tours, the
 * paintings, the photo mode). There is one holder at a time. A mode takes the screen when it opens and gives it back when it leaves:
 *
 *     this.give = Rome.screen.take(game, 'tours', ['Travel', 'Speech']);   // these systems of the walk rest too
 *     this.give();                                                         // and go on as they were
 *
 * What belongs to the walk alone (pins, prompts, coins, keys) asks `Rome.ui.gamesOpen(game)` (ui/gamesgate.js), which is true only while
 * nobody holds the screen and no panel is in use. So a new mode needs nothing done in any of them.
 */
(function (Rome) {
  'use strict';

  const ALWAYS = ['Crosshair', 'Markers']; // no mode has a use for them

  const screen = (Rome.screen = {
    /** The name of the mode that has the screen, or null while it is the walk's. */
    holder: null,
    _give: null,

    /** Gives the screen to the mode `name`; the systems of the walk named in `rest` stand still until the function it returns is called. */
    take(game, name, rest = []) {
      if (screen.holder) throw new Error(name + ' cannot open while ' + screen.holder + ' has the screen.');
      const quiet = ALWAYS.concat(rest), was = [];
      for (const s of game.world.systems) if (quiet.includes(s.name)) { was.push([s, s.enabled]); s.enabled = false; }
      const give = () => {
        for (const [s, on] of was.splice(0)) { if (on === undefined) delete s.enabled; else s.enabled = on; }
        if (screen._give === give) screen.holder = screen._give = null;
      };
      screen.holder = name;
      return (screen._give = give);
    },

    /** Opens a mode by `enter`; if it fails on the way in, the screen is the walk's again. For the gates (ui/gamesgate.js and the others). */
    open(enter) {
      try { enter(); } catch (e) { if (screen._give) screen._give(); throw e; }
    },
  });
})(window.Rome);

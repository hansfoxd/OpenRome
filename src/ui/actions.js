/**
 * The button of what one can do here (ecs/systems/actions.js): play a game, see a painting, open a door. It hangs under the icon or on
 * the door, and works by the left button of the mouse, or by the keys of `use` (E, Enter), both drawn on it. While the mouse is captured a click
 * does it wherever the crosshair is; a free mouse clicks the button or the icon, as beside them a click captures the mouse. What takes a moment to load says so, and what fails says why for a while.
 */
(function (Rome) {
  'use strict';

  const EDGE = 14; // px between the button and the sides of the view
  const GAP = 3; // px under the icon
  const TOP = 60, FOOT = 70, WAIT = 170; // px kept free over it, for the notices, and under it, more of them where it waits, for the lines at the foot of the view
  const SORRY = 4000; // ms an error stays up

  const MOUSE = '<svg viewBox="0 0 14 18" role="img" aria-label="Left click"><path class="left" d="M7 1A6 6 0 0 0 1 7V8H7z"/><path d="M7 1a6 6 0 0 1 6 6v4a6 6 0 0 1-12 0V7a6 6 0 0 1 6-6zM7 1v7M1 8h12"/></svg>'; // its left button filled

  const style = document.createElement('style');
  style.textContent = '#action{position:fixed;left:0;top:0;z-index:3;display:flex;align-items:center;gap:12px;box-sizing:border-box;height:54px;padding:4px 12px 5px 14px;white-space:nowrap;text-align:left;border:2px solid #e9b44a;border-radius:9px;background:linear-gradient(#8f2430,#5a121c);box-shadow:0 3px 10px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,230,163,.45);cursor:pointer;will-change:transform}#action[hidden]{display:none}' // under the crosshair (game.css), which is the cursor while the mouse is captured
    + '#action b{display:block;font:600 19px/22px Cinzel,Georgia,serif;letter-spacing:.06em;color:#ffe6a3}#action small{display:block;overflow:hidden;max-width:min(460px,70vw);text-overflow:ellipsis;font:13px/17px Georgia,serif;color:#f4ecd8}'
    + '#action .keys{display:flex;align-items:center;gap:4px}#action kbd{padding:3px 7px;font-size:16px;line-height:20px;color:#231d12;background:#e9b44a;border-radius:5px;box-shadow:0 2px 0 rgba(0,0,0,.45)}#action svg{display:block;width:16px;height:20px;fill:none;stroke:currentColor;stroke-width:1.5}#action .left{fill:currentColor;stroke:none}'
    + '#action:hover,#action.aimed{border-color:#fff6dc;background:linear-gradient(#c23a45,#861c29);box-shadow:0 0 0 3px rgba(255,230,163,.35),0 4px 14px rgba(0,0,0,.55)}#action:active{filter:brightness(.85)}'
    + '#action.small{height:34px;gap:10px;padding:2px 8px 3px 12px;border:1px solid rgba(241,217,138,.6);border-radius:6px;background:rgba(30,22,14,.82);box-shadow:none}#action.small b{display:none}#action.small small{font-size:15px}#action.small kbd{padding:2px 6px}#action.small:hover,#action.small.aimed{border-color:#fff6dc;background:rgba(74,50,28,.92)}'
    + '#action.calm{height:26px;gap:8px;padding:1px 5px 2px 9px;border:0;border-radius:5px;background:rgba(30,22,14,.62);box-shadow:none}#action.calm span:first-child{display:flex;align-items:baseline;gap:7px}#action.calm b{font:500 15px/20px var(--book,Georgia,serif);letter-spacing:0;color:#f4ecd8}#action.calm small{font:italic 14px/20px var(--book,Georgia,serif);opacity:.8}#action.calm small:empty,#action.calm kbd+kbd{display:none}#action.calm kbd{padding:0 5px;font-size:12px;line-height:17px;box-shadow:none}#action.calm:hover,#action.calm.aimed{background:rgba(74,50,28,.85)}'
    + '#action.busy{cursor:progress}#action.idle{cursor:default}#action.busy kbd,#action.failed kbd,#action.idle kbd{display:none}@media (hover:none) and (pointer:coarse){#action kbd{display:none}}'; // a finger taps the button
  document.head.appendChild(style);

  const box = document.createElement('button');
  box.id = 'action'; box.type = 'button'; box.tabIndex = -1; box.hidden = true;
  box.innerHTML = '<span><b></b><small></small></span><span class="keys"><kbd>' + Rome.keys.label('use') + '</kbd><kbd>' + MOUSE + '</kbd></span>';
  document.body.appendChild(box);
  const [verb, line] = box.querySelectorAll('b, small'), sign = box.querySelector('kbd');
  const flies = () => { const g = Rome.game; return !!g && !!g.player && g.world.get(g.player, 'PlayerControlled').flying; }; // there E goes up, and Enter is left

  let now = null; // the action the button is for
  let held = null; // what is being opened, or has failed: { verb, line } instead of the action
  let until = 0; // when an error goes

  function face(f) {
    verb.textContent = f.verb;
    line.textContent = f.line;
    box.title = held && until ? f.line : '';
    box.classList.toggle('small', !!f.small);
    box.classList.toggle('calm', !!f.calm);
    box.classList.toggle('idle', !!f.idle);
    box.classList.toggle('busy', !!held && !until);
    box.classList.toggle('failed', !!until);
  }

  /**
   * Shows the button for an action, or none. Called in every frame. `at` is the point of the view, in pixels, that it hangs from; outside
   * the view, or without one, the button waits at the edge. `tall` is the height of the icon over that point, in pixels, and `beside` how
   * far to the right of it the button begins, or to the left where the view ends.
   */
  Rome.ui.showAction = function (action, at, tall, beside) {
    if (until && Date.now() >= until) { until = 0; held = null; }
    now = action;
    const f = held || action, key = f ? [f.verb, f.line, f.small, f.calm, f.idle, until].join('|') : '';
    box.hidden = !f || !Rome.ui.gamesOpen(Rome.game);
    if (box.hidden) return;
    if (box._key !== key) { box._key = key; face(f); }
    const k = flies() ? 'Enter' : Rome.keys.label('use');
    if (sign.textContent !== k) sign.textContent = k;
    const W = window.innerWidth, H = window.innerHeight, w = box.offsetWidth, h = box.offsetHeight;
    const foot = parseFloat(document.body.style.getPropertyValue('--foot')) || 0, low = Math.max(0, H - foot - (at ? FOOT : WAIT) - h);
    const side = at && beside ? (at[0] + beside + w > W - EDGE ? at[0] - beside - w : at[0] + beside) : (at ? at[0] : W / 2) - w / 2;
    const x = Math.max(EDGE, Math.min(W - w - EDGE, side)), y = at ? Math.max(Math.min(TOP, low), Math.min(low, at[1] + (beside ? -h / 2 : GAP))) : low;
    box.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    box._icon = at && tall ? { x: at[0], y: at[1] - tall / 2, r: tall / 2 } : null;
    const onButton = Math.abs(W / 2 - x - w / 2) < w / 2 && Math.abs(H / 2 - y - h / 2) < h / 2;
    box.classList.toggle('aimed', Rome.game.input.locked && !f.idle && (onButton || onIcon(W / 2, H / 2)));
  };

  /** (x, y) of the window is on the icon over the button. */
  const onIcon = (x, y) => { const i = box._icon; return !!i && Math.abs(x - i.x) < i.r && Math.abs(y - i.y) < i.r; };

  /** The button is on the screen and can be pressed. */
  const ready = () => !!now && !now.idle && !held && box.getClientRects().length > 0 && Rome.ui.gamesOpen(Rome.game);

  /** The middle of the view is on what a click would do now: on the thing itself (`aimed`), its icon or the button. */
  Rome.ui.onAction = () => ready() && (!!now.aimed || box.classList.contains('aimed'));

  /** Does an action, and says on the button that it loads, or why it failed. Also for what is opened from a menu or by a key of its own. */
  Rome.ui.act = function (action) {
    if (held && !until) return;
    const job = action.open();
    if (!job || !job.then) return;
    held = { verb: 'Opening\u2026', line: action.line };
    until = 0;
    job.then(() => { held = null; }, (err) => {
      console.error(err);
      held = { verb: 'It did not open', line: err.message };
      until = Date.now() + SORRY;
    });
  };

  box.addEventListener('mousedown', (e) => e.preventDefault()); // it never takes the keyboard
  box.addEventListener('click', () => { if (ready()) Rome.ui.act(now); });
  // What the button said when the mouse went down is what is done: the hand moves a little before it lets go.
  let pressed = null; // the id of that action
  window.addEventListener('mousedown', (e) => {
    const g = Rome.game;
    pressed = !e.button && !!g && !!g.input && ready() && (g.input.locked || (e.target === g.canvas && onIcon(e.clientX, e.clientY))) ? now.id : null;
  }, true);
  window.addEventListener('click', (e) => {
    const id = pressed;
    if (e.button) return;
    pressed = null;
    if (!id || e.target === box) return; // the button hears of a click on itself
    e.preventDefault(); e.stopImmediatePropagation();
    if (ready() && now.id === id) Rome.ui.act(now);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (!Rome.keys.is(e, 'use') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || Rome.Input.typing(e) || !ready() || (flies() && Rome.keys.is(e, 'rise'))) return; // Shift may be held for running
    e.preventDefault();
    Rome.ui.act(now);
  });
})(window.Rome);

/** The line at the foot of the view that says which door V opens or shuts (ecs/systems/doors.js). It has the look of the prompts of the games (gamesgate.js) and stands over them. */
(function (Rome) {
  'use strict';

  const style = document.createElement('style');
  style.textContent = '#door-prompt{bottom:calc(122px + var(--foot,0px))}';
  document.head.appendChild(style);
  const box = document.createElement('div');
  box.id = 'door-prompt'; box.className = 'games-gate'; box.hidden = true;
  document.body.appendChild(box);

  function line(near) {
    const { d, open, blocked } = near, what = d.noun === 'door' && d.leaves > 1 && d.kind === 'landmarks' ? 'doors' : d.noun, it = what === 'doors' ? 'them' : 'it';
    if (blocked) return 'Step out of the doorway to shut ' + it;
    return 'Press <kbd>V</kbd> to ' + (open ? 'shut' : 'open') + ' the ' + what + ' of ' + d.of;
  }

  setInterval(() => {
    const doors = Rome.game && Rome.game.doors, near = doors && doors.near;
    const html = near ? line(near) : '';
    box.hidden = !near;
    if (near && box._html !== html) box.innerHTML = box._html = html;
  }, 100);
})(window.Rome);

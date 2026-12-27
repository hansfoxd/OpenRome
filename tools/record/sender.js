/**
 * Sender: a worker that sends the frames to the recorder. The browser holds on to what was sent until it clears its memory, which with 12 MB a
 * frame has to be often. Here that takes no time, as there is nothing else in the memory of a worker; in the page it would mean the whole city.
 */
'use strict';
const OFTEN = 8; // frames between two clearings
let sent = 0;

onmessage = async ({ data: { n, bytes } }) => {
  let failed = null;
  try {
    const r = await fetch('frame?n=' + n, { method: 'POST', body: bytes }), said = await r.text();
    if (!r.ok) failed = said || 'the recorder has stopped';
  } catch (err) { failed = 'the recorder has stopped'; }
  if (++sent % OFTEN === 0 && self.gc) self.gc(); // Chrome is started with --expose-gc
  postMessage({ n, bytes, failed }, [bytes.buffer]);
};

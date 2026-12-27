/**
 * Frames: takes finished frames off the graphics card and sends them away. The card turns them into the colours of a video first (NV12, BT.709,
 * the range of television), which is less than half as much to carry as plain pixels. A frame is fetched a few frames after it was drawn, so
 * that nobody waits for the card.
 */
(function (global) {
  'use strict';

  const DEEP = 3; // frames on their way off the card
  const SENDING = 4; // and to the encoder

  const VERTEX = '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }';
  // Four bytes of the video in each pixel: first all the brightness, below it the colour, one pair for two by two pixels, which sits on the left one of them.
  const FRAGMENT = `#version 300 es
    precision highp float;
    uniform highp sampler2D frame;
    uniform ivec2 size;
    out vec4 bytes;
    const vec3 WEIGHT = vec3(0.2126, 0.7152, 0.0722);
    vec3 at(int x, int y) { return texelFetch(frame, ivec2(clamp(x, 0, size.x - 1), y), 0).rgb; }
    float light(int x, int y) { return (16.0 + 219.0 * dot(at(x, y), WEIGHT)) / 255.0; }
    vec2 colour(int x, int y) {
      vec3 c = 0.125 * (at(x - 1, y) + at(x - 1, y + 1) + at(x + 1, y) + at(x + 1, y + 1)) + 0.25 * (at(x, y) + at(x, y + 1));
      float l = dot(c, WEIGHT);
      return (128.0 + 224.0 * vec2((c.b - l) / 1.8556, (c.r - l) / 1.5748)) / 255.0;
    }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      int x = p.x * 4;
      if (p.y < size.y) bytes = vec4(light(x, p.y), light(x + 1, p.y), light(x + 2, p.y), light(x + 3, p.y));
      else { int y = (p.y - size.y) * 2; bytes = vec4(colour(x, y), colour(x + 2, y)); }
    }`;

  class Frames {
    /** `send(number, bytes)` is called for each frame, in order, and gives a promise of the bytes back, to be filled again. */
    constructor(width, height, send) {
      this.send = send;
      this.size = [width / 4, (height * 3) / 2];
      const gl = (this.gl = document.createElement('canvas').getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }));
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(program, s);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.uniform2i(gl.getUniformLocation(program, 'size'), width, height);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k + '_FILTER'], gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, ...this.size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING));
      gl.viewport(0, 0, ...this.size);
      this.bytes = (width * height * 3) / 2;
      this.free = Array.from({ length: DEEP }, () => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, this.bytes, gl.STREAM_READ);
        return b;
      });
      this.taken = []; // { n, buffer, fence }
      this.room = []; // for frames in the memory of the page, used again
      this.sending = new Set();
      this.n = 0;
      this.failed = null;
    }

    /** What the graphics card calls itself. */
    get card() { const gl = this.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); }

    /** Takes the frame on `canvas`. */
    async add(canvas) {
      if (!this.free.length) await this._fetch();
      const gl = this.gl, buffer = this.free.pop();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.readPixels(0, 0, ...this.size, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      this.taken.push({ n: this.n++, buffer, fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
      gl.flush();
    }

    /** Fetches the oldest frame from the card and sends it on. */
    async _fetch() {
      const gl = this.gl, { n, buffer, fence } = this.taken.shift(), bytes = this.room.pop() || new Uint8Array(this.bytes);
      while (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((res) => setTimeout(res, 0));
      gl.deleteSync(fence);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
      this.free.push(buffer);
      while (this.sending.size >= SENDING) await Promise.race(this.sending);
      if (this.failed) throw this.failed;
      const p = this.send(n, bytes).then((back) => { this.room.push(back); }, (err) => { this.failed = err; }).then(() => { this.sending.delete(p); });
      this.sending.add(p);
    }

    async finish() {
      while (this.taken.length) await this._fetch();
      await Promise.all(this.sending);
      if (this.failed) throw this.failed;
    }
  }

  global.Frames = Frames;
})(window);

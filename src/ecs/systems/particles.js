/** Keeps the particle field (render/particles.js) in step with the view: once a frame, after the camera has moved. */
(function (Rome) {
  'use strict';

  class ParticleSystem {
    constructor(particles, render) {
      this.name = 'Particles';
      this.order = Rome.SystemOrder.Particles;
      this.particles = particles;
      this.render = render;
    }

    update() {
      this.particles.frame(this.render.camera, this.render.renderer, this.render.openness);
    }
  }

  Rome.systems.ParticleSystem = ParticleSystem;
})(window.Rome);

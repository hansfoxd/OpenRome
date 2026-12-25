/**
 * A small entity-component-system.
 *
 *   Entities    are numbers.
 *   Components  are plain data objects, stored per component name. They hold
 *               no logic. Their shapes are listed in ecs/components.js.
 *   Systems     hold all logic. Each has a `name`, an `order` and
 *               `update(dt, world)`, and receives its services through its
 *               constructor. Order values live in ecs/systems/order.js.
 */
(function (Rome) {
  'use strict';

  class World {
    constructor() {
      this._next = 1;
      this._stores = new Map();
      this._removeHooks = new Map();
      this._changes = new Map();
      this.systems = [];
    }

    _changed(name) { this._changes.set(name, (this._changes.get(name) || 0) + 1); }

    /** How often a component of that name has come or gone. A system that keeps a list of them makes it again when this has changed. */
    changes(name) { return this._changes.get(name) || 0; }

    _store(name) {
      let s = this._stores.get(name);
      if (!s) this._stores.set(name, (s = new Map()));
      return s;
    }

    /** create({ Transform: {...}, Velocity: {...} }) returns the entity id. */
    create(components) {
      const id = this._next++;
      for (const name in components) {
        this._store(name).set(id, components[name]);
        this._changed(name);
      }
      return id;
    }

    add(id, name, data) {
      this._store(name).set(id, data);
      this._changed(name);
      return data;
    }

    get(id, name) {
      const s = this._stores.get(name);
      return s ? s.get(id) : undefined;
    }

    remove(id, name) {
      const s = this._stores.get(name);
      if (!s || !s.has(id)) return;
      const hook = this._removeHooks.get(name);
      if (hook) hook(s.get(id), id);
      s.delete(id);
      this._changed(name);
    }

    destroy(id) {
      for (const name of this._stores.keys()) this.remove(id, name);
    }

    /** Called with (component, id) whenever a component of that name is removed. */
    onRemove(name, fn) {
      this._removeHooks.set(name, fn);
    }

    count(name) {
      const s = this._stores.get(name);
      return s ? s.size : 0;
    }

    /**
     * Calls fn(id, a, b, ...) for every entity that has all the named
     * components. Iterates the smallest store.
     */
    each(names, fn) {
      const stores = names.map((n) => this._store(n));
      let smallest = stores[0];
      for (const s of stores) if (s.size < smallest.size) smallest = s;
      const args = new Array(names.length + 1);
      outer: for (const id of smallest.keys()) {
        args[0] = id;
        for (let i = 0; i < stores.length; i++) {
          const c = stores[i].get(id);
          if (c === undefined) continue outer;
          args[i + 1] = c;
        }
        fn.apply(null, args);
      }
    }

    /** First entity with all the named components, as [id, a, b, ...]. */
    first(names) {
      let found = null;
      this.each(names, function () {
        if (!found) found = Array.prototype.slice.call(arguments);
      });
      return found;
    }

    addSystem(system) {
      this.systems.push(system);
      this.systems.sort((a, b) => a.order - b.order);
      return system;
    }

    /** Takes a system out again; one that is not there is no matter (a mode that failed while it opened). */
    removeSystem(system) {
      const i = this.systems.indexOf(system);
      if (i >= 0) this.systems.splice(i, 1);
    }

    update(dt) {
      for (const s of this.systems) {
        if (s.enabled !== false) s.update(dt, this);
      }
    }
  }

  Rome.World = World;
})(window.Rome);

/** Single source of truth for system execution order. Leave gaps. */
(function (Rome) {
  'use strict';

  Rome.SystemOrder = {
    PlayerInput: 100,
    RoadEdit: 120,
    BuildEdit: 125,
    FillEdit: 127,
    FillOverrideEdit: 128,
    AreaEdit: 129,
    PaintEdit: 130,
    PropEdit: 131,
    TerrainEdit: 132,
    RecordEdit: 135,
    PlayerBody: 220,
    GroundSnap: 250,
    RegionTrack: 260,
    Travel: 290,
    MaxRender: 295,
    ChunkStreaming: 300,
    Velarium: 305,
    Interiors: 310,
    Doors: 315,
    Camera: 700,
    Props: 702,
    LivedIn: 704,
    Writing: 703,
    Sky: 705,
    Lamplight: 710,
    Loose: 715,
    Particles: 720,
    Crowd: 725,
    Boats: 726,
    Markers: 728,
    Entrances: 729,
    Audio: 730,
    Paintings: 731,
    Crosshair: 750,
    Speech: 755,
    UserMarks: 757,
    TravelMark: 758,
    ProvenanceOverlay: 850,
    RenderSync: 900,
  };

  Rome.systems = {};
})(window.Rome);

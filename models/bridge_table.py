"""One row per bridge of the Tiber standing in AD 211.
`pos` is the middle of the river crossing (world metres, the plan's river outline), `heading` the compass bearing of the
model's +Y end. Spans, piers, widths and levels are estimates unless the row's note names a source.
Levels are metres above the river bed (the bed is 3.0 under the water of 6.0, so water = 3.0, bank tops about 6.2).
"""
BRIDGES = {
    'lm-0064_pons_aelius': dict(
        id='lm-0064', kind='arch', name='Pons Aelius', width=10.9, pos=(-1515.5, -1013.0), heading=180,
        spans=[8, 11, 18.4, 18.4, 18.4, 11, 8], piers=5.2, spring=3.0, ratios=[.28, .28, .3, .3, .3, .28, .28],
        grade=0.14, endN=8.9, endS=7.5),
    'lm-0065_pons_neronianus': dict(
        id='lm-0065', kind='arch', name='Pons Neronianus', width=8.5, pos=(-1683.7, -928.0), heading=132,
        spans=[14, 16, 18, 16, 14], piers=4.4, spring=3.0, ratios=[.3] * 5, grade=0.14, endN=6.8, endS=7.1),
    'lm-0066_pons_agrippae': dict(
        id='lm-0066', kind='arch', name='Pons Agrippae', width=7.5, pos=(-1287.0, -105.0), heading=44,
        spans=[12, 14, 16, 14, 12], piers=3.6, spring=3.0, ratios=[.3] * 5, grade=0.14, endN=6.5, endS=6.5),
    'lm-0067_pons_fabricius': dict(
        id='lm-0067', kind='arch', name='Pons Fabricius', width=5.5, pos=(-561.1, 164.8), heading=26,
        spans=[24.2, 24.2], piers=4.4, spring=2.5, ratios=[.23, .23], grade=0.12, endN=7.2, endS=7.3),
    'lm-0068_pons_cestius': dict(
        id='lm-0068', kind='arch', name='Pons Cestius', width=8.2, pos=(-654.7, 275.5), heading=8,
        spans=[7.5, 27, 7.5], piers=3.4, spring=3.0, ratios=[.35, .2, .35], grade=0.12, endN=6.9, endS=6.8),
    'lm-0069_pons_aemilius': dict(
        id='lm-0069', kind='arch', name='Pons Aemilius', width=8.0, pos=(-423.4, 425.5), heading=70,
        spans=[14, 18, 22, 18, 14], piers=4.6, spring=3.0, ratios=[.3] * 5, grade=0.14, endN=7.4, endS=6.5),
    'lm-0070_pons_sublicius': dict(
        id='lm-0070', kind='timber', name='Pons Sublicius', width=6.0, pos=(-408.5, 515.0), heading=88,
        length=104.0, bent=6.0, deck=7.0, piles=5, endN=6.3, endS=6.3),
    'lm-0114_pons_campus_martius_north': dict(
        id='lm-0114', kind='arch', name='Inferred bridge, north Campus Martius', width=7.5, pos=(-983.1, -1183.4), heading=130,
        spans=[14, 18, 14], piers=3.6, spring=3.0, ratios=[.26] * 3, grade=0.14, endN=6.7, endS=5.6),
}

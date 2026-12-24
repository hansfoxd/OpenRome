/**
 * Shapes of props (world/propkit.js): ready-made groups, made of the other props, for a yard, a street corner or a room. A group is
 * one prop: one geometry, moved and turned as a whole. Each line: [prop, x, z, heading in degrees, size, height], the front to -Z.
 */
(function (Rome) {
  'use strict';

  /** Prop `key` as part of the shape `s`, turned as a placed one is (render/props.js, `_place`). */
  function put(s, how, [key, x, z, deg, size, y]) {
    const mb = s.mb, from = mb.count * 3, k = size || 1, a = ((deg || 0) * Math.PI) / 180, c = Math.cos(a) * k, n = Math.sin(a) * k;
    Rome.propkit.draw(mb, key, 0, how);
    const p = mb.pos;
    for (let i = from; i < mb.count * 3; i += 3) {
      const u = p[i], v = p[i + 2];
      p[i] = u * c - v * n + x; p[i + 1] = p[i + 1] * k + (y || 0); p[i + 2] = u * n + v * c + z;
    }
  }

  const SETS = {
    // ---------------------------------------------------------------- stalls
    set_fruit: [['awning', 0, 0.2], ['table_fruit', 0, 0.1], ['basket_greens', -1.25, -0.25], ['basket_fruit', 1.2, -0.1], ['basket_fruit', 1.2, 0.5, 40], ['crate_open', -0.35, -0.75, 8], ['crate_open', 0.6, -0.8, -6], ['scales', -1.35, 0.75, 20, 0.9]],
    set_fish: [['awning', 0, 0.2], ['table_fish', 0, 0.1], ['basket_fish', 1.2, -0.2], ['basket_fish', 0.75, -0.7, 60], ['fish_sauce_jars', -0.85, -0.75], ['barrel', -1.3, 0.35], ['chopping_block', 1.25, 0.6]],
    set_butcher: [['awning', 0, 0.3], ['table_meat', 0, -0.2], ['meat_rack', 0, 0.85], ['chopping_block', 1.35, 0.1], ['basket', -1.25, -0.3], ['dog', 1.1, -1, 60]],
    set_cloth: [['awning', 0, 0.2], ['table_cloth', 0, 0.1], ['bales', -0.2, 1.05], ['cushions', 1.25, -0.4, 20], ['mats', -1.3, -0.1, 0, 0.8]],
    set_pots: [['awning', 0, 0.2], ['table_pots', 0, 0.1], ['red_ware', -1.25, 0.1], ['water_jars', 1.4, 0.3], ['amphora_oil', -0.6, -0.75], ['refuse_jar', 0.1, -0.8], ['table_lamps', 0, 1.05, 180]],
    set_flowers: [['garlands_table', 0, 0.2], ['flower_pots', -0.75, -0.75], ['flower_pots', 0.65, -0.8, 170], ['potted_laurel', -1.6, 0.3], ['potted_laurel', 1.6, 0.3, 50], ['citron_pot', 0, 1.1]],
    set_wine: [['wine_table', 0, 0], ['barrel_pile', -1.8, 0.8], ['amphora_group', 1.5, 0.6], ['amphora_stack', 1.5, 1.4, 5], ['wine_mixer', 1.4, -0.3], ['stool', -0.6, -0.8, 20], ['stool', 0.4, -0.85, -15]],
    set_cookshop: [['counter', 0, 0], ['cauldron', 1.3, -0.1], ['water_heater', -1.3, 0.1], ['jar_bracket', 0, 1.7], ['wood_pile', 1.9, 1.3, 90, 0.6], ['stool', -0.8, -1.1], ['stool', 0.3, -1.15, 30]],
    set_books: [['book_stall', 0, 0.5], ['scroll_box', -1.2, -0.1], ['scribe_table', 1.6, 0], ['bench_wood', -0.3, -1.1]],
    set_banker: [['money_table', 0, 0], ['stool', 0, 0.65], ['chest', 1.2, 0.5], ['scales', -1.2, 0.4], ['bench_wood', 0, -1.1], ['notice', 0, 1.3, 180, 0.9]],
    // ---------------------------------------------------------------- workshop corners
    set_smith: [['forge', -0.9, 0.6], ['anvil', 0.4, -0.2, 20], ['tool_rack', 1.3, 1.3], ['charcoal', -2, -0.6, 0, 0.7], ['trough', 1.8, 0.2, 90, 0.7], ['ingots', -0.6, -0.9, 10]],
    set_potter: [['kiln', -1.6, 0.8], ['potter_wheel', 0.8, -0.4, 20], ['pot_rack', 1.2, 1.4], ['wood_pile', -2.3, -1.2, 80, 0.6], ['water_jars', 2.1, 0.1], ['red_ware', -0.3, -1]],
    set_carpenter: [['carpenter_bench', -0.8, 0.2], ['saw_trestle', 1.2, -0.7, 15], ['plank_stack', 0.2, 1.7, 0, 0.8], ['tool_chest', -1, -0.9, 8], ['cart_wheel', 2.2, 0.6, -20]],
    set_cobbler: [['awning', 0, 0.2], ['cobbler_bench', -0.7, -0.2], ['table_shoes', 0.5, 0.6, 0, 0.9], ['hide_frame', -1.3, 1.1, 0, 0.8], ['stool', 0.6, -0.7]],
    set_dyer: [['dye_vat', -0.9, 0.2], ['dye_rack', 0.4, 1.5], ['wool_basket', 0.6, -0.4], ['wood_pile', 1.6, 0.2, 90, 0.6], ['purple_shells', -1.2, -0.95], ['sack', -2.2, 0.5]],
    set_fuller: [['fuller_tub', -1.1, 0.3], ['fuller_tub', 0.6, 0.3], ['cloth_press', -0.4, 1.7], ['bleach_frame', 2, 1.2], ['refuse_jar', 1.8, -0.3], ['refuse_jar', -2.1, -0.3]],
    set_sculptor: [['sculptor_block', 0.1, 0], ['marble_slabs', -1.7, 0.9, 10], ['wrapped_statue', 1.7, 0.9], ['mason_tools', -1.3, -0.7], ['marble_vase', 1.6, -0.6, 0, 0.8]],
    set_baker: [['oven', -1.3, 1], ['mill', 1.2, 0.8, 30], ['dough_trough', -0.2, -0.6], ['bread_rack', -2.6, 0.3, 90], ['sack_heap', 2.5, -0.5, 80, 0.8], ['basket_bread', 0.95, -0.7]],
    set_oil: [['dolium', -1.4, 1], ['dolium', -0.3, 1.05], ['dolium', 0.8, 1], ['amphora_wall', 0, 2.1], ['weigh_beam', 2.2, 0.6, 90, 0.8], ['amphora_oil', -1.3, -0.1], ['amphora_oil', -0.7, -0.25, 40], ['modius', 0.4, -0.2]],
    set_glass: [['glass_furnace', -0.8, 0.8], ['glass_table', 1.4, 0], ['raw_glass', 0.1, -1.1], ['wood_pile', -2.4, 0.6, 90, 0.7], ['bench_wood', 1.4, 1.1]],
    set_basket: [['withies', -0.3, 0.4], ['basket', 1.1, 0], ['basket', 1.15, 0, 30, 0.9, 0.26], ['basket', 1.5, 0.5, 0, 1.3], ['basket_greens', 1.7, -0.3], ['mats', -1.7, 0.5], ['stool', -0.3, -0.5]],
    // ---------------------------------------------------------------- building work and cargo
    set_builders: [['brick_stack', -1.8, 0.9], ['tile_stack', 0.8, 1.4], ['sand_heap', 2.4, 0, 0, 0.8], ['mortar', 0, -0.4, 10], ['hods', -1.4, -0.7], ['plank_stack', -0.4, 2.7, 0, 0.7]],
    set_new_wall: [['scaffold', 0, 0], ['concrete_form', 0, 1.4], ['mortar', -2.1, -0.4, 80], ['stone_pile', 2.8, 0.4, 85, 0.8], ['ladder', 1.1, -0.65], ['hods', -0.4, -1.3]],
    set_masons: [['block', -1.6, 0.8], ['column_drum', 0.2, 1], ['capital', 1.7, 0.7, 20], ['mason_tools', -0.6, -0.8], ['stone_saw', 0, 2.5], ['column_base', 1.4, -0.7]],
    set_quay_cargo: [['crate_pile', -1.4, 1], ['bales', 1.1, 1.1], ['amphora_stack', -1.7, -0.3, 6], ['weigh_beam', 0.5, -0.4], ['rope', 2, 0], ['sack_heap', 2.6, 1.4, 90, 0.8], ['spice_chest', -0.9, -1.1, -12]],
    set_quay_wine: [['barrel_pile', -1.6, 0.7], ['amphora_row', 0.4, 0.9], ['amphora_row', 1.5, 0.9], ['hand_cart', 0.2, -1.1, 6], ['ingots', -1.8, -0.7, 15], ['barrel', 2.3, -0.4]],
    set_fishers: [['boat', -1.1, 0, 8], ['fish_nets', 1.3, 1.4], ['basket_fish', 0.4, -0.4], ['basket_fish', 0.9, -0.9, 70], ['oars', 2.6, 1.6], ['rope', 1.7, 0.1], ['wood_fire', 2.4, -0.9, 0, 0.7]],
    // ---------------------------------------------------------------- farm and yard
    set_harvest: [['cart', 0, 0.4, 5], ['sheaves', -1.8, 0.2], ['sheaves', -1.6, 1.3, 60], ['hay', 2.6, 1.2], ['farm_tools', 0.5, 2], ['winnowing', -0.4, -1.4]],
    set_hen_yard: [['coop', -1.1, 0.9], ['hens', 0.8, -0.3], ['hens', -0.7, -1, 130], ['geese', 1.7, 0.6, 40], ['basket_eggs', 0.2, 0.7], ['trough', 1.4, 1.6, 0, 0.7]],
    set_goats: [['hurdle', -1.1, 1.6], ['hurdle', 1.1, 1.6], ['hurdle', -2.2, 0.5, 90], ['hurdle', 2.2, 0.5, 90], ['goat', -0.9, 0.2, 30], ['goat', 0.7, 0.5, 200], ['goat', 1.2, -0.7, 80, 0.7], ['manger', 0, 1.2], ['milking', -1.2, -1]],
    set_stable: [['stable', 0, 1.3], ['donkey', -1, -0.8, 20], ['hitching_rail', 0, -2], ['horse', 1, -0.6, -10], ['hay', 3, 1, 0, 0.6], ['trough', -2.7, -0.4, 90]],
    set_vintage: [['grape_vat', -1.2, 0.6], ['dolium', 2, 1.2], ['dolium', 2, 0], ['basket_fruit', 1.1, -0.9], ['basket_fruit', 1.7, -1.1, 50], ['amphora_group', 0, -1.7], ['ladder', 1.2, 2.2, 0, 0.6]],
    set_wash_day: [['laundry', 0, 1.3], ['fuller_tub', -0.9, 0, 0, 0.8], ['lead_tank', 0.9, 0.1], ['basket', 0.1, -0.5, 0, 1.3], ['water_jars', 1.9, 0.2], ['stool', -0.2, 0.3]],
    set_yard_kitchen: [['hearth', 0, 0.9], ['pot_fire', 1, 0.4], ['wood_pile', -1.7, 1, 0, 0.7], ['chopping_block', -1, -0.3], ['amphora_group', 1.7, 1.2], ['basket_greens', 0.2, -0.5], ['hand_mill', 1.5, -0.6]],
    set_water_point: [['lacus', 0, 0.3], ['water_jars', -1.6, 0], ['guard_stone', -1, -0.8], ['guard_stone', 1, -0.8], ['bench', 2.3, 0.8, 90], ['broom_buckets', 1.4, -0.4]],
    // ---------------------------------------------------------------- gardens
    set_garden: [['marble_basin', 0, 0], ['garden_seat', 0, 1.4], ['box_ball', -1.9, -0.4], ['box_ball', 1.9, -0.4], ['rose_bed', -1.9, -1.6], ['rose_bed', 1.9, -1.6], ['herm', -2.5, 0.8], ['herm', 2.5, 0.8]],
    set_garden_dining: [['garden_couches', 0, 0.2], ['vine_pergola', 0, 0.2, 0, 1.5], ['lampstand_tall', -2.3, -1.5], ['citron_pot', 2.4, -1.5], ['feast_table', 0, 0, 0, 0.7]],
    set_pot_garden: [['flower_pots', -0.7, -0.4], ['flower_pots', 0.6, -0.5, 180], ['citron_pot', -1.2, 0.4], ['potted_laurel', 0, 0.5], ['citron_pot', 1.1, 0.4, 70, 0.8], ['planter', 0, -0.95], ['fruit_baskets', 2.3, 0.3, 0, 0.8]],
    // ---------------------------------------------------------------- rooms
    set_atrium: [['rain_pool', 0, 0, 0, 1.15], ['chest', -2.4, 1.2, 90], ['bust', 2.3, 1.7], ['bust', -2.4, 2.4], ['lampstand_tall', 1.9, -0.9], ['high_chair', 2.4, 0.4, 90], ['marble_vase', -2.2, -1]],
    set_bedroom: [['carpet', 0, -0.6], ['bed', -0.2, 0.7], ['chest', 1.7, 0.9, -90], ['lampstand', 1.2, 0.1], ['footstool', -0.4, -0.3], ['dressing_table', -1.9, 0.3, 90], ['chair', 1.4, -1.1, -40]],
    set_dining: [['dining_couch', 0, 1.7], ['dining_couch', -1.9, 0, -90], ['dining_couch', 1.9, 0, 90], ['feast_table', 0, 0], ['silver_table', 0, -1.9], ['lampstand_branches', -1.6, 2], ['lampstand_branches', 1.6, 2]],
    set_study: [['book_cabinet', 0, 1.4], ['writing_desk', 0, 0, 180], ['scroll_box', -1.3, 0.2], ['chair', 1.4, 0.3, 40], ['lampstand', -0.9, 0.7], ['bust', 1.5, 1.4]],
    set_kitchen: [['hearth', -0.7, 1.2], ['hearth', 0.4, 1.2], ['pan_rack', 1.9, 1.4], ['mortarium', 0.7, -0.2, 0, 1, 0.8], ['table', 0.2, -0.2], ['basket_greens', -1.3, -0.2], ['basket_fish', -0.3, -0.2, 0, 0.9, 0.8], ['amphora_group', -2, 1.2], ['chopping_block', 1.7, 0]],
    // ---------------------------------------------------------------- the gods and the dead
    set_crossroads: [['aedicula', 0, 1.5], ['altar_marble', 0, -1.4], ['garland_posts', 0, -0.75, 0, 1.1], ['bench', 2.4, 0.5, 90], ['votives', -2, -0.3]],
    set_sacrifice: [['altar_marble', 0, 0], ['sacrifice_tools', 1.2, 0.3], ['ox', -1.6, 0.4, -40], ['incense', 0.9, -0.8], ['offering_table', 0, 1.3], ['tripod', 1.9, 1.1]],
    set_funeral: [['bier', 0, 0], ['torch_ground', -0.9, -1.4], ['torch_ground', 0.9, -1.4], ['torch_ground', -0.9, 1.4], ['torch_ground', 0.9, 1.4], ['incense', 1.4, 0], ['ancestor_masks', 0, 2.4], ['potted_laurel', -1.5, 0.5, 0, 0.9]],
    set_graves: [['tombstone', -1.4, 0.5], ['grave_altar', 0, 0.7], ['tombstone', 1.3, 0.4, 6, 0.9], ['ash_urn', -0.4, -0.5], ['tile_grave', 2.4, 0.2], ['bench', -2.8, 0, 90], ['laurel_bush', -2.7, 1.8, 0, 0.6]],
    // ---------------------------------------------------------------- trades, games and the army
    set_school: [['school_bench', 0, -0.5], ['high_chair', 0, 1], ['scroll_box', 0.9, 0.9], ['curtain', 0, 1.9, 0, 1.3], ['notice', -1.5, 1.3, -20, 0.8]],
    set_barber: [['awning', 0, 0.2, 0, 0.9], ['barber', -0.4, 0], ['bench_wood', 0, 1], ['basin_stand', 1, 0.2], ['bench_wood', 0, -1.1]],
    set_doctor: [['doctor_table', 0, 0.8], ['couch', 0.2, -0.4], ['stool', -0.9, 0.2], ['cupboard', 1.7, 0.7, 60], ['basin_stand', -1.5, 0.7]],
    set_gladiators: [['practice_post', -1.2, -0.3], ['practice_post', 0.9, -0.5, 40], ['weapon_rack', -1, 1.6], ['helmet_shelf', 1.3, 1.6], ['sand_tools', 2.4, 0], ['bench_wood', -2.6, 0.6, 90]],
    set_guard_post: [['brazier_iron', 0, 0], ['shields', -1.2, 1.2], ['spear_stand', 0.5, 1.2], ['banner', 1.6, 1.1], ['stool', -0.9, -0.2], ['stool', 0.8, -0.4], ['game_table', -1.9, -0.4, 90]],
    set_watch: [['fire_pump', -1, 0], ['fire_buckets', 0.9, -0.7], ['fire_buckets', 0.9, -0.2], ['fire_tools', 1.2, 1.1], ['ladder', 2.3, 1.2], ['lantern_post', 0.2, 1.3]],
    set_camp: [['tent', -1, 1.4], ['wood_fire', 0.6, -0.9], ['marching_pack', 1.4, 0.9], ['armour_stand', 1.2, 2.1], ['stool', 1.4, -0.7], ['stool', -0.2, -1.3], ['shields', 2.7, 1.2]],
    set_backstage: [['stage_panel', 0, 1.2], ['mask_stand', -1, -0.4], ['music_case', 0.6, -0.4], ['foot_clapper', 1.5, -0.4], ['chest', 2.2, 0.5, 80], ['stool', -0.1, -0.9]],
    set_beast_pens: [['beast_cage', -1.4, 0.8], ['beast_cage', 1.3, 0.8], ['lion', -1.4, 0.8, 90, 0.8, 0.12], ['bear', 1.2, 0.8, 90, 0.85, 0.12], ['table_meat', 0, -0.8, 0, 0.8], ['trough', 2.4, -0.7, 0, 0.6]],
    // ---------------------------------------------------------------- the street and the road
    set_tavern_tables: [['round_table', -1.1, 0], ['round_table', 1.1, 0.2], ['stool', -1.7, 0.1], ['stool', -1, -0.75], ['stool', -0.5, 0.4], ['stool', 1.7, 0], ['stool', 0.9, -0.55], ['game_table', 0.1, 1.2, 90], ['amphora_group', -1.7, 1.2], ['shop_sign', 2, 1.5]],
    set_ruin: [['rubble_large', 0, 0.8], ['burnt_beams', -1.7, -0.6], ['rubble', 1.6, -0.6, 30], ['wall_stub', 0.3, 1.8], ['wood_pile', 2.5, 0.8, 80, 0.6]],
    set_rubbish: [['rubbish', 0, 0], ['sherds', 1, 0.6, 0, 0.8], ['crate', -0.9, 0.7, 25], ['refuse_jar', 0.3, 0.9], ['basket', -0.7, -0.2, 0, 1.2], ['raven', 0.7, -0.6, 70]],
    set_ox_team: [['wagon', 0, 1.6, 90], ['ox', -0.5, -2.2], ['ox', 0.5, -2.2]],
    set_pack_train: [['donkey', 0, -2.4], ['donkey', 0.2, 0, 4], ['donkey', -0.1, 2.4, -5]],
    set_flock: [['sheep', 0, 0, 10], ['sheep', 0.9, 0.6, -20], ['sheep', -0.8, 0.9, 25], ['sheep', 0.2, 1.7, 5], ['sheep', -1.3, -0.4, -30], ['sheep', 1.3, -0.9, 15], ['goat', -0.3, -1.4, -10], ['ewe_lamb', 1.6, 1.9, 10], ['dog', -1.9, 1.7, 40]],
    set_race_team: [['racing_chariot', 0, 0.8], ['horse', -1.1, -1.9], ['horse', -0.4, -2], ['horse', 0.4, -2], ['horse', 1.1, -1.9]],
  };

  const list = {};
  for (const key of Object.keys(SETS)) list[key] = (s, how) => { for (const part of SETS[key]) put(s, how, part); };
  Rome.propkit.shapes(list);

  // A set burns where its largest fire does.
  for (const key of Object.keys(SETS)) {
    const fires = SETS[key].filter((part) => (Rome.propKinds.get(part[0]) || {}).fire).sort((a, b) => Rome.propKinds.get(b[0]).fire[1] - Rome.propKinds.get(a[0]).fire[1]);
    if (!fires.length || Rome.propKinds.get(key).fire) continue;
    const [of, x, z, deg, size, y] = fires[0], about = Rome.propKinds.get(of), [h, big, v = 0, u = 0] = about.fire;
    const k = size || 1, a = ((deg || 0) * Math.PI) / 180, c = Math.cos(a) * k, n = Math.sin(a) * k;
    Object.assign(Rome.propKinds.get(key), { fire: [h * k + (y || 0), big * k, u * n + v * c + z, u * c - v * n + x] }, about.light ? { light: about.light } : null);
  }
  Rome.propkit.SETS = SETS;
})(window.Rome);

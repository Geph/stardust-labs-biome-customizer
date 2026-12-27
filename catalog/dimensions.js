// Only include biomes reachable through the dimension tables in 26.3 and 26.4.
// Both packs retain extra biome definitions that do not generate in these releases.
function biome(project, id, name, category, color, keywords, description, mapColor = color) {
  const source = id.startsWith('minecraft:') ? 'Minecraft' : project === 'incendium' ? 'Incendium' : 'Nullscape'
  return { project, id, name, category, color, mapColor, description, source, tags: keywords.split(' ') }
}

export const dimensionBiomes = [
  biome('incendium', 'incendium:ash_barrens', 'Ash Barrens', 'Wastes', '#8d5c56',
    'gray lava volcanic castle crimson basalt', 'Patches of crimson growth break through old ash beds.', '#900000'),
  biome('incendium', 'minecraft:basalt_deltas', 'Basalt Deltas', 'Crags', '#625b61',
    'stone black lava volcanic pillars', 'Tall basalt columns tower above pockets of lava.'),
  biome('incendium', 'minecraft:crimson_forest', 'Crimson Forest', 'Forests', '#a33042',
    'red fungi vines shroomlight mushroom', 'Weeping vines hang from giant red fungi.'),
  biome('incendium', 'incendium:infernal_dunes', 'Infernal Dunes', 'Wastes', '#db7135',
    'red sand desert hot vines sandstone', 'Long red vines trail over ridges of sand and sandstone.', '#d24300'),
  biome('incendium', 'incendium:inverted_forest', 'Inverted Forest', 'Forests', '#32a89c',
    'teal warped upside-down ceiling fungi trees', 'Warped fungi hang upside down from the cavern roof.', '#009490'),
  biome('incendium', 'incendium:magma_marsh', 'Magma Marsh', 'Forests', '#c4462c',
    'lava swamp crimson trees fungi vines', 'Crooked trees and fallen trunks crowd pools of lava.', '#eb0037'),
  biome('incendium', 'minecraft:nether_wastes', 'Nether Wastes', 'Wastes', '#97473b',
    'red netherrack lava fire classic', 'Lava flows over broad shelves of red netherrack.'),
  biome('incendium', 'incendium:quartz_flats', 'Quartz Flats', 'Wastes', '#dfcfd0',
    'white crystals soul fire ghast sanctum', 'Blue flames ring white quartz flats above the lava sea.', '#aab4ff'),
  biome('incendium', 'minecraft:soul_sand_valley', 'Soul Sand Valley', 'Wastes', '#866d60',
    'blue fire sand bones fossil pillars', 'Blue flames flicker among basalt pillars and fossils.'),
  biome('incendium', 'incendium:toxic_heap', 'Toxic Heap', 'Crags', '#99af3c',
    'sulfur yellow green slime reactor spikes', 'Yellow sulfur and green slime cover jagged slopes.', '#00c954'),
  biome('incendium', 'incendium:voltaic_heap', 'Voltaic Heap', 'Crags', '#895da7',
    'copper purple amethyst spikes pylon lightning', 'Copper ruins stand among spikes and seams of amethyst.', '#a700c5'),
  biome('incendium', 'minecraft:warped_forest', 'Warped Forest', 'Forests', '#197e80',
    'teal blue fungi mushroom vines enderman', 'Twisting vines climb through a canopy of teal fungi.'),
  biome('incendium', 'incendium:withered_forest', 'Withered Forest', 'Forests', '#433745',
    'dark skeletal trees basalt blackstone', 'Bare, dark branches arch over a floor of blackstone.', '#281737'),

  biome('nullscape', 'nullscape:crystal_peaks', 'Crystal Peaks', 'Highlands', '#9463af',
    'purple amethyst mountain blackstone obsidian', 'Violet amethyst breaks through peaks of dark obsidian.', '#b02acb'),
  biome('nullscape', 'minecraft:end_highlands', 'End Highlands', 'Highlands', '#c3b47a',
    'yellow chorus city glowstone outer islands', 'Chorus plants rise above patches of glowstone.'),
  biome('nullscape', 'nullscape:infestation', 'Infestation', 'Barrens', '#36666e',
    'teal sculk obsidian spikes vines warped', 'Obsidian spikes rise from the spreading sculk.'),
  biome('nullscape', 'nullscape:shadowlands', 'Shadowlands', 'Barrens', '#594a60',
    'dark bones dragon skeleton coral pillars', 'Dragon bones lie among pale branches of dead coral.', '#562e3b'),
  biome('nullscape', 'minecraft:small_end_islands', 'Small End Islands', 'Islands', '#e7dbab',
    'floating scattered void asteroid endstone', 'Small chunks of end stone float far apart in the void.'),
  biome('nullscape', 'minecraft:the_end', 'The End', 'Islands', '#aba184',
    'central dragon pillars obsidian main island', 'Obsidian towers ring the central dragon island.'),
  biome('nullscape', 'nullscape:void_barrens', 'Void Barrens', 'Barrens', '#807589',
    'dark desolate blackstone obsidian basalt mountains', 'Bare ridges of blackstone and obsidian face the void.', '#a08da6'),
]

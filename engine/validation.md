# Checking exported datapacks

Run `node --test tests/engine.test.js` from the repository root. The archive tests use `.local/3.0.0.zip` and `.local/2.6.5.zip` when available. They compare every picker ID with its release's Overworld dimension, then check the exported dimension and Lithostitched preset against the selected climate ranges.

## Minecraft registry check

The optional Java test loads vanilla, the original Terralith datapack and a four-biome export in that order. It reads the Overworld generator's possible biomes and queries the game's resolver at 49,923 points using seed 321 and block heights −32, 16 and 64. It runs offline without opening a game, starting a server or writing a world.

| Minecraft Java | Terralith | Desert | Amethyst Rainforest | Rocky Mountains | Thermal Caves | Other |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 26.4.1 | 3.0.0 | 11,879 | 13,840 | 4,259 | 19,945 | 0 |
| 26.3 | 2.6.5 | 18,403 | 11,785 | 7,468 | 12,267 | 0 |

These counts describe this sample only. Minecraft assigns each point to the closest retained climate range, so the proportions depend on the seed, location and height. This check covers vanilla datapack loading. It does not run Fabric or any third-party biome injectors.

## Reproducing the check

Use a JDK 25 installation, the project dependencies, and a matching pair of official downloads. Choose the **datapack ZIP** for this check, since Minecraft's vanilla loader cannot load a Fabric bundle.

- [Minecraft Java 26.4.1 server JAR](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1) and [Terralith 3.0.0 datapack](https://modrinth.com/datapack/terralith/version/7fSOMaiC)
- [Minecraft Java 26.3 server JAR](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-3) and [Terralith 2.6.5 datapack](https://modrinth.com/datapack/terralith/version/fqnsIp6d)

Run these commands from the project root on macOS or Linux. Change the first two paths to match your downloads.

```sh
server="$HOME/Downloads/server.jar"
terralith="$HOME/Downloads/Terralith_v3.0.0+26.4.zip"
check=$(mktemp -d)
mkdir "$check/packs"
cp "$terralith" "$check/packs/terralith.zip"
unzip -qj "$server" 'META-INF/versions/*.jar' 'META-INF/libraries/*.jar' -d "$check/lib"
node --input-type=module - "$check/packs" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { makeDatapack, readTerralith } from './engine/pack.js'
const dir = process.argv[2]
const pack = await readTerralith(readFileSync(dir + '/terralith.zip'))
const ids = ['minecraft:desert', 'terralith:amethyst_rainforest',
             'terralith:rocky_mountains', 'terralith:cave/thermal_caves']
writeFileSync(dir + '/custom.zip', makeDatapack(pack, ids))
JS
verifier="$PWD/tests/engine/Verify.java"
(cd "$check" && java -Xmx1024m -cp "$check/lib/*" "$verifier" packs \
  minecraft:desert terralith:amethyst_rainforest terralith:rocky_mountains terralith:cave/thermal_caves)
```

## Alpine spring example

A local export of the Alpine spring preset was also checked with the 26.4.1 resolver, the 3.0.0 base datapack and the same seed and coordinates. Replace the last four biome arguments in the command above with the five IDs below to repeat the check using your own Alpine spring export as `packs/custom.zip`.

| Allowed ID | Sample points |
| --- | ---: |
| `minecraft:cherry_grove` | 111 |
| `minecraft:frozen_peaks` | 144 |
| `minecraft:river` | 30,627 |
| `terralith:alpine_highlands` | 2,898 |
| `terralith:blooming_valley` | 16,143 |

All five appeared and no other biome ID was returned. The large share assigned to River illustrates how a restricted selection can produce a very uneven blend.

## Nether, End and combined packs

Run `node --test tests/dimensions.test.js` to check the archive reader and single-dimension exports. The local archive tests read `.local/incendium-26.3.zip`, `.local/incendium-26.4.zip`, `.local/nullscape-26.3.zip` and `.local/nullscape-26.4.zip` when present. Each check covers every single-biome choice, a mix of three biomes and the full selection.

[Incendium Reignited 6.0.1](https://modrinth.com/datapack/incendium/version/VovE1MLR) supports both game versions with one datapack. Its 26.4 overlay leaves the Nether's 21 climate ranges intact. The release also lists a required resource pack for clients. Nullscape 2.0.1 ships separate [26.3](https://modrinth.com/datapack/nullscape/version/BJjbILcf) and [26.4](https://modrinth.com/datapack/nullscape/version/kH65SjXk) packs. Both support the same seven biome IDs. The 26.3 table has one extra Infestation range.

The offline Minecraft check loaded vanilla, Terralith, Incendium, Nullscape and one combined export in that order. Each generator advertised exactly four allowed IDs, and the resolver returned all four with zero unselected results. This covers **299,538 samples** across three dimensions and two game versions. The Overworld results match the first table above. All tests used seed 321.

| Allowed ID | Java 26.4.1 | Java 26.3 |
| --- | ---: | ---: |
| `incendium:inverted_forest` | 10,537 | 10,538 |
| `incendium:magma_marsh` | 630 | 630 |
| `incendium:quartz_flats` | 16,755 | 16,755 |
| `minecraft:crimson_forest` | 22,001 | 22,000 |
| `minecraft:the_end` | 2,247 | 2,247 |
| `nullscape:crystal_peaks` | 2,768 | 2,770 |
| `nullscape:shadowlands` | 35,509 | 35,511 |
| `nullscape:void_barrens` | 9,399 | 9,395 |

To repeat this check, create the same working folder and classpath as in the Overworld example above. Set `game` to `26.3` or `26.4` to match your original packs. The commands below use the original Incendium and Nullscape datapack ZIPs from `.local` and adapt the Java verifier in the temporary folder. The Nether and End use block heights 16, 64 and 112. End samples span ±4,096 blocks on both horizontal axes to include the outer islands.

```sh
game=26.4
cp ".local/incendium-$game.zip" "$check/packs/incendium.zip"
cp ".local/nullscape-$game.zip" "$check/packs/nullscape.zip"
node --input-type=module - "$check/packs" "$game" <<'JS'
import {readFileSync, writeFileSync} from 'node:fs'
import {readTerralith} from './engine/pack.js'
import {readDimension} from './engine/dimensions.js'
import {combine} from './engine/combined.js'
const [, , dir, game] = process.argv
const read = name => readFileSync(dir + '/' + name + '.zip')
const over = {...await readTerralith(read('terralith')), project: 'terralith'}
const nether = await readDimension(read('incendium'), 'incendium', game)
const end = await readDimension(read('nullscape'), 'nullscape', game)
writeFileSync(dir + '/custom.zip', combine([
  {pack: over, ids: ['minecraft:desert', 'terralith:amethyst_rainforest',
    'terralith:rocky_mountains', 'terralith:cave/thermal_caves']},
  {pack: nether, ids: ['incendium:quartz_flats', 'incendium:inverted_forest',
    'minecraft:crimson_forest', 'incendium:magma_marsh']},
  {pack: end, ids: ['minecraft:the_end', 'nullscape:crystal_peaks',
    'nullscape:shadowlands', 'nullscape:void_barrens']},
], 'Three dimensions'))
JS
for dimension in OVERWORLD NETHER END; do
  case "$dimension" in
    OVERWORLD) set -- minecraft:desert terralith:amethyst_rainforest terralith:rocky_mountains terralith:cave/thermal_caves
      low=-8; high=16; scale=1 ;;
    NETHER) set -- incendium:quartz_flats incendium:inverted_forest minecraft:crimson_forest incendium:magma_marsh
      low=4; high=28; scale=1 ;;
    END) set -- minecraft:the_end nullscape:crystal_peaks nullscape:shadowlands nullscape:void_barrens
      low=4; high=28; scale=4 ;;
  esac
  sed -e 's|"file/custom.zip"|"file/incendium.zip", "file/nullscape.zip", "file/custom.zip"|' \
      -e "s/LevelStem.OVERWORLD/LevelStem.$dimension/" \
      -e "s/y = -8; y <= 16/y = $low; y <= $high/" \
      -e "s/getNoiseBiome(x, y, z)/getNoiseBiome(x*$scale, y, z*$scale)/" \
      tests/engine/Verify.java > "$check/Verify.java"
  (cd "$check" && java -Xmx1300m -cp "$check/lib/*" Verify.java packs "$@")
done
```

The resolver check does not play through the dragon fight, place structures or render client textures. In both Nullscape releases `minecraft:the_end` supplies the End spike feature. Keep that biome selected to retain the normal obsidian pillars.

# Biome Customizer for Stardust Labs packs

**[Open Biome Customizer](https://geph.github.io/stardust-labs-biome-customizer/)** · [Download the HTML file](https://github.com/Geph/stardust-labs-biome-customizer/raw/refs/heads/main/Biome%20Customizer.html) · [Visit Stardust Labs](https://www.stardustlabs.net/)

Pick exactly which biomes Minecraft Java Edition can generate in the Overworld, Nether and End. Save favorite combinations, explore a model of each dimension and export a companion datapack for one dimension or all three.

**[Stardust Labs](https://www.stardustlabs.net/) created [Terralith](https://modrinth.com/datapack/terralith), [Incendium](https://modrinth.com/datapack/incendium) and [Nullscape](https://modrinth.com/datapack/nullscape).** Their packs supply the biomes, terrain, structures and world generation. This independent community tool helps you choose a subset for your own worlds. Please visit the team’s [website](https://www.stardustlabs.net/) to explore their projects and support their work.

| Terralith · Overworld | Incendium · Nether | Nullscape · End |
| :---: | :---: | :---: |
| ![Bryce Canyon in Minecraft](docs/field/terralith__bryce_canyon.webp) | ![Inverted Forest in Minecraft](docs/field/incendium__inverted_forest.webp) | ![Crystal Peaks in Minecraft](docs/field/nullscape__crystal_peaks.webp) |
| ![An alpine meadow between a snowy peak and cherry trees](docs/Terralith.png) | ![A lava river through dark peaks and red dunes](docs/Incendium.png) | ![Floating islands with amethyst spires](docs/Nullscape.png) |

## Make a datapack

1. [Open the web app](https://geph.github.io/stardust-labs-biome-customizer/) or download **Biome Customizer.html** and open it in a modern browser. The app loads screenshots and original releases over the internet. If an archive download fails, choose the matching ZIP, JAR or EXTRACT_ME bundle in the app. The website and downloaded file store selections separately.
2. Select the Minecraft version in the header. Each version remembers your choices separately. Choose a dimension, then start with a preset or **Clear all**. Click a card to add or remove it. For a single-biome world, keep just one card selected.
3. Press `/` to search. Try “lava”, “pink” or “crystal”. Open a card’s expand icon for screenshots, credits and its biome ID. **Filters** includes source, selection status and bulk selection. **Use my screenshot** stores an image in your browser only.
4. Drag the model to rotate it, or open the **Biome map** and hover over a region. On small screens, use **World preview** at the bottom.
5. Select **Export datapack**. Check the dimensions you want in this ZIP. Only the current tab starts checked. Changing the export target keeps your current selection and warns you about any unavailable biome. Download the ZIP or inspect each dimension’s JSON.

## Supported releases

The numbers in parentheses count selectable biomes, including vanilla biomes in each pack’s generation table.

| Minecraft Java | Terralith | Incendium Reignited | Nullscape | Pack format |
| --- | --- | --- | --- | ---: |
| 26.4.x | [3.0.0](https://modrinth.com/datapack/terralith/version/7fSOMaiC) (130) | [6.0.1](https://modrinth.com/datapack/incendium/version/VovE1MLR) (13) | [2.0.1](https://modrinth.com/datapack/nullscape/version/kH65SjXk) (7) | 129 |
| 26.3 | [2.6.5](https://modrinth.com/datapack/terralith/version/fqnsIp6d) (146) | [6.0.1](https://modrinth.com/datapack/incendium/version/VovE1MLR) (13) | [2.0.1](https://modrinth.com/datapack/nullscape/version/BJjbILcf) (7) | 121 |

## Install in Minecraft

1. Make a **new Default world**. Under **More → Data Packs**, add the original datapack for every dimension you checked. If you already installed a corresponding mod and its dependencies, skip the duplicate base datapack. An EXTRACT_ME bundle contains installation files and cannot itself be installed as a datapack.
2. Add your custom ZIP **above the matching originals** in the enabled list. Keep the ZIPs intact. Avoid other packs that override the same dimensions.
3. For the Incendium datapack, enable the matching [resource pack](https://cdn.modrinth.com/data/q9hZRo4d/versions/VovE1MLR/Incendium_RP_v6.0.1%2B26.4.zip) under **Options → Resource Packs**. For Nullscape, keep **The End** selected if you want the dragon island’s usual obsidian pillars. For Terralith’s Skylands, keep Skylands enabled in the mod settings.

The companion ZIP filters the original climate ranges in their original order. Minecraft picks the closest remaining range. Some biomes can be rare, and removing a biome can affect its structures, mobs or resources. Water, caves, islands and mountains can still form. Unchecked dimensions receive no overrides.

## Preview and image credits

The miniature combines up to ten selected biomes. The [map](map/README.md) uses simulated climate fields with the release’s actual biome ranges. Both views illustrate the selection. They cannot predict a specific seed.

The top row above and the first photo on every card come from the [Minecraft Field Survey](docs/field/). It covers **172 distinct biome IDs** across the two versions, including vanilla biomes. The survey used seed `321` in unfiltered worlds with the original packs. Minecraft Java 26.4.1 supplied 150 views and Java 26.3 supplied the 22 older Terralith views. Shared biomes use the newer image. Expand a card to check the capture version or open the full photo.

With clouds disabled, the camera waited at least 6.8 seconds, checked every chunk within a 12-chunk radius and waited for the render queue to clear. Some darker views use Night Vision. The camera and the focal point both matched the displayed biome in Minecraft. Nearby terrain can include other biomes. For the Nether photos the client used default textures without the optional Incendium resource pack.

To revisit a view, use the [camera positions and teleport commands](docs/camera-positions.tsv) in Spectator mode with commands enabled. For Java 26.4.1 enable all three matching original datapacks. For 26.3 use Terralith 2.6.5 alone. Leave companion overrides disabled. Customizing the generation table can change which biomes appear at those coordinates.

The gallery arrows show more photographs from the [Stardust Labs Wiki](https://stardustlabs.miraheze.org/wiki/Terralith), [Minecraft Wiki](https://minecraft.wiki/w/Biome) and [Incendium gallery](https://modrinth.com/datapack/incendium/gallery). These span different releases and shaders. The [Overworld](catalog/screenshots.json) and [Nether and End](catalog/dimension-screens.json) catalogs record their sources and credits. A screenshot you add takes priority until you remove it.

## Build and verify

Use Node.js 22.12 or newer. Run `npm ci` and then `npm run dev`. The app processes archives in the browser. Selections, imported archives and personal screenshots are never uploaded.

- `npm run build` writes a static site to `dist/` and copies the survey photographs from `docs/field/`. Each WebP uses its biome ID with `:` and `/` replaced by `__`.
- `npm run portable` rebuilds both `Biome Customizer.html` and `docs/index.html` with links to the original resources. The site loads field photos relative to its own URL. The downloaded HTML loads them from GitHub Pages. Commit both files after source changes. GitHub Pages publishes the `/docs` folder on `main`.
- `npm test` runs the generator, catalog, map and preview tests. For browser checks, run `npx playwright install chromium` and then `npm run test:ui`. The default tests use synthetic data when the originals are unavailable.
- For optional archive checks, place the matching original releases under `.local/` as `3.0.0.zip`, `2.6.5.zip`, `incendium-26.3.zip`, `incendium-26.4.zip`, `nullscape-26.3.zip` and `nullscape-26.4.zip`. The same Incendium ZIP works for both. The Nullscape ZIPs differ.
- `npm run standalone` embeds those local generation tables and all survey photographs for personal use. It also embeds additional local WebP previews if the complete gallery exists under `public/screens/`. This personal build is excluded from Git.
- [Minecraft registry verification](engine/validation.md) describes the offline Java checks, including a three-dimension export on both releases.

## Licensing

The customizer source is covered by the [MIT License](LICENSE). The original packs belong to Stardust Labs and remain subject to the [Stardust Labs License](https://github.com/Stardust-Labs-MC/license/blob/main/license.txt). Keep generated overrides and embedded personal builds private. This repository does not distribute the original packs or their generation tables. Linked images remain under their respective terms. Minecraft screenshots © Mojang Studios. See the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines).

The downloadable HTML contains license notices for React, Lucide, fflate, DM Sans and Jersey 10. This project is independent of Stardust Labs, Mojang and Microsoft.

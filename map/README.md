# Biome distribution preview

`generateMap({ biomes, rows, seed, size, depth, signal })` takes selected catalog
entries, the selected dimension's climate rows, a preview seed (number or text),
and a square image size from 1 to 1024 pixels. The optional `AbortSignal`
cancels obsolete worker requests when a selection changes.

The result contains RGBA bytes in `pixels` and a parallel array of biome
indices. For image coordinates `x` and `y`, look up
`biomes[indices[y * size + x]]`. Coordinates start in the upper left.

The renderer filters out unselected biomes and chooses the nearest remaining
climate range at each pixel. It sums squared distances to the six parameter
intervals and the squared offset. Equal scores favor the first row in the
source. Surface mode (`depth: 0`) samples climate depth 0. Underground mode
(`depth: 1`) samples 0.65, inside both releases' ordinary cave intervals. The Nether uses one slice. For the End the three views sample depths 0, 2 and −2 to cover the outer islands, central island and small islands respectively.

Temperature, humidity, continentalness, erosion and weirdness come from
illustrative noise fields. The preview seed only changes these fields.
Hillshade and colors convey terrain and biome boundaries. Actual Minecraft
coordinates, heights, frequencies and biome placement vary. Rare biomes may
be absent from a particular sample, and a remaining biome can extend into an
unfamiliar climate when competing biomes are removed.

Run `node --test tests/map.test.js` to check rendering and selection behavior.
With the two source archives in `.local/`, this also checks the spatial index
against an exhaustive search of each release's climate data.

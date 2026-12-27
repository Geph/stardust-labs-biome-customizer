import java.nio.file.Path;
import java.util.*;
import java.util.stream.Collectors;
import net.minecraft.SharedConstants;
import net.minecraft.core.HolderGetter;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.RegistryLayer;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.tags.TagLoader;
import net.minecraft.world.level.dimension.LevelStem;
import net.minecraft.world.level.levelgen.*;
import net.minecraft.world.level.validation.DirectoryValidator;

// Optional offline integration test. See engine/validation.md for the classpath.
public class Verify {
    public static void main(String[] args) throws Exception {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
        var repo = ServerPacksSource.createPackRepository(Path.of(args[0]), new DirectoryValidator(p -> false));
        repo.reload();
        var order = List.of("vanilla", "file/terralith.zip", "file/custom.zip");
        repo.setSelected(order);
        if (!List.copyOf(repo.getSelectedIds()).equals(order)) {
            throw new AssertionError("Unexpected pack order " + repo.getSelectedIds());
        }
        var expected = Set.copyOf(Arrays.asList(args).subList(1, args.length));
        try (var manager = new MultiPackResourceManager(PackType.SERVER_DATA, repo.openAllSelected())) {
            var base = RegistryLayer.createRegistryAccess().getAccessForLoading(RegistryLayer.WORLD);
            var tags = TagLoader.loadTagsForExistingRegistries(manager, base);
            var lookups = new ArrayList<>(TagLoader.buildUpdatedLookups(base, tags));
            var world = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.WORLD_REGISTRIES, Runnable::run).join();
            world.listRegistries().forEach(lookups::add);
            var dims = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.DIMENSION_REGISTRIES, Runnable::run).join();
            var stem = dims.lookupOrThrow(Registries.LEVEL_STEM).getOrThrow(LevelStem.OVERWORLD).value();
            var generator = (NoiseBasedChunkGenerator) stem.generator();
            var source = generator.getBiomeSource();
            var possible = source.possibleBiomes().stream()
                .map(b -> b.unwrapKey().orElseThrow().identifier().toString()).collect(Collectors.toSet());
            if (!possible.equals(expected)) throw new AssertionError("Unexpected biome set " + possible);

            // Minecraft renamed this factory in 26.4.
            var factory = Arrays.stream(RandomState.class.getMethods())
                .filter(m -> m.getName().equals("create") || m.getName().equals("createForTesting"))
                .filter(m -> Arrays.equals(m.getParameterTypes(), new Class<?>[]{
                    HolderGetter.class, long.class, NoiseGeneratorSettings.class
                })).findFirst().orElseThrow();
            var state = (RandomState) factory.invoke(null, world.lookupOrThrow(Registries.NOISE),
                321L, generator.generatorSettings().value());
            var resolver = source.createUncachedResolver(state);
            var hits = new TreeMap<String, Integer>();
            for (int z = -256; z <= 256; z += 4) {
                for (int x = -256; x <= 256; x += 4) {
                    for (int y = -8; y <= 16; y += 12) {
                        var biome = resolver.getNoiseBiome(x, y, z).unwrapKey().orElseThrow().identifier();
                        hits.merge(biome.toString(), 1, Integer::sum);
                    }
                }
            }
            System.out.println("Seed 321, 49,923 samples " + hits);
            if (!hits.keySet().equals(expected)) throw new AssertionError("Unexpected biome samples");
        }
    }
}

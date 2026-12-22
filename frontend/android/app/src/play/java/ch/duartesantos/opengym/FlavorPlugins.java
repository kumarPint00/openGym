package ch.duartesantos.opengym;

/** Google Play installs the updates itself: no updater in this build. */
final class FlavorPlugins {
    private FlavorPlugins() {}

    static void register(MainActivity activity) {
        // Preserve earlier Android support and public/fdroid variants. The private-only SDK
        // is absent on a normal Play build; never load it on platforms below its API floor.
        if (android.os.Build.VERSION.SDK_INT < 26) return;
        try {
            Class<?> type = Class.forName("ch.duartesantos.opengym.VitalNanoPlugin");
            activity.registerFlavorPlugin(type.asSubclass(com.getcapacitor.Plugin.class));
        } catch (ClassNotFoundException | LinkageError ignored) {
            // Optional direct-model support not built into this variant.
        }
    }
}

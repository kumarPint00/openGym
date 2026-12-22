package ch.duartesantos.opengym;

import java.util.Collection;
import java.util.Locale;

/** Normalizes BCP-47 tags and vendor underscores, without accepting a different dialect. */
final class VitalSpeechReadiness {
    private VitalSpeechReadiness() {}

    static boolean contains(Collection<String> languages, String requested) {
        if (languages == null || requested == null) return false;
        String target = normalize(requested);
        if (target.isEmpty()) return false;
        for (String available : languages) {
            if (target.equals(normalize(available))) return true;
        }
        return false;
    }
    private static String normalize(String tag) {
        if (tag == null) return "";
        Locale value = Locale.forLanguageTag(tag.trim().replace('_', '-'));
        if (value.getLanguage().isEmpty()) return "";
        return value.toLanguageTag();
    }
}

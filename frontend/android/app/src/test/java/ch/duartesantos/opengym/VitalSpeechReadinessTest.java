package ch.duartesantos.opengym;

import static org.junit.Assert.*;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class VitalSpeechReadinessTest {
    @Test public void vendorLocaleAliasesMatchOnlyTheSameDialect() {
        assertTrue(VitalSpeechReadiness.contains(Arrays.asList("en_us", "HI_in"), "hi-IN"));
        assertTrue(VitalSpeechReadiness.contains(Arrays.asList(" en-IN "), "en-IN"));
        assertFalse(VitalSpeechReadiness.contains(Arrays.asList("en-US", "hi"), "en-IN"));
        assertFalse(VitalSpeechReadiness.contains(Arrays.asList("hi", "hi-NP"), "hi-IN"));
    }
    @Test public void malformedOrAbsentLanguageSupportDoesNotReportInstalled() {
        assertFalse(VitalSpeechReadiness.contains(null, "en-US"));
        assertFalse(VitalSpeechReadiness.contains(Arrays.asList(null, "", "!!"), "en-US"));
        assertFalse(VitalSpeechReadiness.contains(Collections.emptyList(), null));
    }
}

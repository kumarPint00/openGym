package ch.duartesantos.opengym;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/** Two separate, user-initiated language-selected speech captures for voice set entry and confirmation.
 * No default/cloud recognizer fallback, partial transcription, file, storage, or network API. */
@CapacitorPlugin(name = "VitalSetSpeech", permissions = {
    @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
})
public class VitalSetSpeechPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private PluginCall pending;
    private Runnable timeout;
    private TextToSpeech reviewEngine;
    private PluginCall reviewCall;
    private Runnable reviewTimeout;

    private boolean supported() {
        try {
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
        } catch (RuntimeException e) { return false; }
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", supported());
        call.resolve(result);
    }

    private static String language(PluginCall call) {
        String requested = call.getString("language", "en-US");
        return ("en-US".equals(requested) || "en-IN".equals(requested) || "hi-IN".equals(requested)) ? requested : null;
    }

    private static Intent speechIntent(String language) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        return intent;
    }

    private void readinessResult(PluginCall call, String status) {
        JSObject result = new JSObject();
        result.put("status", status);
        call.resolve(result);
    }

    /** Read-only capability probe. Does not request microphone or download a language model. */
    @PluginMethod
    public void languageStatus(PluginCall call) {
        main.post(() -> {
            String lang = language(call);
            if (!supported() || lang == null) { readinessResult(call, "unsupported"); return; }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || pending != null) { readinessResult(call, "unknown"); return; }
            try {
                SpeechRecognizer probe = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                final boolean[] done = {false};
                // Some vendor recognizers do not implement this API. Unknown is not an assertion
                // that a model is installed; the user can still explicitly attempt local capture.
                java.util.function.Consumer<String> complete = (status) -> {
                    if (done[0]) return;
                    done[0] = true;
                    try { probe.destroy(); } catch (RuntimeException ignored) {}
                    readinessResult(call, status);
                };
                Runnable expiry = () -> complete.accept("unknown");
                main.postDelayed(expiry, 3500);
                try {
                    probe.checkRecognitionSupport(speechIntent(lang), getContext().getMainExecutor(), new RecognitionSupportCallback() {
                        @Override public void onError(int error) {
                            main.removeCallbacks(expiry);
                            complete.accept(error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ? "unsupported" : "unknown");
                        }
                        @Override public void onSupportResult(RecognitionSupport result) {
                            main.removeCallbacks(expiry);
                            if (VitalSpeechReadiness.contains(result.getInstalledOnDeviceLanguages(), lang)) complete.accept("installed");
                            else if (VitalSpeechReadiness.contains(result.getSupportedOnDeviceLanguages(), lang) || VitalSpeechReadiness.contains(result.getPendingOnDeviceLanguages(), lang)) complete.accept("not-installed");
                            else if (VitalSpeechReadiness.contains(result.getOnlineLanguages(), lang)) complete.accept("unsupported");
                            else complete.accept("unknown");
                        }
                    });
                } catch (RuntimeException e) { main.removeCallbacks(expiry); complete.accept("unknown"); }
            } catch (RuntimeException e) { readinessResult(call, "unknown"); }
        });
    }

    private static String recognitionError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: return "language-unavailable";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            default: return "recognition-unavailable";
        }
    }

    /** Capability check does not request permission or start the microphone. */
    @PluginMethod
    public void microphoneStatus(PluginCall call) {
        JSObject result = new JSObject();
        PermissionState state = getPermissionState("microphone");
        result.put("status", !supported() ? "unknown" : state == PermissionState.GRANTED
                ? "granted" : state == PermissionState.DENIED ? "denied" : "prompt");
        call.resolve(result);
    }

    @PluginMethod
    public void askMicrophone(PluginCall call) {
        if (!supported() || getPermissionState("microphone") == PermissionState.GRANTED) {
            microphoneResult(call); return;
        }
        requestPermissionForAlias("microphone", call, "microphoneResult");
    }

    @PermissionCallback
    private void microphoneResult(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", supported() && getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        main.post(() -> {
            String lang = language(call);
            if (!supported() || lang == null) { call.reject("unsupported"); return; }
            if (getPermissionState("microphone") != PermissionState.GRANTED) { call.reject("permission"); return; }
            if (pending != null || reviewCall != null) { call.reject("busy"); return; }
            if (getActivity() == null || getActivity().isFinishing() || !getActivity().hasWindowFocus()) { call.reject("not-foreground"); return; }
            pending = call;
            try {
                // This method specifically selects the device-local service, API 31+. Never use
                // createSpeechRecognizer(), which may choose a server-based provider.
                recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) {}
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onError(int error) { fail(call, recognitionError(error)); }
                    @Override public void onResults(Bundle results) {
                        if (pending != call) return;
                        ArrayList<String> texts = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        JSArray alternatives = new JSArray();
                        if (texts != null) for (String text : texts) {
                            // Reject a malformed alternative instead of dropping the top hypothesis.
                            if (text == null || text.length() > 360) { fail(call, "recognition-unavailable"); return; }
                            if (alternatives.length() < 3) alternatives.put(text);
                        }
                        finish();
                        JSObject result = new JSObject();
                        result.put("alternatives", alternatives);
                        call.resolve(result);
                    }
                    @Override public void onPartialResults(Bundle partial) {}
                    @Override public void onEvent(int event, Bundle params) {}
                });
                Intent intent = speechIntent(lang);
                timeout = () -> fail(call, "timeout");
                main.postDelayed(timeout, 12000);
                recognizer.startListening(intent);
            } catch (RuntimeException e) { fail(call, "recognition-unavailable"); }
        });
    }

    /** Speak the already-validated review through an installed, non-network TTS voice only. */
    @PluginMethod
    public void speakReview(PluginCall call) {
        main.post(() -> {
            String lang=language(call);
            String words=call.getString("text", "");
            if (lang == null || words.isEmpty() || words.length() > 360 || pending != null || reviewCall != null ||
                    getActivity() == null || !getActivity().hasWindowFocus()) { reviewResult(call,false); return; }
            reviewCall=call;
            reviewTimeout=()->finishReview(call,false);
            main.postDelayed(reviewTimeout,8000);
            try {
                reviewEngine=new TextToSpeech(getContext(), status->main.post(()-> {
                    if (reviewCall != call) return;
                    if (status != TextToSpeech.SUCCESS || reviewEngine == null) { finishReview(call,false); return; }
                    try {
                        Locale desired=Locale.forLanguageTag(lang);
                        Voice selected=null;
                        java.util.Set<Voice> voices=reviewEngine.getVoices();
                        if (voices != null) for (Voice voice:voices) {
                            if (!voice.isNetworkConnectionRequired() && voice.getLocale().getLanguage().equals(desired.getLanguage()) &&
                                    (voice.getFeatures() == null || !voice.getFeatures().contains("notInstalled"))) {
                                if (selected == null || voice.getLocale().equals(desired)) selected=voice;
                                if (voice.getLocale().equals(desired)) break;
                            }
                        }
                        if (selected == null || reviewEngine.setVoice(selected) != TextToSpeech.SUCCESS) { finishReview(call,false); return; }
                        reviewEngine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override public void onStart(String id) {}
                            @Override public void onDone(String id) { main.post(()->finishReview(call,true)); }
                            @Override public void onError(String id) { main.post(()->finishReview(call,false)); }
                        });
                        if (reviewEngine.speak(words,TextToSpeech.QUEUE_FLUSH,null,"vital-review") != TextToSpeech.SUCCESS) finishReview(call,false);
                    } catch(RuntimeException e) { finishReview(call,false); }
                }));
            } catch(RuntimeException e) { finishReview(call,false); }
        });
    }

    private void reviewResult(PluginCall call, boolean spoken) {
        JSObject result=new JSObject();
        result.put("spoken",spoken);
        call.resolve(result);
    }

    private void finishReview(PluginCall call, boolean spoken) {
        if (reviewCall != call) return;
        reviewCall=null;
        if (reviewTimeout != null) { main.removeCallbacks(reviewTimeout); reviewTimeout=null; }
        if (reviewEngine != null) {
            try { reviewEngine.stop(); } catch(RuntimeException ignored) {}
            try { reviewEngine.shutdown(); } catch(RuntimeException ignored) {}
            reviewEngine=null;
        }
        reviewResult(call,spoken);
    }

    private void fail(PluginCall call, String reason) {
        if (pending != call) return;
        finish();
        call.reject(reason);
    }

    private void finish() {
        // Clear the identity before cancellation, so an old service callback cannot affect the
        // next capture. All access is serialized on the main looper.
        pending = null;
        if (timeout != null) { main.removeCallbacks(timeout); timeout = null; }
        if (recognizer != null) {
            SpeechRecognizer old = recognizer;
            recognizer = null;
            try { old.cancel(); } catch (RuntimeException ignored) {}
            try { old.destroy(); } catch (RuntimeException ignored) {}
        }
    }

    private void cancelPending() {
        if (pending != null) fail(pending, "cancelled");
        if (reviewCall != null) finishReview(reviewCall,false);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        main.post(() -> { cancelPending(); call.resolve(); });
    }

    @Override protected void handleOnPause() {
        main.post(this::cancelPending);
        super.handleOnPause();
    }

    @Override protected void handleOnDestroy() {
        main.post(this::cancelPending);
        super.handleOnDestroy();
    }
}

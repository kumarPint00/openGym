package ch.duartesantos.opengym;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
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

/** Two separate, user-initiated English speech captures for voice set entry and confirmation.
 * No default/cloud recognizer fallback, partial transcription, file, storage, or network API. */
@CapacitorPlugin(name = "VitalSetSpeech", permissions = {
    @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
})
public class VitalSetSpeechPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private PluginCall pending;
    private Runnable timeout;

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
            if (!supported()) { call.reject("unsupported"); return; }
            if (getPermissionState("microphone") != PermissionState.GRANTED) { call.reject("permission"); return; }
            if (pending != null) { call.reject("busy"); return; }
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
                    @Override public void onError(int error) { fail(call, "recognition-unavailable"); }
                    @Override public void onResults(Bundle results) {
                        if (pending != call) return;
                        ArrayList<String> texts = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        JSArray alternatives = new JSArray();
                        if (texts != null) for (String text : texts) {
                            // Reject a malformed alternative instead of dropping the top hypothesis.
                            if (text == null || text.length() > 140) { fail(call, "recognition-unavailable"); return; }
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
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US");
                intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
                timeout = () -> fail(call, "timeout");
                main.postDelayed(timeout, 12000);
                recognizer.startListening(intent);
            } catch (RuntimeException e) { fail(call, "recognition-unavailable"); }
        });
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

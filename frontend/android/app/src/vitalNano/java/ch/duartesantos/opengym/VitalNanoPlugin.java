package ch.duartesantos.opengym;

import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.genai.common.DownloadCallback;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.prompt.Candidate;
import com.google.mlkit.genai.prompt.Generation;
import com.google.mlkit.genai.prompt.GenerateContentRequest;
import com.google.mlkit.genai.prompt.GenerateContentResponse;
import com.google.mlkit.genai.prompt.TextPart;
import com.google.mlkit.genai.prompt.java.GenerativeModelFutures;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * AICore system service, never a network LLM. No prompt or response logging. No startup download,
 * no key, no hidden fallback. Only one bounded job at a time; the TS/JS pipeline remains the
 * authority deciding whether the model's plain JSON is safe to present to the person.
 */
@CapacitorPlugin(name = "VitalNano")
public final class VitalNanoPlugin extends Plugin {
    static final int MAX_PROMPT_CHARS = 24000;
    static final int MAX_OUTPUT = 1600;
    static final long TIMEOUT_SECONDS = 120;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile ListenableFuture<?> running;
    private volatile String generationId;
    private volatile boolean cancelled;
    private volatile boolean destroyed;

    private GenerativeModelFutures model() {
        return GenerativeModelFutures.from(Generation.INSTANCE.getClient());
    }

    private static String status(int value) {
        if (value == FeatureStatus.AVAILABLE) return "available";
        if (value == FeatureStatus.DOWNLOADING) return "downloading";
        if (value == FeatureStatus.DOWNLOADABLE) return "downloadable";
        return "unavailable";
    }

    @PluginMethod public void status(PluginCall call) {
        if (Build.VERSION.SDK_INT < 26 || destroyed) { reply(call, "unavailable"); return; }
        if (busy.get()) { reply(call, "busy"); return; }
        worker.execute(() -> {
            try {
                reply(call, status(model().checkStatus().get(15, TimeUnit.SECONDS)));
            } catch (Exception | LinkageError ignored) { reply(call, "unavailable"); }
        });
    }

    @PluginMethod public void download(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("confirmed")) || Build.VERSION.SDK_INT < 26 || destroyed) {
            reply(call, "unavailable"); return;
        }
        if (!busy.compareAndSet(false, true)) { reply(call, "busy"); return; }
        worker.execute(() -> {
            try {
                GenerativeModelFutures local = model();
                String state = status(local.checkStatus().get(15, TimeUnit.SECONDS));
                if (!"downloadable".equals(state)) { reply(call, state); return; }
                // Start-only. AICore manages the shared model download. Return immediately;
                // the UI may poll status separately. No profile is passed on this path.
                ListenableFuture<Void> task = local.download(new DownloadCallback() {});
                task.addListener(() -> {}, Runnable::run);
                reply(call, "downloading");
            } catch (Exception | LinkageError ignored) { reply(call, "unavailable"); }
            finally { busy.set(false); }
        });
    }

    @PluginMethod public void generate(PluginCall call) {
        String prompt = call.getString("prompt", "");
        String id = call.getString("requestId", "");
        int requested = call.getInt("maxTokens", 1024);
        if (Build.VERSION.SDK_INT < 26 || destroyed || prompt.isEmpty() || prompt.length() > MAX_PROMPT_CHARS
                || id.isEmpty() || id.length() > 80 || requested < 64) {
            reply(call, "invalid"); return;
        }
        if (!busy.compareAndSet(false, true)) { reply(call, "busy"); return; }
        generationId = id;
        cancelled = false;
        worker.execute(() -> {
            try {
                GenerativeModelFutures local = model();
                if (local.checkStatus().get(15, TimeUnit.SECONDS) != FeatureStatus.AVAILABLE) {
                    reply(call, "unavailable"); return;
                }
                if (cancelled) { reply(call, "cancelled"); return; }
                // Measure the entire request; never silently truncate constraints to fit.
                GenerateContentRequest.Builder builder = new GenerateContentRequest.Builder(new TextPart(prompt));
                builder.setTemperature(0.1f);
                builder.setCandidateCount(1);
                builder.setEnableThinking(false);
                int want = Math.min(requested, MAX_OUTPUT);
                builder.setMaxOutputTokens(want);
                int tokens = local.countTokens(builder.build()).get(20, TimeUnit.SECONDS).getTotalTokens();
                int limit = local.getTokenLimit().get(10, TimeUnit.SECONDS);
                int budget = Math.min(want, limit - tokens - 64);
                // The actual device context is authoritative. Fail closed if there's too little
                // room for the requested structured answer rather than generating partial JSON.
                if (budget < Math.min(want, 512)) { reply(call, "context"); return; }
                builder.setMaxOutputTokens(budget);
                if (cancelled) { reply(call, "cancelled"); return; }
                ListenableFuture<GenerateContentResponse> f = local.generateContent(builder.build());
                running = f;
                if (cancelled) f.cancel(true);
                GenerateContentResponse response = f.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (cancelled) { reply(call, "cancelled"); return; }
                if (response.getCandidates().isEmpty()) { reply(call, "empty"); return; }
                Candidate candidate = response.getCandidates().get(0);
                String result = candidate.getText();
                if (result == null || result.trim().isEmpty() || result.length() > MAX_PROMPT_CHARS) {
                    reply(call, "empty"); return;
                }
                JSObject out = new JSObject();
                out.put("status", "ok");
                out.put("text", result);
                out.put("inputTokens", tokens);
                out.put("outputBudget", budget);
                call.resolve(out);
            } catch (TimeoutException ignored) {
                ListenableFuture<?> f = running;
                if (f != null) f.cancel(true);
                reply(call, "timeout");
            } catch (Exception | LinkageError ignored) {
                reply(call, cancelled ? "cancelled" : "unavailable");
            } finally {
                running = null; generationId = null; busy.set(false);
            }
        });
    }

    @PluginMethod public void cancel(PluginCall call) {
        if (generationId != null && generationId.equals(call.getString("requestId", ""))) {
            cancelled = true;
            ListenableFuture<?> task = running;
            if (task != null) task.cancel(true);
        }
        call.resolve();
    }

    private void reply(PluginCall call, String status) {
        JSObject out = new JSObject();
        out.put("status", status);
        call.resolve(out);
    }

    @Override protected void handleOnDestroy() {
        destroyed = true;
        cancelled = true;
        ListenableFuture<?> task = running;
        if (task != null) task.cancel(true);
        worker.shutdownNow();
        super.handleOnDestroy();
    }
}

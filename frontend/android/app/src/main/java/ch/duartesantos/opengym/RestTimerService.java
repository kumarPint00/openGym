package ch.duartesantos.opengym;

import android.app.Notification;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.content.SharedPreferences;
import java.util.UUID;
import org.json.JSONObject;

/**
 * Foreground while a rest is running. Shows one clock and one bar, and applies the same controls
 * as the in-app timer. Older cards use a system Chronometer and coarser refreshes in front;
 * the Android 16 workout rest card refreshes its explicit title and single bar each visible second.
 * See RestCountdownPlan for sleep behavior.
 */
public class RestTimerService extends Service {
    // Up between onCreate and onDestroy: the workout card (WorkoutNotification) shares this
    // service's notification id and must not post over it while a rest is on.
    private static volatile boolean alive;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private static final String PREFS = "opengym_rest_service";
    private static final String SNAPSHOT = "snapshot";
    static final String EXTRA_GENERATION = "restGeneration";
    private static volatile String controlGeneration = "";
    private String generation = "";
    private String ownerWid = "";
    private long endsAt;
    private long totalMs;
    private long pausedLeft;
    private boolean paused;
    private boolean running;
    private String pauseLabel = "Pause";
    private String resumeLabel = "Resume";
    private String minusLabel = "\u2212 15s";
    private String plusLabel = "+ 15s";
    private String skipLabel = "Skip";
    private int accent = 0xFFA3E635;
    private int ink = 0xFF0C0E12;
    private PowerManager.WakeLock cpu;
    private PowerManager power;
    private BroadcastReceiver screenOn;
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!running || paused || endsAt <= 0) return;
            long left = endsAt - System.currentTimeMillis();
            if (left <= 0) {
                reachEnd();
                return;
            }
            // Screen off: nobody sees the card, and the notification is refreshed as soon as the display wakes.
            // Turning the screen on runs this loop at once (screenOn), so the bar catches up.
            boolean interactive = interactive();
            if (interactive) show();
            boolean explicitTitle = Build.VERSION.SDK_INT >= 36 && WorkoutNotification.active(RestTimerService.this) && WorkoutNotification.channelAllowed(RestTimerService.this);
            handler.postDelayed(this, RestCountdownPlan.notificationTickMs(
                    left, interactive, RestAlertPlugin.appInFront(), explicitTitle));
        }
    };

    static boolean isRunning() {
        return alive;
    }

    static String controlGeneration() { return controlGeneration; }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** An old alarm's audio may finish after the user has already started a different rest. */
    static boolean pausedAlarm(Context ctx, long at) {
        JSONObject s = WorkoutCard.parse(prefs(ctx).getString(SNAPSHOT, ""));
        return s != null && RestCountdownPlan.pausedAlarm(s.optBoolean("paused", false), s.optLong("endsAt", 0), at);
    }

    static boolean mayStopForDeadline(Context ctx, long at) {
        JSONObject s = WorkoutCard.parse(prefs(ctx).getString(SNAPSHOT, ""));
        return s == null || (!s.optBoolean("paused", false) && s.optLong("endsAt", 0) == at);
    }

    static void clearSaved(Context ctx) {
        prefs(ctx).edit().remove(SNAPSHOT).commit();
    }

    /** One saved deadline per countdown, never periodic disk writes. */
    private void save() {
        try {
            JSONObject s = new JSONObject();
            s.put("generation", generation); s.put("ownerWid", ownerWid); s.put("endsAt", endsAt);
            s.put("totalMs", totalMs); s.put("pausedLeft", pausedLeft); s.put("paused", paused);
            s.put("pause", pauseLabel); s.put("resume", resumeLabel); s.put("minus", minusLabel);
            s.put("plus", plusLabel); s.put("skip", skipLabel); s.put("accent", accent); s.put("ink", ink);
            prefs(this).edit().putString(SNAPSHOT, s.toString()).commit();
        } catch (Exception ignored) { /* The page also persists its timer. */ }
    }

    private boolean restore() {
        JSONObject s = WorkoutCard.parse(prefs(this).getString(SNAPSHOT, ""));
        if (s == null) return false;
        endsAt = s.optLong("endsAt", 0); totalMs = s.optLong("totalMs", 0);
        paused = s.optBoolean("paused", false); pausedLeft = s.optLong("pausedLeft", 0);
        generation = s.optString("generation", "");
        ownerWid = s.optString("ownerWid", "");
        if (generation.isEmpty() || totalMs <= 0 || (paused ? pausedLeft <= 0 : endsAt <= System.currentTimeMillis())) {
            clearSaved(this);
            return false;
        }
        pauseLabel = s.optString("pause", pauseLabel); resumeLabel = s.optString("resume", resumeLabel);
        minusLabel = s.optString("minus", minusLabel); plusLabel = s.optString("plus", plusLabel);
        skipLabel = s.optString("skip", skipLabel); accent = s.optInt("accent", accent); ink = s.optInt("ink", ink);
        controlGeneration = generation;
        running = true;
        if (!paused) holdCpuUntilEnd();
        show();
        if (!paused) tick.run();
        return true;
    }

    static boolean matchesGeneration(String current, String incoming) {
        return current != null && !current.isEmpty() && current.equals(incoming);
    }

    private int restartPolicy() { return running ? START_STICKY : START_NOT_STICKY; }

    @Override
    public void onCreate() {
        super.onCreate();
        alive = true;
        power = (PowerManager) getSystemService(POWER_SERVICE);
        screenOn = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (!running || paused) return;
                handler.removeCallbacks(tick);
                tick.run();
            }
        };
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screenOn, f, Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(screenOn, f);
        } catch (Exception e) {
            screenOn = null;
        }
    }

    private boolean interactive() {
        try {
            return power == null || power.isInteractive();
        } catch (Exception e) {
            return true;
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            if (restore()) return START_STICKY;
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        boolean control = RestAlert.ACTION_SKIP.equals(action) || RestAlert.ACTION_PAUSE.equals(action)
                || RestAlert.ACTION_MINUS.equals(action) || RestAlert.ACTION_PLUS.equals(action);
        if (control) {
            if (!running) restore();
            String currentWid = WorkoutNotification.wid(WorkoutNotification.attributes(this));
            if (!running || !matchesGeneration(generation, intent.getStringExtra(EXTRA_GENERATION))
                    || (!ownerWid.isEmpty() && !currentWid.isEmpty() && !ownerWid.equals(currentWid))) {
                if (!running) stopSelf(startId);
                return restartPolicy();
            }
        }
        if (RestAlert.ACTION_ACCENT.equals(action)) {
            if (!running) {
                // Only this start: a countdown asked for right behind it must still come up.
                stopSelf(startId);
                return START_NOT_STICKY;
            }
            accent = intent.getIntExtra("accent", accent);
            ink = intent.getIntExtra("ink", ink);
            RestAlert.setAccentColor(accent, ink);
            save();
            show();
            return restartPolicy();
        }
        if (RestAlert.ACTION_REFRESH.equals(action)) {
            if (running) show();
            else stopSelf(startId);
            return restartPolicy();
        }
        if (RestAlert.ACTION_HOLD.equals(action)) {
            long left = intent.getLongExtra("leftMs", 0);
            if (!running && left > 0) {
                // Cold launch with a paused rest: there is no ticking service to receive hold().
                generation = UUID.randomUUID().toString();
                ownerWid = WorkoutNotification.wid(WorkoutNotification.attributes(this));
                controlGeneration = generation;
                endsAt = System.currentTimeMillis() + left;
                totalMs = Math.max(left, intent.getLongExtra("totalMs", left));
                running = true;
            }
            if (running) hold(left, intent.getLongExtra("totalMs", 0));
            else stopSelf(startId);
            return restartPolicy();
        }
        if (RestAlert.ACTION_SKIP.equals(action)) {
            finishSkip();
            return START_NOT_STICKY;
        }
        if (RestAlert.ACTION_PAUSE.equals(action)) {
            if (running) togglePause();
            return restartPolicy();
        }
        if (RestAlert.ACTION_MINUS.equals(action)) {
            if (running) nudge(-15_000);
            return restartPolicy();
        }
        if (RestAlert.ACTION_PLUS.equals(action)) {
            if (running) nudge(15_000);
            return restartPolicy();
        }
        long nextEnd = intent == null ? 0 : intent.getLongExtra("endsAt", 0);
        if (nextEnd <= System.currentTimeMillis()) {
            // startForegroundService promised a foreground service: stopping without one crashes the app.
            show();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }
        generation = UUID.randomUUID().toString();
        ownerWid = WorkoutNotification.wid(WorkoutNotification.attributes(this));
        controlGeneration = generation;
        endsAt = nextEnd;
        long passed = intent.getLongExtra("totalMs", 0);
        totalMs = passed > 0 ? passed : Math.max(1000, endsAt - System.currentTimeMillis());
        paused = false;
        running = true;
        holdCpuUntilEnd();
        pauseLabel = text(intent, "pause", pauseLabel);
        resumeLabel = text(intent, "resume", resumeLabel);
        minusLabel = text(intent, "minus", minusLabel);
        plusLabel = text(intent, "plus", plusLabel);
        skipLabel = text(intent, "skip", skipLabel);
        if (intent != null && intent.hasExtra("accent")) accent = intent.getIntExtra("accent", accent);
        if (intent != null && intent.hasExtra("ink")) ink = intent.getIntExtra("ink", ink);
        handler.removeCallbacks(tick);
        // A foreground service must post its card now, whether or not the screen is on, and before
        // the first tick: one that finds the end already past stops without showing it.
        save();
        show();
        tick.run();
        return restartPolicy();
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(tick);
        releaseCpu();
        if (screenOn != null) {
            try { unregisterReceiver(screenOn); } catch (Exception ignored) { /* not registered */ }
            screenOn = null;
        }
        endsAt = 0;
        stopForegroundCompat();
        alive = false;
        controlGeneration = "";
        // The rest is over (or skipped): the workout card takes the notification back.
        WorkoutNotification.post(getApplicationContext());
        super.onDestroy();
    }

    private void togglePause() {
        if (!paused) {
            pausedLeft = Math.max(0, endsAt - System.currentTimeMillis());
            paused = true;
            handler.removeCallbacks(tick);
            releaseCpu();
            save(); // an alarm already dispatched into a receiver must see the paused state.
            RestAlert.cancelAlarmOnly(this, RestAlert.NOTIFICATION_ID);
        } else {
            endsAt = System.currentTimeMillis() + pausedLeft;
            paused = false;
            save();
            holdCpuUntilEnd();
            RestAlert.updateAlarm(this, endsAt);
            handler.removeCallbacks(tick);
            tick.run();
        }
        save();
        show();
        emit("pause");
    }

    /**
     * Paused in the app. The clock stops at the time the app holds, so the two read the same,
     * and the button offers Resume. No event goes back: the app made this change. The plugin
     * has already called off the alarm.
     */
    private void hold(long leftMs, long total) {
        if (leftMs <= 0) return;
        paused = true;
        pausedLeft = leftMs;
        if (total > 0) totalMs = total;
        handler.removeCallbacks(tick);
        releaseCpu();
        save();
        show();
    }

    private void nudge(long deltaMs) {
        long now = System.currentTimeMillis();
        // endsAt may already be in the past when +15 lands on the last second.
        // Adding the delta to that old deadline would leave the clock stuck.
        long left = paused ? pausedLeft : Math.max(0, endsAt - now);
        left = Math.min(RestCountdownPlan.MAX_REST_MS, left + deltaMs);
        if (left > totalMs) totalMs = left;
        if (left <= 0) {
            finishSkip();
            return;
        }
        if (paused) pausedLeft = left;
        else {
            endsAt = now + left;
            holdCpuUntilEnd();
            RestAlert.updateAlarm(this, endsAt);
            handler.removeCallbacks(tick);
            handler.post(tick);
        }
        save();
        show();
        emit("adjust");
    }

    /**
     * The end, reached by this countdown. The alert (or, with the app on screen, just the end of
     * this card) comes from RestAlert, which stops this service once it is up. The CPU is held
     * until then (a short lock when the rest itself held none): letting go here could let the
     * phone sleep before that alert holds its own, with the alarm already called off.
     */
    private void reachEnd() {
        running = false;
        clearSaved(this);
        holdCpuBriefly();
        RestAlert.fireFromCountdown(getApplicationContext(), endsAt);
    }

    /**
     * With exact alarms allowed, the alarm wakes the phone at the end (also in Doze) and
     * RestAlert.fire holds the CPU for the alert, so the rest itself holds nothing. Without
     * them the alarm may come most of a rest late: then the CPU is kept running until the end,
     * and ten seconds past it, so this countdown sounds the end on time with the screen off.
     * Released on pause, on skip and when the service stops after the end.
     */
    private void holdCpuUntilEnd() {
        long hold = RestCountdownPlan.cpuHoldMs(
                RestAlert.exactAllowed(this), endsAt - System.currentTimeMillis());
        if (hold <= 0) {
            releaseCpu();
            return;
        }
        try {
            if (cpu == null) {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                cpu = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "opengym:rest-countdown");
                cpu.setReferenceCounted(false);
            }
            cpu.acquire(hold);
        } catch (Exception ignored) { /* the alarm is still set */ }
    }

    private void holdCpuBriefly() {
        try {
            if (cpu == null) {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                cpu = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "opengym:rest-countdown");
                cpu.setReferenceCounted(false);
            }
            if (!cpu.isHeld()) cpu.acquire(RestCountdownPlan.END_GRACE_MS);
        } catch (Exception ignored) { /* the alert takes its own */ }
    }

    private void releaseCpu() {
        try {
            if (cpu != null && cpu.isHeld()) cpu.release();
        } catch (Exception ignored) { /* already released by its timeout */ }
    }

    private void finishSkip() {
        running = false;
        handler.removeCallbacks(tick);
        releaseCpu();
        // Skipped before a hold that starts by itself: its count-in rings now, and the chain goes
        // on from here (RestAlert.chainNext). The page hears when (endsAt is the skip's time).
        boolean chained = RestAlert.hasCues();
        long now = System.currentTimeMillis();
        RestAlert.cancelAlarmOnly(this, RestAlert.NOTIFICATION_ID);
        clearSaved(this);
        // Exactly one delivery path. The persistent workout event is applied on the page
        // (whether awake or recreated); standalone timers retain the legacy live callback.
        if (!WorkoutCardReceiver.restFromService(getApplicationContext(), now, 0, 0, false, "skip", now))
            RestAlertPlugin.emit("skip", now, 0, 0, false);
        if (chained) RestAlert.fireFromCountdown(getApplicationContext(), now);
        stopForegroundCompat();
        stopSelf();
    }

    private void emit(String type) {
        long left = paused ? pausedLeft : Math.max(0, endsAt - System.currentTimeMillis());
        if (!WorkoutCardReceiver.restFromService(getApplicationContext(), endsAt, totalMs, left,
                paused, type, System.currentTimeMillis())) RestAlertPlugin.emit(type, endsAt, totalMs, left, paused);
    }

    private void show() {
        try {
            long left = paused ? pausedLeft : Math.max(0, endsAt - System.currentTimeMillis());
            // A workout card is up: on Android 16 the rest uses a standard ongoing card, older phones keep
            // the rest card with the set after it on top.
            boolean card = WorkoutNotification.active(this) && WorkoutNotification.channelAllowed(this);
            Notification n = card && Build.VERSION.SDK_INT >= 36
                    ? WorkoutNotification.rest(this, left, totalMs, paused, pauseLabel, resumeLabel, plusLabel, skipLabel)
                    : null;
            if (n == null) n = RestAlert.countdownNotification(
                    this, left, totalMs, paused, pauseLabel, resumeLabel, minusLabel, plusLabel, skipLabel, accent, ink,
                    card ? WorkoutNotification.upNext(this) : null);
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(RestAlert.COUNTDOWN_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(RestAlert.COUNTDOWN_ID, n);
            }
        } catch (Exception e) {
            stopSelf();
        }
    }

    private static String text(Intent intent, String key, String fallback) {
        if (intent == null) return fallback;
        String v = intent.getStringExtra(key);
        return v == null || v.isEmpty() ? fallback : v;
    }

    @SuppressWarnings("deprecation")
    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
    }
}

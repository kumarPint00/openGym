package ch.duartesantos.opengym;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.NumberFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Five dedicated, read-only Android launcher widgets. The configurable/logger widget remains
 * unchanged. Snapshot frames are generated from completed workouts on-device, and no raw
 * workout or profile data is accessed by the widgets. A frame is only displayed on its own date. */
public abstract class VitalProgressWidgetProvider extends AppWidgetProvider {
    enum Kind { STREAK, MONTH, STREAK_CALENDAR, WEEKLY, MONTHLY }
    abstract Kind kind();

    public static final class Streak extends VitalProgressWidgetProvider {
        @Override Kind kind() { return Kind.STREAK; }
    }
    public static final class MonthCalendar extends VitalProgressWidgetProvider {
        @Override Kind kind() { return Kind.MONTH; }
    }
    public static final class StreakCalendar extends VitalProgressWidgetProvider {
        @Override Kind kind() { return Kind.STREAK_CALENDAR; }
    }
    public static final class Weekly extends VitalProgressWidgetProvider {
        @Override Kind kind() { return Kind.WEEKLY; }
    }
    public static final class Monthly extends VitalProgressWidgetProvider {
        @Override Kind kind() { return Kind.MONTHLY; }
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(context, manager, id, kind());
    }
    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        draw(context, manager, id, kind());
    }
    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        refresh(context, manager, Streak.class, Kind.STREAK);
        refresh(context, manager, MonthCalendar.class, Kind.MONTH);
        refresh(context, manager, StreakCalendar.class, Kind.STREAK_CALENDAR);
        refresh(context, manager, Weekly.class, Kind.WEEKLY);
        refresh(context, manager, Monthly.class, Kind.MONTHLY);
    }
    private static void refresh(Context c, AppWidgetManager m, Class<?> cls, Kind kind) {
        for (int id : m.getAppWidgetIds(new ComponentName(c, cls))) draw(c,m,id,kind);
    }
    private static String word(JSONObject j, String key, String fallback) {
        String s = j == null ? "" : j.optString(key, "");
        return s.isEmpty() ? fallback : s;
    }
    private static int layout(Kind k) {
        if (k == Kind.STREAK) return R.layout.widget_vital_streak;
        if (k == Kind.WEEKLY) return R.layout.widget_vital_weekly;
        if (k == Kind.MONTHLY) return R.layout.widget_vital_monthly;
        return R.layout.widget_vital_calendar;
    }
    private static void draw(Context c, AppWidgetManager m, int id, Kind kind) {
        try { m.updateAppWidget(id, build(c,id,kind)); } catch(Exception ignored) { /* launcher removed widget */ }
    }
    static RemoteViews build(Context context, int id, Kind kind) {
        RemoteViews v = new RemoteViews(context.getPackageName(), layout(kind));
        JSONObject snapshot = OpenGymWidgetProvider.snapshot(context);
        JSONObject progress = snapshot == null ? null : snapshot.optJSONObject("vitalProgress");
        JSONObject frames = progress == null ? null : progress.optJSONObject("frames");
        JSONObject labels = progress == null ? null : progress.optJSONObject("labels");
        JSONObject f = frames == null ? null : frames.optJSONObject(OpenGymWidgetProvider.today());
        if (progress != null && progress.optInt("version",0) != 1) f = null;
        v.setOnClickPendingIntent(R.id.vital_widget_root, OpenGymWidgetProvider.open(context,"opengym://stats",id*8+5));
        // Always keep a visible, actionable placeholder rather than presenting stale metrics as fresh.
        if (f == null) {
            v.setViewVisibility(R.id.vital_widget_content, View.GONE);
            v.setViewVisibility(R.id.vital_widget_message, View.VISIBLE);
            v.setTextViewText(R.id.vital_widget_message, word(labels,"refresh",context.getString(R.string.vital_widget_refresh)));
            return v;
        }
        v.setViewVisibility(R.id.vital_widget_content, View.VISIBLE);
        v.setViewVisibility(R.id.vital_widget_message, View.GONE);
        int background = context.getColor(R.color.widget_bg);
        int accent = OpenGymWidgetProvider.readableOn(OpenGymWidgetProvider.accentOf(snapshot), background);
        Locale locale = Locale.forLanguageTag(word(progress,"locale","en"));
        if(kind == Kind.STREAK) {
            v.setTextViewText(R.id.vital_widget_title,word(f,"streakLabel",context.getString(R.string.widget_kind_streak)));
            v.setTextViewText(R.id.vital_widget_streak,word(f,"streak","0"));
            v.setTextColor(R.id.vital_widget_streak,context.getColor(R.color.widget_flame));
            return v;
        }
        if(kind == Kind.MONTH || kind == Kind.STREAK_CALENDAR || kind == Kind.MONTHLY) {
            v.setTextViewText(R.id.vital_widget_title,word(f,"month",""));
            v.setImageViewBitmap(R.id.vital_widget_calendar, calendar(context, f,kind==Kind.STREAK_CALENDAR,accent,locale));
            String dates=word(f,"completedDays",word(labels,"none",context.getString(R.string.vital_widget_empty)));
            v.setContentDescription(R.id.vital_widget_calendar, word(f,"month","") + " · " + word(labels,"trainingDays",context.getString(R.string.vital_widget_days)) + ": " + dates);
        }
        if(kind == Kind.STREAK_CALENDAR) {
            v.setTextViewText(R.id.vital_widget_streak,"🔥 "+word(f,"streak","0"));
            v.setViewVisibility(R.id.vital_widget_streak,View.VISIBLE);
            v.setTextColor(R.id.vital_widget_streak,context.getColor(R.color.widget_flame));
            v.setContentDescription(R.id.vital_widget_streak,word(f,"streakLabel","Week streak")+": "+word(f,"streak","0"));
        } else if(kind == Kind.MONTH) v.setViewVisibility(R.id.vital_widget_streak,View.GONE);
        if(kind==Kind.WEEKLY || kind==Kind.MONTHLY) {
            if(kind==Kind.WEEKLY) v.setTextViewText(R.id.vital_widget_title,word(labels,"week",context.getString(R.string.vital_widget_weekly)));
            boolean partial = f.optBoolean(kind==Kind.WEEKLY?"weeklyPartial":"monthlyPartial");
            String compare = word(labels,kind==Kind.WEEKLY?"weekCompare":"monthCompare",context.getString(R.string.vital_widget_compare));
            v.setTextViewText(R.id.vital_widget_comparison,compare + (partial ? "*" : ""));
            fillMetrics(v,f.optJSONArray(kind==Kind.WEEKLY?"weekly":"monthly"),context.getColor(R.color.widget_text_2));
            if(kind==Kind.WEEKLY){
                v.setTextViewText(R.id.vital_widget_start,word(labels,"start",context.getString(R.string.vital_widget_start)));
                v.setOnClickPendingIntent(R.id.vital_widget_start,OpenGymWidgetProvider.open(context,"opengym://start?pick=1",id*8+6));
            }
            v.setContentDescription(R.id.vital_widget_comparison, compare + ". " + word(labels,"sameDays","Compared with the same elapsed days of the previous period") + (partial ? ". " + word(labels,"partial",context.getString(R.string.vital_widget_partial)) : ""));
        }
        return v;
    }
    private static void fillMetrics(RemoteViews v, JSONArray rows, int muted) {
        final int[] value={R.id.vital_metric_value_0,R.id.vital_metric_value_1,R.id.vital_metric_value_2};
        final int[] label={R.id.vital_metric_label_0,R.id.vital_metric_label_1,R.id.vital_metric_label_2};
        final int[] delta={R.id.vital_metric_delta_0,R.id.vital_metric_delta_1,R.id.vital_metric_delta_2};
        for(int i=0;i<3;i++){
            JSONObject r=rows==null?null:rows.optJSONObject(i);
            v.setTextViewText(value[i],word(r,"value","—"));
            v.setTextViewText(label[i],word(r,"label",""));
            v.setTextViewText(delta[i],word(r,"delta","—"));
            v.setTextColor(delta[i],muted);
            v.setContentDescription(value[i],word(r,"label","")+": "+word(r,"value","—")+", "+word(r,"delta","—"));
        }
    }

    /** Fixed small bitmap, scaled by the launcher. Dates/dots are supplied by the bounded
     * JavaScript calendar model; no guessed date offsets, and no private details in the image. */
    static Bitmap calendar(Context context, JSONObject f, boolean dots, int accent, Locale locale) {
        final int width=420,height=336;
        Bitmap bmp=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(bmp);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTypeface(Typeface.create("sans-serif",Typeface.NORMAL)); p.setTextAlign(Paint.Align.CENTER);
        int normal=context.getColor(R.color.widget_text), muted=context.getColor(R.color.widget_text_2);
        int ink=OpenGymWidgetProvider.contrast(accent,0xFF121212)>=4.5?0xFF121212:0xFFFFFFFF;
        JSONArray weekdays=f.optJSONArray("weekdays"), days=f.optJSONArray("calendar");
        float dx=width/7f, dy=43f;
        p.setTextSize(24); p.setColor(muted);
        for(int j=0;j<7;j++) canvas.drawText(weekdays==null?"":weekdays.optString(j,""),dx*(j+0.5f),25,p);
        NumberFormat number=NumberFormat.getIntegerInstance(locale);
        for(int i=0;i<42;i++){
            JSONObject cell=days==null?null:days.optJSONObject(i);
            if(cell==null)continue;
            float x=dx*(i%7+0.5f),y=55f+dy*(i/7);
            boolean done=cell.optBoolean("done"), future=cell.optBoolean("future"), today=cell.optBoolean("today");
            if(done||dots){
                p.setColor(done?accent:(future?context.getColor(R.color.widget_line):muted));
                if(!done) p.setAlpha(future?42:90);
                canvas.drawCircle(x,y,17,p);p.setAlpha(255);
            }
            if(today){p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.8f);p.setColor(accent);canvas.drawCircle(x,y,20,p);p.setStyle(Paint.Style.FILL);}
            if(dots){
                if(done){p.setColor(ink);p.setStrokeWidth(3.4f);p.setStrokeCap(Paint.Cap.ROUND);canvas.drawLine(x-8,y,x-2,y+6,p);canvas.drawLine(x-2,y+6,x+9,y-7,p);}
            }else{
                p.setColor(done?ink:future?muted:normal);p.setTextSize(23);
                if(future)p.setAlpha(120);
                canvas.drawText(number.format(cell.optInt("day")),x,y-(p.ascent()+p.descent())/2f,p);p.setAlpha(255);
            }
        }
        return bmp;
    }
}

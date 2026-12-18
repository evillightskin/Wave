package com.lightskinsuicide.wave;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Wave on the home screen: the song that's playing, with previous, play/pause and next. Tapping anywhere else opens Wave.
 * The buttons talk to Wave's page while Wave is open (also in the background); when Wave is closed they open it, because a
 * closed app can't start playing by itself.
 */
public class WaveWidget extends AppWidgetProvider {
    private static final String ACT_PREV = "com.lightskinsuicide.wave.W_PREV", ACT_TOGGLE = "com.lightskinsuicide.wave.W_TOGGLE", ACT_NEXT = "com.lightskinsuicide.wave.W_NEXT";
    private static final String PREFS = "wave_widget";
    private static Bitmap art;   // (kept small: a widget's picture travels through the system)

    /** From the playback service: what's playing changed. */
    static void push(Context c, String title, String artist, boolean playing, boolean has, Bitmap cover) {
        Context app = c.getApplicationContext();
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("title", has ? title : "").putString("artist", has ? artist : "").apply();
        art = has && cover != null ? small(cover) : null;
        draw(app, playing && has);
    }

    /** Wave was closed: the buttons open it from now on. */
    static void idle(Context c) { draw(c.getApplicationContext(), false); }

    private static Bitmap small(Bitmap b) {
        try {
            int m = Math.max(b.getWidth(), b.getHeight());
            if (m <= 200) return b;
            float k = 200f / m;
            return Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true);
        } catch (Throwable e) { return null; }
    }

    private static PendingIntent open(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 20, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static PendingIntent act(Context c, String a, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, WaveWidget.class).setAction(a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void draw(Context c, boolean playing) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            if (m == null) return;
            int[] ids = m.getAppWidgetIds(new ComponentName(c, WaveWidget.class));
            if (ids == null || ids.length == 0) return;
            SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String title = p.getString("title", ""), artist = p.getString("artist", "");
            boolean live = MainActivity.alive(), has = title != null && !title.isEmpty();
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_wave);
            v.setTextViewText(R.id.w_title, has ? title : "Wave");
            v.setTextViewText(R.id.w_artist, !has ? "Tap to open Wave" : (artist == null || artist.isEmpty()) ? (live ? "Wave" : "Tap to open Wave") : artist);
            if (art != null && has) v.setImageViewBitmap(R.id.w_art, art); else v.setImageViewResource(R.id.w_art, R.drawable.ic_stat_wave);
            v.setImageViewResource(R.id.w_toggle, playing && live ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
            v.setViewVisibility(R.id.w_prev, has ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.w_next, has ? View.VISIBLE : View.GONE);
            PendingIntent open = open(c);
            boolean wired = live && has;
            v.setOnClickPendingIntent(R.id.w_root, open);
            v.setOnClickPendingIntent(R.id.w_prev, wired ? act(c, ACT_PREV, 21) : open);
            v.setOnClickPendingIntent(R.id.w_toggle, wired ? act(c, ACT_TOGGLE, 22) : open);
            v.setOnClickPendingIntent(R.id.w_next, wired ? act(c, ACT_NEXT, 23) : open);
            m.updateAppWidget(ids, v);
        } catch (Throwable e) { /* no widget on the home screen, or the system refused the update */ }
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c.getApplicationContext(), PlaybackService.isPlaying()); }

    @Override public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (ACT_PREV.equals(a) || ACT_TOGGLE.equals(a) || ACT_NEXT.equals(a)) {
            if (MainActivity.alive()) {
                if (ACT_PREV.equals(a)) MainActivity.command("prev", null);
                else if (ACT_NEXT.equals(a)) MainActivity.command("next", null);
                else MainActivity.command(PlaybackService.isPlaying() ? "pause" : "play", null);
            } else draw(c.getApplicationContext(), false);   // (Wave was closed since the widget was drawn: the buttons open it now)
            return;
        }
        super.onReceive(c, i);
    }
}

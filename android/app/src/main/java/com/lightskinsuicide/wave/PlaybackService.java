package com.lightskinsuicide.wave;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Base64;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONObject;

/**
 * Keeps Wave playing when the screen is off or another app is open (Android stops apps in the background that aren't
 * playing in a "foreground service"), and gives Wave its player in the notifications and on the lock screen — with play,
 * pause, next, previous and a seek bar. Wave's page says what's playing; the buttons go back to the page.
 */
public class PlaybackService extends Service {
    private static final String CHANNEL = "playback";
    private static final int ID = 1;
    private static final String ACT_PREV = "wave.prev", ACT_TOGGLE = "wave.toggle", ACT_NEXT = "wave.next", ACT_STOP = "wave.stop";
    private static final Handler main = new Handler(Looper.getMainLooper());

    private static PlaybackService me;
    private static JSONObject last;
    private static Bitmap art;

    private MediaSessionCompat session;
    private PowerManager.WakeLock wake;
    private boolean noisyOn = false;
    private final BroadcastReceiver noisy = new BroadcastReceiver() {   // headphones unplugged: pause
        @Override public void onReceive(Context c, Intent i) { MainActivity.command("noisy", null); }
    };

    /** From Wave's page (any thread): what's playing now. */
    static void update(Context c, String json) {
        JSONObject st;
        try { st = new JSONObject(json); } catch (Exception e) { return; }
        Bitmap a = null;
        String data = st.optString("art", "");
        if (data.startsWith("data:")) {
            try { byte[] b = Base64.decode(data.substring(data.indexOf(',') + 1), Base64.DEFAULT); a = BitmapFactory.decodeByteArray(b, 0, b.length); } catch (Exception e) { a = null; }
        }
        final Bitmap newArt = a;
        final Context app = c.getApplicationContext();
        main.post(() -> {
            if (newArt != null) art = newArt;
            last = st;
            try { WaveWidget.push(app, st.optString("title", "Wave"), st.optString("artist", ""), st.optBoolean("playing"), st.optBoolean("has"), art); } catch (Throwable e) { /* no widget */ }
            if (!st.optBoolean("has")) { if (me != null) me.finish(); return; }
            if (me == null) {
                if (!st.optBoolean("playing")) return;   // (only playing starts the service — Android allows that while Wave is open)
                Intent i = new Intent(app, PlaybackService.class);
                try { ContextCompat.startForegroundService(app, i); } catch (Exception e) { /* not allowed right now */ }
            } else me.refresh();
        });
    }

    static void stopAll() { main.post(() -> { if (me != null) me.finish(); }); }

    /** Is a song playing right now? (the home-screen widget asks) */
    static boolean isPlaying() { JSONObject st = last; return st != null && st.optBoolean("has") && st.optBoolean("playing"); }

    @Override public void onCreate() {
        super.onCreate();
        me = this;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Playing music", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            ch.setSound(null, null);
            nm.createNotificationChannel(ch);
        }
        session = new MediaSessionCompat(this, "Wave");
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override public void onPlay() { MainActivity.command("play", null); }
            @Override public void onPause() { MainActivity.command("pause", null); }
            @Override public void onSkipToNext() { MainActivity.command("next", null); }
            @Override public void onSkipToPrevious() { MainActivity.command("prev", null); }
            @Override public void onSeekTo(long pos) { MainActivity.command("seek", String.valueOf(pos / 1000.0)); }
            @Override public void onStop() { MainActivity.command("pause", null); }
        });
        session.setActive(true);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm != null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Wave:playing"); wake.setReferenceCounted(false); }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (ACT_PREV.equals(a)) MainActivity.command("prev", null);
        else if (ACT_NEXT.equals(a)) MainActivity.command("next", null);
        else if (ACT_TOGGLE.equals(a)) MainActivity.command(last != null && last.optBoolean("playing") ? "pause" : "play", null);
        else if (ACT_STOP.equals(a)) { MainActivity.command("pause", null); finish(); return START_NOT_STICKY; }
        refresh();
        return START_NOT_STICKY;
    }

    private PendingIntent action(String a, int code) {
        Intent i = new Intent(this, PlaybackService.class).setAction(a);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    void refresh() {
        JSONObject st = last;
        if (st == null) { finish(); return; }
        boolean playing = st.optBoolean("playing");
        String title = st.optString("title", "Wave"), artist = st.optString("artist", ""), album = st.optString("album", "");
        long dur = Math.round(st.optDouble("dur", 0) * 1000), pos = Math.round(st.optDouble("pos", 0) * 1000);
        float rate = (float) st.optDouble("rate", 1);

        MediaMetadataCompat.Builder md = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album.isEmpty() ? "Wave.mp4" : album + " · Wave.mp4");
        if (dur > 0) md.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, dur);
        if (art != null) md.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        session.setMetadata(md.build());
        session.setPlaybackState(new PlaybackStateCompat.Builder()
            .setActions(PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                | PlaybackStateCompat.ACTION_SKIP_TO_NEXT | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS | PlaybackStateCompat.ACTION_SEEK_TO | PlaybackStateCompat.ACTION_STOP)
            .setState(playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED, pos, playing ? rate : 0f, SystemClock.elapsedRealtime())
            .build());

        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openPi = open == null ? null : PendingIntent.getActivity(this, 5, open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_wave)
            .setContentTitle(title)
            .setContentText(artist)
            .setSubText("Wave")
            .setLargeIcon(art)
            .setContentIntent(openPi)
            .setDeleteIntent(action(ACT_STOP, 4))
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(playing)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .addAction(android.R.drawable.ic_media_previous, "Previous", action(ACT_PREV, 1))
            .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Play", action(ACT_TOGGLE, 2))
            .addAction(android.R.drawable.ic_media_next, "Next", action(ACT_NEXT, 3))
            .setStyle(new androidx.media.app.NotificationCompat.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        Notification note = n.build();
        try {
            ServiceCompat.startForeground(this, ID, note, Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);
        } catch (Exception e) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(ID, note);
        }
        if (wake != null) { if (playing) wake.acquire(6 * 60 * 60 * 1000L); else if (wake.isHeld()) wake.release(); }
        if (playing && !noisyOn) { ContextCompat.registerReceiver(this, noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED); noisyOn = true; }
        else if (!playing && noisyOn) { try { unregisterReceiver(noisy); } catch (Exception e) { /* gone */ } noisyOn = false; }
    }

    void finish() {
        if (noisyOn) { try { unregisterReceiver(noisy); } catch (Exception e) { /* gone */ } noisyOn = false; }
        if (wake != null && wake.isHeld()) wake.release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onTaskRemoved(Intent rootIntent) { finish(); super.onTaskRemoved(rootIntent); }   // (Wave swiped away: the music is gone too)

    @Override public void onDestroy() {
        if (noisyOn) { try { unregisterReceiver(noisy); } catch (Exception e) { /* gone */ } noisyOn = false; }
        if (wake != null && wake.isHeld()) wake.release();
        if (session != null) { session.setActive(false); session.release(); }
        if (me == this) me = null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}

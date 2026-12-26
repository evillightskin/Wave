package com.lightskinsuicide.wave;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.speech.RecognizerIntent;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

/**
 * Wave for Android: Wave's page in a full-screen WebView, plus what a phone needs that a web page can't do —
 * music that keeps playing in the background with a player on the lock screen (PlaybackService), picking songs from the
 * phone, saving backups into Downloads, the Back button, and keeping Wave up to date.
 */
public class MainActivity extends Activity {
    private static final int PICK_FILES = 41, STORAGE = 43, VOICE = 44, MIC = 45;
    private PermissionRequest micReq;   // the Studio's voice-over is waiting for the microphone permission
    private static MainActivity current;
    private static final Handler main = new Handler(Looper.getMainLooper());

    private WebView web;
    private WebFiles files;
    private ValueCallback<Uri[]> fileCb;
    private String version = "";

    // a file being saved from the page (a backup can be big, so it comes in pieces)
    private File saving;
    private OutputStream savingOut;
    private String savingName, savingMime;

    // the app itself: the newest Wave.apk and a small note saying which version it is, both on the Releases page (see the workflow)
    private static final String APK_URL = "https://github.com/evillightskin/Wave/releases/download/android/Wave.apk";
    private static final String APK_INFO = "https://github.com/evillightskin/Wave/releases/download/android/android.json";
    private volatile boolean apkBusy;

    private int codeOf(PackageInfo p) {
        if (p == null) return 0;
        return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode;
    }
    private int versionCode() {
        try { return codeOf(getPackageManager().getPackageInfo(getPackageName(), 0)); } catch (Exception e) { return 0; }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = this;
        try { version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { version = ""; }
        getWindow().setStatusBarColor(Color.rgb(1, 2, 10));
        getWindow().setNavigationBarColor(Color.rgb(1, 2, 10));
        files = new WebFiles(this);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(1, 2, 10));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);     // the page itself never scrolls (only the lists inside it): no scroll bar at the side
        web.setHorizontalScrollBarEnabled(false);
        // Android 15 and newer draw every app underneath the status bar and the buttons at the bottom (older ones keep apps
        // clear of them by themselves, and still do). So from Android 15 on, Wave keeps clear of both here — and of the camera
        // cut-out and the keyboard — and its page always has an area of its own: nothing of it ends up under a bar,
        // whatever the phone's WebView does by itself.
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(1, 2, 10));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                int types = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime();
                android.graphics.Insets in = insets.getInsets(types);
                v.setPadding(in.left, in.top, in.right, in.bottom);
                return new WindowInsets.Builder(insets).setInsets(types, android.graphics.Insets.NONE).build();   // (the page is told these edges are already taken care of)
            });
        }
        // (test builds only — never the app people install: lets the automatic try-out in an emulator look at the page)
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);   // (Wave has its own size setting; a big system font would break the layout)
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " WaveAndroid/" + version);
        // music must keep going when Wave isn't on screen: never treat the page as unimportant in the background
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.addJavascriptInterface(new Bridge(), "WaveAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.answer(r.getUrl(), r.getMethod());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (WebFiles.HOST.equalsIgnoreCase(u.getHost()) && u.getPath() != null && u.getPath().startsWith(WebFiles.BASE)) return false;   // (Wave itself)
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nothing to open it with */ }
                return true;   // links (Discord, GitHub, Donate…) open in the phone's browser or app
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                List<String> mimes = new ArrayList<>();
                for (String a : p.getAcceptTypes()) for (String t : a.split(",")) { t = t.trim(); if (t.contains("/")) mimes.add(t); else if (!t.isEmpty()) { mimes.clear(); break; } }
                if (mimes.size() == 1) i.setType(mimes.get(0));
                else { i.setType("*/*"); if (!mimes.isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0])); }
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Choose files"), PICK_FILES); } catch (Exception e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }
            // Only the microphone, and only for Wave's own page (the Studio's voice-over). The camera is never given.
            @Override public void onPermissionRequest(final PermissionRequest r) {
                main.post(() -> {
                    try {
                        boolean mic = false;
                        for (String res : r.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) mic = true;
                        Uri o = r.getOrigin();
                        boolean own = o != null && "https".equals(o.getScheme()) && WebFiles.HOST.equals(o.getHost());
                        if (!mic || !own) { r.deny(); return; }
                        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); return; }
                        if (micReq != null) { try { micReq.deny(); } catch (Exception e) { } }
                        micReq = r;
                        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC);
                    } catch (Exception e) { try { r.deny(); } catch (Exception e2) { } }
                });
            }
        });

        if (state != null) web.restoreState(state);
        if (web.getUrl() == null) web.loadUrl(WebFiles.SITE);
        // a newer Wave is looked for quietly, soon after Wave opens (and again when Wave comes back after a while: onStart)
        main.postDelayed(this::lookForNewer, 1500);
        // …and the moment the internet is there, if Wave was opened without it
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            if (cm != null) {
                netCb = new ConnectivityManager.NetworkCallback() {
                    @Override public void onAvailable(Network n) { main.postDelayed(() -> { if (web != null && missed > 0) lookForNewer(); }, 2500); }
                };
                cm.registerDefaultNetworkCallback(netCb);
            }
        } catch (Exception e) { netCb = null; }
    }
    private ConnectivityManager.NetworkCallback netCb;

    // ---- a newer Wave ----
    private long lookedAt = 0;     // the last look that reached the website
    private int missed = 0;        // looks in a row that did not (no internet at that moment)
    private boolean lookSoon = false;
    private static final long LOOK_AGAIN_MS = 3 * 60 * 60 * 1000L;   // coming back to a Wave that was never closed: at most every 3 hours
    private static final long[] TRY_AGAIN_MS = { 20000L, 60000L, 5 * 60000L, 15 * 60000L };   // the website could not be reached: again after 20 s, 1 min, 5 min, then every 15 min

    private void lookForNewer() {
        lookSoon = false;
        files.check((updated, build) -> main.post(() -> {
            android.util.Log.i("WaveUpdate", "looked: reached the website " + files.reached() + ", newer downloaded " + updated + ", newest here " + build + ", the page has " + files.served());
            if (web == null) return;
            if (files.reached()) { lookedAt = SystemClock.elapsedRealtime(); missed = 0; }
            else if (!lookSoon) {   // opened with no internet yet (a phone just unlocked, Wi-Fi still joining): it used to give up until Wave was opened again
                lookSoon = true;
                main.postDelayed(() -> { if (web != null && lookSoon) lookForNewer(); }, TRY_AGAIN_MS[Math.min(missed, TRY_AGAIN_MS.length - 1)]);
                missed++;
            }
            // newer than what the page was given: just downloaded — or downloaded a moment ago by a Wave screen that Android has since replaced
            if (updated || build > files.served()) gotNewer(build);
        }));
    }

    /** A newer Wave was downloaded. The page decides when it is used (at once if nothing is going on, never over playing music);
     *  if the page isn't up yet there is nothing to interrupt, so it is simply loaded again. */
    private void gotNewer(int build) {
        if (web == null) return;
        web.evaluateJavascript("window.__waveNative ? (window.__waveNative('updated', '" + build + "'), true) : false", v -> {
            android.util.Log.i("WaveUpdate", "told the page about build " + build + ": " + v);
            if (!"true".equals(v)) useNewer();
        });
    }
    private void useNewer() {
        android.util.Log.i("WaveUpdate", "using the newer Wave now");
        files.refresh();
        if (web != null) web.reload();
    }

    @Override protected void onStart() {
        super.onStart();
        // back in front of you: look again if the last look is hours old, or if the website has not been reached yet
        if (lookedAt != 0 ? SystemClock.elapsedRealtime() - lookedAt > LOOK_AGAIN_MS : missed > 0) lookForNewer();
    }

    /** Is Wave's page there to take a command? (the home-screen widget asks) */
    static boolean alive() { MainActivity a = current; return a != null && a.web != null; }

    /** A button from the notification, the lock screen, headphones or the home-screen widget → Wave's page. */
    static void command(String cmd, String arg) {
        main.post(() -> {
            MainActivity a = current;
            if (a == null || a.web == null) return;
            String js = "window.__waveNative && window.__waveNative(" + JSONObject.quote(cmd) + (arg == null ? "" : ", " + JSONObject.quote(arg)) + ")";
            a.web.evaluateJavascript(js, null);
        });
    }

    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.__waveBack ? window.__waveBack() : false", v -> { if (!"true".equals(v)) moveTaskToBack(true); });   // (on Home: Wave goes to the background, still playing)
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == VOICE) {   // Wave Assistant: what the phone heard goes to the page
            ArrayList<String> said = res == RESULT_OK && data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            if (said != null && !said.isEmpty()) command("voice", said.get(0)); else command("voice-error", res == RESULT_OK ? "nothing" : "cancel");
            return;
        }
        if (req != PICK_FILES || fileCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                out = new Uri[n];
                for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) out = new Uri[] { data.getData() };
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == MIC && micReq != null) {
            PermissionRequest r = micReq; micReq = null;
            try {
                if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                else r.deny();
            } catch (Exception e) { }
        }
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); if (web != null) web.saveState(out); }

    // Note: no web.onPause() / pauseTimers() here — Wave keeps playing when it's in the background.

    @Override protected void onDestroy() {
        if (current == this) current = null;
        if (netCb != null) { try { ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(netCb); } catch (Exception e) { /* gone */ } netCb = null; }
        PlaybackService.stopAll();
        if (web != null) { web.destroy(); web = null; }
        try { WaveWidget.idle(this); } catch (Throwable e) { /* no widget */ }
        super.onDestroy();
    }

    /** What Wave's page can ask of the phone (window.WaveAndroid). */
    private class Bridge {
        @JavascriptInterface public String version() { return version; }
        // Wave Assistant: the phone's own speech prompt listens (it asks for the microphone itself, so Wave never needs it)
        @JavascriptInterface public boolean listen(String prompt) {
            main.post(() -> {
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt == null || prompt.isEmpty() ? "Hey Wave…" : prompt);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
                try { startActivityForResult(i, VOICE); } catch (Exception e) { command("voice-error", "none"); }
            });
            return true;
        }
        @JavascriptInterface public void state(String json) { PlaybackService.update(MainActivity.this, json); }
        @JavascriptInterface public void apply() { main.post(MainActivity.this::useNewer); }   // the newer Wave that was already downloaded: use it now
        @JavascriptInterface public void update() {   // Settings → About → Update now
            files.check((updated, build) -> main.post(() -> {
                files.refresh();
                if (web != null) web.reload();
            }));
        }
        // Settings → About → Check for updates: is there a newer Wave app (not just newer pages inside it)? The answer goes to the page.
        @JavascriptInterface public void apkCheck() {
            new Thread(() -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("have", versionCode());
                    o.put("latest", 0);
                    HttpURLConnection c = (HttpURLConnection) new URL(APK_INFO).openConnection();
                    c.setUseCaches(false);
                    c.setConnectTimeout(12000);
                    c.setReadTimeout(12000);
                    try {
                        if (c.getResponseCode() == 200) {
                            java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
                            try (InputStream in = c.getInputStream()) {
                                byte[] b = new byte[4096];
                                int n;
                                while ((n = in.read(b)) > 0 && buf.size() < 65536) buf.write(b, 0, n);
                            }
                            JSONObject info = new JSONObject(buf.toString("UTF-8"));
                            o.put("latest", info.optInt("versionCode", 0));
                            o.put("name", info.optString("versionName", ""));
                        }
                    } finally { c.disconnect(); }
                } catch (Exception e) { /* offline, or nothing published yet: "latest" stays 0 */ }
                command("apk", o.toString());
            }).start();
        }
        // …and getting it: the APK is downloaded into Wave's own cache, checked (it must be Wave, and newer), and handed to Android's
        // installer. Android asks before it installs, and installs over this app — songs and settings stay.
        @JavascriptInterface public void apkInstall() {
            if (apkBusy) return;
            apkBusy = true;
            new Thread(() -> {
                File dir = new File(getCacheDir(), "updates");
                final File apk = new File(dir, "Wave.apk");
                try {
                    dir.mkdirs();
                    if (apk.exists()) apk.delete();
                    HttpURLConnection c = (HttpURLConnection) new URL(APK_URL).openConnection();
                    c.setUseCaches(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(30000);
                    try {
                        if (c.getResponseCode() != 200) throw new java.io.IOException("http " + c.getResponseCode());
                        long total = c.getContentLength(), got = 0;
                        int last = -1;
                        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                            byte[] b = new byte[1 << 16];
                            int n;
                            while ((n = in.read(b)) > 0) {
                                out.write(b, 0, n);
                                got += n;
                                if (total > 0) {
                                    int pct = (int) (got * 100 / total);
                                    if (pct != last) { last = pct; command("apk-progress", String.valueOf(pct)); }
                                }
                            }
                        }
                    } finally { c.disconnect(); }
                    PackageInfo p = getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
                    if (p == null || !getPackageName().equals(p.packageName)) { apk.delete(); command("apk-error", "broken"); return; }
                    if (codeOf(p) <= versionCode()) { apk.delete(); command("apk-error", "same"); return; }
                    final Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", apk);
                    main.post(() -> {
                        try {
                            Intent i = new Intent(Intent.ACTION_VIEW);
                            i.setDataAndType(u, "application/vnd.android.package-archive");
                            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(i);
                            command("apk-ready", "");
                        } catch (Exception e) { command("apk-error", "install"); }
                    });
                } catch (java.io.IOException e) {
                    command("apk-error", "offline");
                } catch (Exception e) {
                    command("apk-error", "install");
                } finally { apkBusy = false; }
            }).start();
        }
        @JavascriptInterface public boolean saveBegin(String name, String mime) {
            try {
                cancelSave();
                savingName = name == null || name.trim().isEmpty() ? "Wave" : name.replaceAll("[\\\\/:*?\"<>|]", "_");
                savingMime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
                saving = File.createTempFile("wave-save", ".part", getCacheDir());
                savingOut = new FileOutputStream(saving);
                return true;
            } catch (Exception e) { cancelSave(); return false; }
        }
        @JavascriptInterface public boolean saveChunk(String b64) {
            try { savingOut.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { cancelSave(); return false; }
        }
        @JavascriptInterface public String saveEnd() {
            try {
                savingOut.close(); savingOut = null;
                String where;
                if (Build.VERSION.SDK_INT >= 29) {   // into Downloads, where the Files app finds it
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, savingName);
                    v.put(MediaStore.Downloads.MIME_TYPE, savingMime);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) throw new Exception("no Downloads");
                    try (InputStream in = new FileInputStream(saving); OutputStream o = getContentResolver().openOutputStream(u)) { copy(in, o); }
                    where = "Downloads";
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                        main.post(() -> requestPermissions(new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE }, STORAGE));
                        dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    }
                    if (dir == null) throw new Exception("no folder");
                    dir.mkdirs();
                    File out = new File(dir, savingName);
                    try (InputStream in = new FileInputStream(saving); OutputStream o = new FileOutputStream(out)) { copy(in, o); }
                    where = out.getParent();
                }
                saving.delete(); saving = null;
                return where;
            } catch (Exception e) { cancelSave(); return ""; }
        }
        @JavascriptInterface public void saveCancel() { cancelSave(); }
    }

    private void cancelSave() {
        try { if (savingOut != null) savingOut.close(); } catch (Exception e) { /* closed */ }
        savingOut = null;
        if (saving != null) { saving.delete(); saving = null; }
    }

    private static void copy(InputStream in, OutputStream o) throws java.io.IOException {
        byte[] b = new byte[1 << 16];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
    }
}

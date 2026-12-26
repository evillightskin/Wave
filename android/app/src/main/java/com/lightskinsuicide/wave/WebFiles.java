package com.lightskinsuicide.wave;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Wave's own files (index.html and the rest), kept on the phone so Wave opens with no internet.
 *
 * The app is loaded from the Wave website's address, so its saved songs, playlists and settings always live in the same
 * place — but every one of Wave's files is answered from the phone: the newest copy that was downloaded, or the copy that
 * came inside the app. A newer Wave is looked for in the background and used the next time Wave opens (or straight away,
 * with "Update now" in Settings → About). Music is never touched.
 */
final class WebFiles {
    static final String HOST = "evillightskin.github.io";
    static final String BASE = "/Wave/";
    static final String SITE = "https://" + HOST + BASE;
    private static final String[] FILES = { "index.html", "cinema.js", "lang.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png" };
    private static final Pattern BUILD = Pattern.compile("const APP_VERSION = \\d+, BUILD = (\\d+);");
    private static final Pattern SAFE = Pattern.compile("^[A-Za-z0-9][\\w.-]{0,80}$");
    private static final Pattern MARK = Pattern.compile("wave-mp4-v(\\d{1,6})\\b");

    private final Context ctx;
    private final File store;
    private final SharedPreferences prefs;
    private volatile boolean busy = false;
    private volatile boolean reached = false;   // did the last look get an answer from the website at all? (no internet at that moment: it is looked for again)
    boolean reached() { return reached; }

    WebFiles(Context c) {
        ctx = c.getApplicationContext();
        store = new File(ctx.getFilesDir(), "wave-web");
        prefs = ctx.getSharedPreferences("wave", Context.MODE_PRIVATE);
    }

    // ---- which copy is used ----
    private File downloaded() {
        String d = prefs.getString("dir", "");
        if (d.isEmpty()) return null;
        File f = new File(store, d);
        return new File(f, "index.html").isFile() ? f : null;
    }
    private static int buildOf(String html) {
        if (html == null) return 0;
        Matcher m = BUILD.matcher(html);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }
    private int bundledBuild() {
        try (InputStream in = ctx.getAssets().open("web/index.html")) { return buildOf(new String(readAll(in), StandardCharsets.UTF_8)); } catch (IOException e) { return 0; }
    }
    private int downloadedBuild() {
        File d = downloaded();
        if (d == null) return 0;
        try (InputStream in = new FileInputStream(new File(d, "index.html"))) { return buildOf(new String(readAll(in), StandardCharsets.UTF_8)); } catch (IOException e) { return 0; }
    }
    int build() { return Math.max(bundledBuild(), downloadedBuild()); }
    // which copy answers (worked out once; again after an update, before the page is loaded again)
    private volatile File useDir = null;
    private volatile boolean useKnown = false;
    void refresh() { useKnown = false; }
    private volatile int served = 0;   // the build the page has been given
    private File useDir() {
        if (!useKnown) { File d = downloaded(); int in = bundledBuild(), got = d != null ? downloadedBuild() : 0; useDir = got > in ? d : null; served = Math.max(in, got); useKnown = true; }
        return useDir;
    }
    /** Which build is the page being given? (A newer one may have arrived since: then the page is told.) */
    int served() { useDir(); return served; }

    /** Answers a request for one of Wave's files from the phone, or null to let it go to the internet. */
    WebResourceResponse answer(Uri u, String method) {
        if (u == null || !"GET".equalsIgnoreCase(method) || !HOST.equalsIgnoreCase(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith(BASE)) return null;
        if (u.getQueryParameter("fresh") != null) return null;   // ("Check for updates" asks the website itself)
        String name = path.substring(BASE.length());
        if (name.isEmpty()) name = "index.html";
        if (!SAFE.matcher(name).matches() || name.contains("..")) return null;
        try {
            InputStream in = null;
            File d = useDir();
            if (d != null) { File f = new File(d, name); if (f.isFile()) in = new FileInputStream(f); }
            if (in == null) { try { in = ctx.getAssets().open("web/" + name); } catch (IOException e) { in = null; } }
            if (in == null) return null;   // (not one of Wave's files: the website answers)
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("Access-Control-Allow-Origin", "*");
            return new WebResourceResponse(mime(name), name.endsWith(".html") || name.endsWith(".js") || name.endsWith(".json") ? "utf-8" : null, 200, "OK", h, in);
        } catch (IOException e) {
            return null;
        }
    }
    private static String mime(String n) {
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".js")) return "application/javascript";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".webmanifest")) return "application/manifest+json";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    // ---- looking for a newer Wave ----
    interface Done { void done(boolean updated, int build); }

    /** Looks for a newer Wave on the website and downloads it. Never throws; runs on its own thread. */
    // one download at a time — also when Android has just made Wave's screen afresh and two copies of this class are alive for a moment
    private static final Object LOCK = new Object();

    void check(final Done cb) {
        if (busy) return;
        busy = true; reached = false;
        new Thread(() -> {
            boolean ok = false; int best = 0;
            try { synchronized (LOCK) { int[] r = look(); ok = r[0] == 1; best = r[1]; } }
            catch (Exception e) { ok = false; }
            finally { busy = false; }
            if (best == 0) { try { best = build(); } catch (Exception e) { best = 0; } }
            if (cb != null) cb.done(ok, best);
        }, "wave-update").start();
    }

    /** { 1 if a newer Wave was downloaded just now (else 0), the newest build that is on the phone }. */
    private int[] look() throws IOException {
        int have = build();
        // a quick look first: the website's small sw.js names its build ("wave-mp4-v68"). Nothing newer there: done, with a
        // kilobyte used instead of the whole page. (If that file can't be read or understood, the page itself is checked as before.)
        int there = 0;
        try { byte[] sw = get(SITE + "sw.js?t=" + System.currentTimeMillis()); if (sw != null) { Matcher m = MARK.matcher(new String(sw, StandardCharsets.UTF_8)); if (m.find()) there = Integer.parseInt(m.group(1)); } } catch (Exception e) { there = 0; }
        if (there > 0) reached = true;
        if (there > 0 && there <= have) return new int[] { 0, have };
        byte[] html = get(SITE + "index.html?t=" + System.currentTimeMillis());
        if (html != null) reached = true;
        String text = html == null ? null : new String(html, StandardCharsets.UTF_8);
        int b = buildOf(text);
        if (text == null || b <= have || text.length() <= 50000 || !text.contains("Wave.mp4") || !text.trim().endsWith("</html>")) return new int[] { 0, have };
        store.mkdirs();
        File part = new File(store, "web-" + b + ".part"), dir = new File(store, "web-" + b);
        deleteAll(part); part.mkdirs();
        write(new File(part, "index.html"), html);
        List<String> list = new ArrayList<>();
        for (String f : FILES) list.add(f);
        try {   // the website can list more files in files.json
            byte[] j = get(SITE + "files.json?t=" + System.currentTimeMillis());
            if (j != null) { Matcher m = Pattern.compile("\"([^\"]+)\"").matcher(new String(j, StandardCharsets.UTF_8)); while (m.find() && list.size() < 60) { String f = m.group(1); if (SAFE.matcher(f).matches() && !list.contains(f)) list.add(f); } }
        } catch (Exception e) { /* none */ }
        for (String f : list) {
            if (f.equals("index.html")) continue;
            byte[] data = null;
            try { data = get(SITE + f + "?t=" + System.currentTimeMillis()); } catch (Exception e) { data = null; }
            if (data != null && data.length > 0) write(new File(part, f), data);
        }
        deleteAll(dir);
        if (!part.renameTo(dir)) return new int[] { 0, have };
        String old = prefs.getString("dir", "");
        prefs.edit().putString("dir", dir.getName()).apply();
        if (!old.isEmpty() && !old.equals(dir.getName())) deleteAll(new File(store, old));
        return new int[] { 1, b };
    }

    private static byte[] get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) { return readAll(in); }
        } finally {
            c.disconnect();
        }
    }
    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toByteArray();
    }
    private static void write(File f, byte[] data) throws IOException {
        try (OutputStream o = new FileOutputStream(f)) { o.write(data); }
    }
    private static void deleteAll(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteAll(k);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }
}

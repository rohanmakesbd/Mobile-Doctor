package com.mobiledoctor.app;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

/**
 * In-app APK updater for Mobile Doctor.
 *
 * Why this exists: a WebView cannot install an APK by itself. Android only allows the
 * system installer ("Install unknown apps" prompt) to run, and the APK must first be
 * downloaded to a location the app can hand to a FileProvider. This plugin does exactly
 * that, in three steps that the web UI drives:
 *
 *   download({url, version})  → DownloadManager fetches the APK (progress events)
 *   install({version})        → FileProvider URI + ACTION_VIEW → system installer
 *   openInstallSettings()     → only if the user has not allowed installs for this app
 *
 * Everything is opt-out-safe: downloads are cancelled and the partial file removed if the
 * user changes their mind, and no data leaves the device beyond the APK fetch itself.
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    private static final String TAG = "ApkUpdater";
    private static final String PREFS = "mobile_doctor_updates";
    private static final String KEY_DOWNLOAD_ID = "downloadId";
    private static final String KEY_VERSION = "version";

    private DownloadManager downloadManager;
    private long downloadId = -1L;
    private String pendingVersion = null;
    private BroadcastReceiver receiver;

    @Override
    public void load() {
        downloadManager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        downloadId = prefs.getLong(KEY_DOWNLOAD_ID, -1L);
        pendingVersion = prefs.getString(KEY_VERSION, null);
        Log.i(TAG, "loaded (pending downloadId=" + downloadId + ")");
    }

    /* ── device / app info ─────────────────────────────────────── */

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void getInfo(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo pi;
            if (Build.VERSION.SDK_INT >= 33) {
                pi = pm.getPackageInfo(getContext().getPackageName(), PackageManager.PackageInfoFlags.of(0));
            } else {
                pi = pm.getPackageInfo(getContext().getPackageName(), 0);
            }
            ret.put("versionName", pi.versionName == null ? "" : pi.versionName);
            long code = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : (long) pi.versionCode;
            ret.put("versionCode", code);
            ret.put("packageName", getContext().getPackageName());
            ret.put("canInstall", canRequestPackageInstalls());
            ret.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "");
            ret.put("sdkInt", Build.VERSION.SDK_INT);
            if (downloadId > 0) {
                ret.put("pendingVersion", pendingVersion == null ? "" : pendingVersion);
                ret.put("downloaded", isDownloaded(downloadId));
            }
        } catch (Exception e) {
            Log.e(TAG, "getInfo failed", e);
            ret.put("versionName", "");
            ret.put("versionCode", 0);
            ret.put("canInstall", false);
        }
        call.resolve(ret);
    }

    private boolean canRequestPackageInstalls() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return getContext().getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    /* ── download ──────────────────────────────────────────────── */

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version") == null ? "" : call.getString("version");
        if (url == null || url.isEmpty()) {
            call.reject("missing url");
            return;
        }
        // Only allow HTTPS APKs — never a random cleartext download.
        Uri uri = Uri.parse(url);
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            call.reject("only https download urls are allowed");
            return;
        }

        try {
            cancelQuietly();

            DownloadManager.Request req = new DownloadManager.Request(uri);
            req.setTitle("মোবাইল ডক্টর আপডেট");
            req.setDescription(version.isEmpty() ? "নতুন সংস্করণ" : version);
            req.setMimeType("application/vnd.android.package-archive");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setAllowedOverMetered(true);
            req.setAllowedOverRoaming(false);
            req.setDestinationInExternalFilesDir(getContext(), Environment.DIRECTORY_DOWNLOADS,
                    "mobile-doctor-" + sanitize(version) + ".apk");

            downloadId = downloadManager.enqueue(req);
            pendingVersion = version;

            SharedPreferences.Editor editor = getContext()
                    .getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
            editor.putLong(KEY_DOWNLOAD_ID, downloadId);
            editor.putString(KEY_VERSION, version);
            editor.apply();

            registerReceiver();
            notifyListeners("downloadStart", new JSObject().put("version", version));
            call.resolve(new JSObject().put("downloadId", downloadId));
        } catch (Exception e) {
            Log.e(TAG, "download failed", e);
            call.reject("download failed: " + e.getMessage());
        }
    }

    private void registerReceiver() {
        if (receiver != null) return;
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (id != downloadId) return;
                JSObject ev = new JSObject();
                int status = statusOf(id);
                boolean ok = status == DownloadManager.STATUS_SUCCESSFUL;
                ev.put("version", pendingVersion == null ? "" : pendingVersion);
                ev.put("completed", ok);
                ev.put("status", status);
                notifyListeners("downloadComplete", ev);
                unregisterReceiverQuietly();
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(receiver, filter);
        }
    }

    private void unregisterReceiverQuietly() {
        if (receiver == null) return;
        try { getContext().unregisterReceiver(receiver); } catch (Exception ignored) { }
        receiver = null;
    }

    @PluginMethod
    public void getProgress(PluginCall call) {
        JSObject ret = new JSObject();
        if (downloadId <= 0) {
            ret.put("active", false);
            call.resolve(ret);
            return;
        }
        try (Cursor c = downloadManager.query(new DownloadManager.Query().setFilterById(downloadId))) {
            if (c == null || !c.moveToFirst()) {
                ret.put("active", false);
                call.resolve(ret);
                return;
            }
            int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            ret.put("active", status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING);
            ret.put("status", status);
            ret.put("downloaded", done);
            ret.put("total", total);
            ret.put("percent", total > 0 ? Math.min(100, Math.round(done * 100.0 / total)) : 0);
            ret.put("completed", status == DownloadManager.STATUS_SUCCESSFUL);
            ret.put("failed", status == DownloadManager.STATUS_FAILED);
        } catch (Exception e) {
            ret.put("active", false);
            ret.put("failed", true);
        }
        call.resolve(ret);
    }

    private int statusOf(long id) {
        try (Cursor c = downloadManager.query(new DownloadManager.Query().setFilterById(id))) {
            if (c != null && c.moveToFirst()) {
                return c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            }
        } catch (Exception ignored) { }
        return DownloadManager.STATUS_FAILED;
    }

    private boolean isDownloaded(long id) {
        return statusOf(id) == DownloadManager.STATUS_SUCCESSFUL;
    }

    /** Keep the download file name safe: only [a-z0-9._-], never path separators. */
    private static String sanitize(String value) {
        String v = value == null ? "" : value.trim();
        v = v.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (v.isEmpty() || ".".equals(v) || "..".equals(v)) v = "latest";
        return v.length() > 40 ? v.substring(0, 40) : v;
    }

    /* ── install ───────────────────────────────────────────────── */

    @PluginMethod
    public void install(PluginCall call) {
        if (!canRequestPackageInstalls()) {
            JSObject ret = new JSObject();
            ret.put("needsPermission", true);
            call.resolve(ret);
            return;
        }
        try {
            long id = downloadId;
            if (id <= 0) {
                call.reject("no download in progress");
                return;
            }
            if (statusOf(id) != DownloadManager.STATUS_SUCCESSFUL) {
                call.reject("download is not finished yet");
                return;
            }
            File apk = apkFile(id);
            if (apk == null || !apk.exists()) {
                call.reject("downloaded apk not found");
                return;
            }
            Uri contentUri = FileProvider.getUriForFile(getContext(),
                    getContext().getPackageName() + ".fileprovider", apk);

            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(contentUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            // A cached download may be re-installed from the update card without re-downloading.
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "install failed", e);
            call.reject("install failed: " + e.getMessage());
        }
    }

    private File apkFile(long id) {
        try (Cursor c = downloadManager.query(new DownloadManager.Query().setFilterById(id))) {
            if (c == null || !c.moveToFirst()) return null;
            int idx = c.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI);
            String local = c.getString(idx);
            if (local == null) return null;
            return new File(Uri.parse(local).getPath());
        } catch (Exception e) {
            return null;
        }
    }

    /* ── helper actions ────────────────────────────────────────── */

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent intent = new Intent();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent.setAction(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            } else {
                intent.setAction(Settings.ACTION_SECURITY_SETTINGS);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("could not open settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelQuietly();
        call.resolve();
    }

    @PluginMethod
    public void clearPending(PluginCall call) {
        try {
            if (downloadId > 0) {
                File apk = apkFile(downloadId);
                if (apk != null && apk.exists()) apk.delete();
                downloadManager.remove(downloadId);
            }
        } catch (Exception ignored) { }
        cancelQuietly();
        downloadId = -1L;
        pendingVersion = null;
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        call.resolve();
    }

    private void cancelQuietly() {
        unregisterReceiverQuietly();
        if (downloadId > 0 && statusOf(downloadId) != DownloadManager.STATUS_SUCCESSFUL) {
            try { downloadManager.remove(downloadId); } catch (Exception ignored) { }
        }
    }
}

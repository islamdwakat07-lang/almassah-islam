package com.islam.unzip;

import ps.islam.hisas.R;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.text.TextUtils;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.documentfile.provider.DocumentFile;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

public class UnzipActivity extends Activity {
    private static final int REQ_FILE = 11, REQ_DIR = 12, MAX_RECENT = 6;

    private SharedPreferences prefs;
    private Uri archiveUri, destUri, lastOutUri;
    private String archiveName, lastOutPath;
    private TextView tvFile, tvDest, tvStatus, tvRecentLabel;
    private ProgressBar bar;
    private Button btnExtract, btnOpen, btnFile, btnDest;
    private EditText etPass;
    private CheckBox cbSub;
    private LinearLayout recentBox;
    private volatile boolean busy;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private long lastUi;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.uz_main);
        prefs = getSharedPreferences("settings", MODE_PRIVATE);

        tvFile = findViewById(R.id.tvFile);
        tvDest = findViewById(R.id.tvDest);
        tvStatus = findViewById(R.id.tvStatus);
        tvRecentLabel = findViewById(R.id.tvRecentLabel);
        bar = findViewById(R.id.bar);
        btnExtract = findViewById(R.id.btnExtract);
        btnOpen = findViewById(R.id.btnOpen);
        btnFile = findViewById(R.id.btnFile);
        btnDest = findViewById(R.id.btnDest);
        etPass = findViewById(R.id.etPass);
        cbSub = findViewById(R.id.cbSub);
        recentBox = findViewById(R.id.recentBox);

        String d = prefs.getString("dest", null);
        if (d != null) {
            Uri u = Uri.parse(d);
            if (hasPerm(u)) destUri = u;
        }
        cbSub.setChecked(prefs.getBoolean("sub", true));
        cbSub.setOnCheckedChangeListener((v, c) -> prefs.edit().putBoolean("sub", c).apply());

        btnFile.setOnClickListener(v -> pickFile());
        btnDest.setOnClickListener(v -> pickDest());
        btnExtract.setOnClickListener(v -> startExtract());
        btnOpen.setOnClickListener(v -> openFolder());
        findViewById(R.id.btnPin).setVisibility(android.view.View.GONE);

        // أول تشغيل: نعرض إضافة الأيقونة على الشاشة الرئيسية تلقائيًا
        if (!prefs.getBoolean("pinAsked", false)) {
            prefs.edit().putBoolean("pinAsked", true).apply();
            ui.postDelayed(this::pinToHome, 600);
        }

        refreshDest();
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void handleIntent(Intent i) {
        if (i == null || busy) return;
        Uri u = null;
        if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
        else if (Intent.ACTION_SEND.equals(i.getAction())) u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u != null) setArchive(u);
    }

    // ---------------- اختيار الملف والمكان ----------------
    private void pickFile() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        try { startActivityForResult(i, REQ_FILE); }
        catch (Exception e) { toast("لا يوجد مدير ملفات على الجهاز"); }
    }

    private void pickDest() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        if (destUri != null) i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, destUri);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try { startActivityForResult(i, REQ_DIR); }
        catch (Exception e) { toast("لا يوجد مدير ملفات على الجهاز"); }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        if (req == REQ_FILE) {
            setArchive(u);
        } else if (req == REQ_DIR) {
            try {
                getContentResolver().takePersistableUriPermission(u,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (SecurityException ignore) {}
            setDest(u);
            status("تم اختيار مكان فك الضغط.", false);
        }
    }

    private void setArchive(Uri u) {
        archiveUri = u;
        archiveName = queryName(u);
        tvFile.setText(archiveName);
        tvFile.setTextColor(getColor(R.color.uz_ink));
        btnOpen.setVisibility(View.GONE);
        bar.setProgress(0);
        status(destUri == null ? "الآن اختر مكان فك الضغط." : "جاهز — اضغط «فك الضغط».", false);
    }

    private void setDest(Uri u) {
        destUri = u;
        List<String> l = recent();
        l.remove(u.toString());
        l.add(0, u.toString());
        while (l.size() > MAX_RECENT) l.remove(l.size() - 1);
        prefs.edit().putString("dest", u.toString()).putString("recent", TextUtils.join("\n", l)).apply();
        refreshDest();
    }

    private List<String> recent() {
        List<String> l = new ArrayList<>();
        for (String x : prefs.getString("recent", "").split("\n")) if (!x.isEmpty()) l.add(x);
        return l;
    }

    private void refreshDest() {
        tvDest.setText(destUri == null ? "لم تختر مكانًا بعد" : prettyPath(destUri));
        recentBox.removeAllViews();
        int shown = 0;
        for (String s : recent()) {
            final Uri u = Uri.parse(s);
            if (u.equals(destUri) || !hasPerm(u)) continue;
            TextView t = new TextView(this);
            t.setText("• " + prettyPath(u));
            t.setTextSize(15);
            t.setTextColor(getColor(R.color.uz_ink));
            t.setBackgroundResource(R.drawable.uz_bg_chip);
            t.setMinHeight(dp(44));
            t.setGravity(android.view.Gravity.CENTER_VERTICAL | android.view.Gravity.START);
            t.setPadding(dp(12), dp(8), dp(12), dp(8));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(6);
            t.setLayoutParams(lp);
            t.setOnClickListener(v -> {
                if (busy) return;
                setDest(u);
                status("تم اختيار: " + prettyPath(u), false);
            });
            recentBox.addView(t);
            shown++;
        }
        tvRecentLabel.setVisibility(shown > 0 ? View.VISIBLE : View.GONE);
    }

    // ---------------- فك الضغط ----------------
    private void startExtract() {
        if (busy) return;
        if (archiveUri == null) { status("اختر الملف المضغوط أولًا.", true); return; }
        if (destUri == null || !hasPerm(destUri)) {
            status("اختر مكان فك الضغط أولًا.", true);
            pickDest();
            return;
        }
        busy = true;
        setControls(false);
        btnOpen.setVisibility(View.GONE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        final Uri src = archiveUri, dest = destUri;
        final String name = archiveName, pass = etPass.getText().toString();
        final boolean sub = cbSub.isChecked();
        new Thread(() -> runJob(src, dest, name, pass, sub), "unzip").start();
    }

    private void runJob(Uri src, Uri dest, String name, String pass, boolean sub) {
        File tmp = new File(getCacheDir(), "in.archive");
        try {
            ui.post(() -> { bar.setIndeterminate(true); status("جاري قراءة الملف…", false); });
            try (InputStream in = getContentResolver().openInputStream(src);
                 OutputStream out = new FileOutputStream(tmp)) {
                if (in == null) throw new IOException("تعذر فتح الملف المضغوط");
                byte[] b = new byte[1 << 16];
                int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            DocumentFile root = DocumentFile.fromTreeUri(this, dest);
            if (root == null || !root.exists()) throw new SecurityException();
            DocumentFile target = sub ? uniqueDir(root, Names.baseName(name)) : root;
            TreeWriter w = new TreeWriter(getContentResolver(), target, sub);
            ui.post(() -> { bar.setIndeterminate(false); bar.setProgress(0); });
            final int files = new Extractor(w, this::onProgress).run(tmp, name, pass);
            final String where = prettyPath(dest) + (sub ? " / " + target.getName() : "");
            final Uri out = target.getUri();
            ui.post(() -> finishJob(true, "تم فك الضغط بنجاح ✔\nعدد الملفات: " + files + "\nالمكان: " + where, out, where));
        } catch (Extractor.NeedPassword e) {
            ui.post(() -> {
                finishJob(false, "هذا الملف محمي بكلمة سر.\nاكتبها في خانة كلمة السر ثم اضغط «فك الضغط».", null, null);
                etPass.requestFocus();
            });
        } catch (Extractor.WrongPassword e) {
            ui.post(() -> {
                finishJob(false, "كلمة السر غير صحيحة. جرّب مرة أخرى.", null, null);
                etPass.requestFocus();
            });
        } catch (SecurityException e) {
            ui.post(() -> finishJob(false, "لا توجد صلاحية للكتابة في هذا المكان.\nاضغط «اختيار مكان فك الضغط» واختره من جديد.", null, null));
        } catch (Throwable e) {
            String m = e.getMessage();
            final String msg = "تعذر فك الضغط.\n" + (m == null ? e.getClass().getSimpleName() : m)
                    + (pass.isEmpty() ? "" : "\nتأكد أيضًا من كلمة السر.");
            ui.post(() -> finishJob(false, msg, null, null));
        } finally {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
        }
    }

    private void onProgress(long done, long total, String name, int files) {
        long now = SystemClock.uptimeMillis();
        if (now - lastUi < 120) return;
        lastUi = now;
        final int pct = total > 0 ? (int) Math.min(100, done * 100 / total) : 0;
        ui.post(() -> {
            bar.setProgress(pct);
            tvStatus.setTextColor(getColor(R.color.uz_ink));
            tvStatus.setText("جاري فك الضغط… " + pct + "%  (" + files + " ملف)\n" + name);
        });
    }

    private void finishJob(boolean ok, String msg, Uri out, String where) {
        busy = false;
        setControls(true);
        bar.setIndeterminate(false);
        if (ok) bar.setProgress(100);
        status(msg, !ok);
        lastOutUri = out;
        lastOutPath = where;
        btnOpen.setVisibility(out != null ? View.VISIBLE : View.GONE);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private DocumentFile uniqueDir(DocumentFile parent, String base) throws IOException {
        String n = base;
        int i = 2;
        while (parent.findFile(n) != null) n = base + " (" + (i++) + ")";
        DocumentFile d = parent.createDirectory(n);
        if (d == null) throw new IOException("تعذر إنشاء المجلد: " + n);
        return d;
    }

    private void openFolder() {
        if (lastOutUri == null) return;
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(lastOutUri, DocumentsContract.Document.MIME_TYPE_DIR);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "افتح مدير الملفات واذهب إلى:\n" + lastOutPath, Toast.LENGTH_LONG).show();
        }
    }

    /** يضع أيقونة «فك الضغط إسلام» على الشاشة الرئيسية للهاتف */
    private void pinToHome() {
        try {
            ShortcutManager sm = getSystemService(ShortcutManager.class);
            if (sm == null || !sm.isRequestPinShortcutSupported()) {
                toast("الشاشة الرئيسية لا تدعم الإضافة التلقائية.\nاضغط مطولًا على أيقونة التطبيق في قائمة التطبيقات واسحبها إلى الشاشة الرئيسية.");
                return;
            }
            Intent launch = new Intent(this, UnzipActivity.class);
            launch.setAction(Intent.ACTION_MAIN);
            ShortcutInfo info = new ShortcutInfo.Builder(this, "home-icon")
                    .setShortLabel(getString(R.string.uz_app_name))
                    .setLongLabel(getString(R.string.uz_app_name))
                    .setIcon(Icon.createWithResource(this, R.mipmap.ic_launcher))
                    .setIntent(launch)
                    .build();
            sm.requestPinShortcut(info, null);
        } catch (Exception e) {
            toast("اضغط مطولًا على أيقونة التطبيق في قائمة التطبيقات واسحبها إلى الشاشة الرئيسية.");
        }
    }

    // ---------------- أدوات ----------------
    private void setControls(boolean on) {
        btnExtract.setEnabled(on);
        btnFile.setEnabled(on);
        btnDest.setEnabled(on);
        cbSub.setEnabled(on);
        etPass.setEnabled(on);
        btnExtract.setText(on ? "فك الضغط" : "جاري العمل…");
    }

    private void status(String msg, boolean err) {
        tvStatus.setText(msg);
        tvStatus.setTextColor(err ? 0xFFB3261E : getColor(R.color.uz_ink));
    }

    private boolean hasPerm(Uri u) {
        for (UriPermission p : getContentResolver().getPersistedUriPermissions())
            if (p.getUri().equals(u) && p.isWritePermission()) return true;
        return false;
    }

    private String queryName(Uri u) {
        String n = null;
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) n = c.getString(0);
        } catch (Exception ignore) {}
        if (n == null || n.isEmpty()) {
            n = u.getLastPathSegment();
            if (n != null) { int s = n.lastIndexOf('/'); if (s >= 0) n = n.substring(s + 1); }
        }
        return (n == null || n.isEmpty()) ? "archive" : n;
    }

    /** يحوّل رابط المجلد إلى مسار مفهوم مثل: الذاكرة الداخلية / Download / مخططات */
    private String prettyPath(Uri u) {
        try {
            String id = DocumentsContract.getTreeDocumentId(u);
            if (id.startsWith("raw:")) return id.substring(4);
            int c = id.indexOf(':');
            String vol = c < 0 ? id : id.substring(0, c);
            String rest = c < 0 ? "" : id.substring(c + 1);
            String v;
            if ("primary".equalsIgnoreCase(vol)) v = "الذاكرة الداخلية";
            else if ("downloads".equalsIgnoreCase(vol)) v = "التنزيلات";
            else v = "بطاقة الذاكرة (" + vol + ")";
            return rest.isEmpty() ? v : v + " / " + rest.replace("/", " / ");
        } catch (Exception e) {
            String s = u.getLastPathSegment();
            return s == null ? u.toString() : s;
        }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
}

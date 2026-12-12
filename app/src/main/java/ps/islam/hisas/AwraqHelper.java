package ps.islam.hisas;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.IntentSender;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.Matrix;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.exifinterface.media.ExifInterface;

import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** «أوراق المواطنين» لما تنفتح جوّا الشاشة الرئيسية (مثلاً بوضع شاشتين): نفس أدوات الأندرويد اللي بشاشتها الخاصة.
 *  الردود بتروح للصفحة الرئيسية (شاشتين) وهي بتوصّلها لإطار الأوراق. منسوخ من AwraqActivity. */
class AwraqHelper {
    static final int R_PICK = 204, R_PHOTO = 205, R_SCAN = 206, R_PDF = 207, R_SPEECH = 203;
    private static final int MAX_PDF_PAGES = 80;
    private static final int MAX_SIDE = 2400;
    private static final Object LOCK = new Object();
    private final Activity act;
    private final WebView web;
    private final SharedPreferences prefs;
    final File pickedDir;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private int seq = 0;
    private final ArrayList<Uri> multi = new ArrayList<>();
    private String speechTarget;

    AwraqHelper(Activity act, WebView web) {
        this.act = act; this.web = web;
        prefs = act.getSharedPreferences("awraq", Activity.MODE_PRIVATE);
        pickedDir = new File(act.getCacheDir(), "picked");
        pickedDir.mkdirs();
    }

    /* ============ اختيار الصور (الطريقة الجديدة عبر الجسر) ============ */

    private void launchGallery() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.setType("image/*");
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
            act.startActivityForResult(Intent.createChooser(i, "اختر الصور"), R_PICK);
        } catch (ActivityNotFoundException e) {
            deliver(new JSONArray(), false, 0, "لا يوجد معرض صور على الجهاز");
        }
    }

    private void launchCamera() {
        try {
            File dir = new File(act.getCacheDir(), "camera");
            dir.mkdirs();
            File f = new File(dir, "IMG_" + System.currentTimeMillis() + ".jpg");
            prefs.edit().putString("camPath", f.getAbsolutePath()).commit();
            Uri u = FileProvider.getUriForFile(act, act.getPackageName() + ".files", f);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, u);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            act.startActivityForResult(i, R_PHOTO);
        } catch (Exception e) {
            deliver(new JSONArray(), false, 0, "تعذّر فتح الكاميرا");
        }
    }

    /* ماسح المستندات من Google: يكشف حواف الورقة ويقصها ويحسّنها، وإن لم يتوفر نفتح الكاميرا العادية */
    private void launchPdf() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.setType("application/pdf");
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
            act.startActivityForResult(Intent.createChooser(i, "اختر ملف PDF"), R_PDF);
        } catch (ActivityNotFoundException e) {
            deliver(new JSONArray(), true, 0, "لا يوجد تطبيق ملفات لاختيار PDF");
        }
    }

    /* كل صفحة من ملف PDF تتحول إلى صورة واضحة، وتُضاف كصفحة في البند */
    private void preparePdfAndDeliver(final List<Uri> uris) {
        web.evaluateJavascript("window.nativeBusy && nativeBusy(true, 'جاري قراءة ملف PDF…')", null);
        io.execute(() -> {
            JSONArray names = new JSONArray();
            int expected = 0;
            String error = null;
            for (Uri u : uris) {
                ParcelFileDescriptor pfd = null;
                PdfRenderer r = null;
                try {
                    pfd = act.getContentResolver().openFileDescriptor(u, "r");
                    if (pfd == null) throw new Exception("no file");
                    r = new PdfRenderer(pfd);
                    int count = Math.min(r.getPageCount(), MAX_PDF_PAGES - expected);
                    for (int i = 0; i < count; i++) {
                        expected++;
                        try (PdfRenderer.Page page = r.openPage(i)) {
                            int w = page.getWidth(), h = page.getHeight();
                            float sc = 2000f / Math.max(w, h);
                            int bw = Math.max(1, Math.round(w * sc)), bh = Math.max(1, Math.round(h * sc));
                            Bitmap bm = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888);
                            bm.eraseColor(Color.WHITE);
                            page.render(bm, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            File out = new File(pickedDir, "D" + System.currentTimeMillis() + "_" + (seq++) + ".jpg");
                            try (FileOutputStream fo = new FileOutputStream(out)) {
                                bm.compress(Bitmap.CompressFormat.JPEG, 90, fo);
                            }
                            bm.recycle();
                            if (out.length() > 0) names.put(out.getName());
                        } catch (Throwable t) {
                            // نكمل بباقي الصفحات
                        }
                    }
                    if (expected >= MAX_PDF_PAGES) break;
                } catch (SecurityException se) {
                    error = "ملف PDF محمي بكلمة سر، لا يمكن فتحه";
                } catch (Throwable t) {
                    error = "تعذّرت قراءة ملف PDF";
                } finally {
                    try { if (r != null) r.close(); } catch (Throwable ignored) { }
                    try { if (pfd != null) pfd.close(); } catch (Throwable ignored) { }
                }
            }
            deliver(names, true, expected, names.length() == 0 ? (error != null ? error : "لم تُقرأ أي صفحة من الملف") : null);
        });
    }

    private void launchScanner() {
        try {
            GmsDocumentScannerOptions opts = new GmsDocumentScannerOptions.Builder()
                    .setGalleryImportAllowed(true)
                    .setPageLimit(30)
                    .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
                    .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
                    .build();
            GmsDocumentScanning.getClient(opts).getStartScanIntent(act)
                    .addOnSuccessListener(sender -> {
                        try {
                            act.startIntentSenderForResult(sender, R_SCAN, null, 0, 0, 0);
                        } catch (IntentSender.SendIntentException e) {
                            launchCamera();
                        }
                    })
                    .addOnFailureListener(e -> launchCamera());
        } catch (Throwable t) {
            launchCamera();
        }
    }

    /* تجهيز الصور: تصغيرها، تدويرها حسب الكاميرا، وتحويل HEIC إلى JPEG، ثم حفظها لتقرأها الصفحة.
       النتيجة تُحفظ أولاً، فلو أعاد أندرويد تشغيل التطبيق لا تضيع الصور */
    private void prepareAndDeliver(final List<Uri> uris, final boolean scanned) {
        if (uris.isEmpty()) {
            deliver(new JSONArray(), scanned, 0, "لم تصل أي صورة");
            return;
        }
        web.evaluateJavascript("window.nativeBusy && nativeBusy(true, 'جاري تجهيز الصور…')", null);
        final int expected = uris.size();
        io.execute(() -> {
            JSONArray names = new JSONArray();
            for (Uri u : uris) {
                try {
                    String n = prepare(u);
                    if (n != null) names.put(n);
                } catch (Throwable t) {
                    // نكمل بباقي الصور
                }
            }
            String cam = prefs.getString("camPath", null);
            if (cam != null) {
                new File(cam).delete();
                prefs.edit().remove("camPath").commit();
            }
            deliver(names, scanned, expected, names.length() == 0 ? "تعذّرت قراءة الصور" : null);
        });
    }

    private void deliver(JSONArray names, boolean scanned, int expected, String error) {
        try {
            JSONObject o = new JSONObject();
            o.put("files", names);
            o.put("scanned", scanned);
            o.put("expected", expected);
            if (error != null) o.put("error", error);
            synchronized (LOCK) {
                prefs.edit().putString("pending", o.toString()).commit();
            }
        } catch (Exception e) {
            return;
        }
        act.runOnUiThread(() -> web.evaluateJavascript("window.checkNativeFiles && checkNativeFiles()", null));
    }

    private String prepare(Uri u) throws Exception {
        Bitmap bmp = decodeScaled(u);
        if (bmp == null) return null;
        if (bmp.hasAlpha()) {
            Bitmap flat = Bitmap.createBitmap(bmp.getWidth(), bmp.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(flat);
            c.drawColor(Color.WHITE);
            c.drawBitmap(bmp, 0, 0, null);
            bmp.recycle();
            bmp = flat;
        }
        File out = new File(pickedDir, "P" + System.currentTimeMillis() + "_" + (seq++) + ".jpg");
        try (FileOutputStream fo = new FileOutputStream(out)) {
            bmp.compress(Bitmap.CompressFormat.JPEG, 92, fo);
        }
        bmp.recycle();
        return out.length() > 0 ? out.getName() : null;
    }

    private Bitmap decodeScaled(Uri u) {
        if (Build.VERSION.SDK_INT >= 28) {
            try {
                ImageDecoder.Source src = ImageDecoder.createSource(act.getContentResolver(), u);
                return ImageDecoder.decodeBitmap(src, (decoder, info, source) -> {
                    int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                    float sc = Math.min(1f, (float) MAX_SIDE / Math.max(w, h));
                    if (sc < 1f) decoder.setTargetSize(Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc)));
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                });
            } catch (Throwable t) {
                // نجرب الطريقة القديمة
            }
        }
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            try (InputStream in = act.getContentResolver().openInputStream(u)) {
                BitmapFactory.decodeStream(in, null, bounds);
            }
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2;
            BitmapFactory.Options opt = new BitmapFactory.Options();
            opt.inSampleSize = sample;
            Bitmap b;
            try (InputStream in = act.getContentResolver().openInputStream(u)) {
                b = BitmapFactory.decodeStream(in, null, opt);
            }
            if (b == null) return null;
            int rot = 0;
            try (InputStream in = act.getContentResolver().openInputStream(u)) {
                if (in != null) {
                    int or = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
                    rot = or == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : or == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : or == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
                }
            } catch (Exception ignored) {
            }
            float sc = Math.min(1f, (float) MAX_SIDE / Math.max(b.getWidth(), b.getHeight()));
            Matrix m = new Matrix();
            if (sc < 1f) m.postScale(sc, sc);
            if (rot != 0) m.postRotate(rot);
            if (!m.isIdentity()) {
                Bitmap r = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
                if (r != b) b.recycle();
                b = r;
            }
            return b;
        } catch (Throwable t) {
            return null;
        }
    }


    /* ردود الشاشات الخارجية */
    boolean handle(int requestCode, int resultCode, Intent data) {
        if (requestCode == R_PDF) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                ArrayList<Uri> uris = new ArrayList<>();
                ClipData clip = data.getClipData();
                if (clip != null) { for (int k = 0; k < clip.getItemCount(); k++) uris.add(clip.getItemAt(k).getUri()); }
                else if (data.getData() != null) uris.add(data.getData());
                if (!uris.isEmpty()) preparePdfAndDeliver(uris);
            }
            return true;
        }
        if (requestCode == R_PICK || requestCode == R_PHOTO || requestCode == R_SCAN) {
            if (resultCode != Activity.RESULT_OK) return true;
            ArrayList<Uri> uris = new ArrayList<>();
            boolean scanned = false;
            if (requestCode == R_PICK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null) { for (int k = 0; k < clip.getItemCount(); k++) uris.add(clip.getItemAt(k).getUri()); }
                else if (data.getData() != null) uris.add(data.getData());
            } else if (requestCode == R_PHOTO) {
                String path = prefs.getString("camPath", null);
                if (path != null) { File f = new File(path); if (f.exists() && f.length() > 0) uris.add(Uri.fromFile(f)); }
            } else {
                scanned = true;
                GmsDocumentScanningResult r = data == null ? null : GmsDocumentScanningResult.fromActivityResultIntent(data);
                if (r != null && r.getPages() != null) for (GmsDocumentScanningResult.Page p : r.getPages()) uris.add(p.getImageUri());
            }
            prepareAndDeliver(uris, scanned);
            return true;
        }
        if (requestCode == R_SPEECH) {
            String text = "";
            if (resultCode == Activity.RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null && !r.isEmpty()) text = r.get(0);
            }
            web.evaluateJavascript("window.onNativeSpeech && onNativeSpeech(" + JSONObject.quote(speechTarget == null ? "" : speechTarget) + "," + JSONObject.quote(text) + ")", null);
            return true;
        }
        return false;
    }

    /* نفس دوال جسر شاشة الأوراق */
    void pickImages() { act.runOnUiThread(this::launchGallery); }
    void takePhoto() { act.runOnUiThread(this::launchCamera); }
    void pickPdf() { act.runOnUiThread(this::launchPdf); }
    void scanDocs() { act.runOnUiThread(this::launchScanner); }
    String takePending() { synchronized (LOCK) { String v = prefs.getString("pending", null); prefs.edit().remove("pending").commit(); return v; } }
    void cleanupPicked(String json) {
        try { JSONArray a = new JSONArray(json); for (int i = 0; i < a.length(); i++) new File(pickedDir, new File(a.getString(i)).getName()).delete(); } catch (Exception ignored) { }
    }
    void shareReset() { synchronized (multi) { multi.clear(); File[] old = new File(act.getCacheDir(), "multi").listFiles(); if (old != null) for (File f : old) f.delete(); } }
    boolean shareAdd(String base64, String name) {
        try {
            File dir = new File(act.getCacheDir(), "multi"); dir.mkdirs();
            File f = new File(dir, name.replaceAll("[\\\\/:*?\"<>|]", "-"));
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
            synchronized (multi) { multi.add(FileProvider.getUriForFile(act, act.getPackageName() + ".files", f)); }
            return true;
        } catch (Exception e) { return false; }
    }
    void shareSendAll(String title) {
        final ArrayList<Uri> uris; synchronized (multi) { uris = new ArrayList<>(multi); }
        if (uris.isEmpty()) return;
        Intent i = new Intent(Intent.ACTION_SEND_MULTIPLE); i.setType("application/pdf");
        i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris); i.putExtra(Intent.EXTRA_SUBJECT, title); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        act.runOnUiThread(() -> { try { act.startActivity(Intent.createChooser(i, "إرسال " + title)); } catch (Exception e) { Toast.makeText(act, "تعذّر إرسال الملفات", Toast.LENGTH_SHORT).show(); } });
    }
    void shareFile(String base64, String name, String mime) {
        try {
            File dir = new File(act.getCacheDir(), "share"); dir.mkdirs();
            File f = new File(dir, name.replaceAll("[\\\\/:*?\"<>|]", "-"));
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(act, act.getPackageName() + ".files", f);
            Intent i = new Intent(Intent.ACTION_SEND); i.setType(mime); i.putExtra(Intent.EXTRA_STREAM, uri); i.putExtra(Intent.EXTRA_SUBJECT, name); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            act.runOnUiThread(() -> act.startActivity(Intent.createChooser(i, "إرسال " + name)));
        } catch (Exception e) { act.runOnUiThread(() -> Toast.makeText(act, "تعذّر إرسال الملف", Toast.LENGTH_SHORT).show()); }
    }
    void startSpeech(String targetId) {
        speechTarget = targetId;
        act.runOnUiThread(() -> {
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-PS"); i.putExtra(RecognizerIntent.EXTRA_PROMPT, "تكلّم الآن");
            try { act.startActivityForResult(i, R_SPEECH); }
            catch (ActivityNotFoundException e) { Toast.makeText(act, "الإدخال الصوتي غير متوفر على هذا الجهاز", Toast.LENGTH_SHORT).show(); web.evaluateJavascript("window.onNativeSpeech && onNativeSpeech('', '')", null); }
        });
    }
}

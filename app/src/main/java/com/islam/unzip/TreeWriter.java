package com.islam.unzip;

import android.content.ContentResolver;

import androidx.documentfile.provider.DocumentFile;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** يكتب الملفات المستخرجة داخل المجلد الذي اختاره المستخدم */
final class TreeWriter {
    private final ContentResolver cr;
    private final Map<String, DocumentFile> dirs = new HashMap<>();
    private final Set<String> fresh = new HashSet<>(); // مجلدات أنشأناها الآن (لا داعي للبحث فيها)

    TreeWriter(ContentResolver cr, DocumentFile root, boolean rootIsNew) {
        this.cr = cr;
        dirs.put("", root);
        if (rootIsNew) fresh.add("");
    }

    DocumentFile dir(String path) throws IOException {
        DocumentFile d = dirs.get(path);
        if (d != null) return d;
        int i = path.lastIndexOf('/');
        String parent = i < 0 ? "" : path.substring(0, i);
        String name = path.substring(i + 1);
        DocumentFile p = dir(parent);
        DocumentFile f = fresh.contains(parent) ? null : p.findFile(name);
        if (f == null || !f.isDirectory()) {
            f = p.createDirectory(name);
            if (f == null) throw new IOException("تعذر إنشاء المجلد: " + name);
            fresh.add(path);
        }
        dirs.put(path, f);
        return f;
    }

    OutputStream file(String path) throws IOException {
        int i = path.lastIndexOf('/');
        String parent = i < 0 ? "" : path.substring(0, i);
        String name = path.substring(i + 1);
        DocumentFile p = dir(parent);
        if (!fresh.contains(parent)) {
            DocumentFile old = p.findFile(name);
            if (old != null && old.isFile()) old.delete(); // استبدال الملف القديم
        }
        DocumentFile f = p.createFile("application/octet-stream", name);
        if (f == null) throw new IOException("تعذر إنشاء الملف: " + name);
        OutputStream o = cr.openOutputStream(f.getUri(), "w");
        if (o == null) throw new IOException("تعذر الكتابة: " + name);
        return new BufferedOutputStream(o, 1 << 16);
    }
}

package com.islam.unzip;

import net.lingala.zip4j.ZipFile;
import net.lingala.zip4j.exception.ZipException;
import net.lingala.zip4j.model.FileHeader;
import net.sf.sevenzipjbinding.ExtractOperationResult;
import net.sf.sevenzipjbinding.IArchiveOpenCallback;
import net.sf.sevenzipjbinding.ICryptoGetTextPassword;
import net.sf.sevenzipjbinding.IInArchive;
import net.sf.sevenzipjbinding.SevenZip;
import net.sf.sevenzipjbinding.SevenZipException;
import net.sf.sevenzipjbinding.impl.RandomAccessFileInStream;
import net.sf.sevenzipjbinding.simple.ISimpleInArchive;
import net.sf.sevenzipjbinding.simple.ISimpleInArchiveItem;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.util.List;

/** محرك فك الضغط: ZIP عبر zip4j، وباقي الصيغ (RAR/RAR5/7Z/TAR/GZ...) عبر محرك 7-Zip */
final class Extractor {
    static final class NeedPassword extends IOException {}
    static final class WrongPassword extends IOException {}
    static final class BadFormat extends IOException { BadFormat(String m) { super(m); } }

    interface Progress { void on(long done, long total, String name, int files); }

    private final TreeWriter w;
    private final Progress p;
    private final byte[] buf = new byte[1 << 16];
    private long done, total;
    private int count;

    Extractor(TreeWriter w, Progress p) { this.w = w; this.p = p; }

    int run(File f, String displayName, String pass) throws Exception {
        byte[] h = head(f);
        boolean isZip = starts(h, 0x50, 0x4B, 0x03, 0x04) || starts(h, 0x50, 0x4B, 0x05, 0x06)
                || starts(h, 0x50, 0x4B, 0x30, 0x30);
        if (isZip) {
            try {
                zip(f, pass);
                return count;
            } catch (NeedPassword | WrongPassword e) {
                throw e;
            } catch (Exception e) {
                if (count > 0) throw e;
                done = 0; total = 0; // نجرب محرك 7-Zip كخطة بديلة
            }
        }
        sevenZip(f, displayName, pass);
        return count;
    }

    // ---------------- ZIP ----------------
    private void zip(File f, String pass) throws Exception {
        boolean hasPass = pass != null && !pass.isEmpty();
        ZipFile zf = hasPass ? new ZipFile(f, pass.toCharArray()) : new ZipFile(f);
        try {
            zf.setCharset(new ArabicZipCharset());
            if (!zf.isValidZipFile()) throw new IOException("zip invalid");
            List<FileHeader> hs = zf.getFileHeaders();
            for (FileHeader fh : hs) if (!fh.isDirectory()) total += fh.getUncompressedSize();
            for (FileHeader fh : hs) {
                String path = Names.clean(fh.getFileName());
                if (path.isEmpty()) continue;
                if (fh.isDirectory()) { w.dir(path); continue; }
                if (fh.isEncrypted() && !hasPass) throw new NeedPassword();
                try (InputStream in = zf.getInputStream(fh); OutputStream out = w.file(path)) {
                    int n;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); add(n, path); }
                }
                count++;
                p.on(done, total, path, count);
            }
        } catch (ZipException e) {
            if (e.getType() == ZipException.Type.WRONG_PASSWORD) throw new WrongPassword();
            throw e;
        } finally {
            try { zf.close(); } catch (IOException ignore) {}
        }
    }

    // ---------------- RAR / 7Z / TAR / GZ ... ----------------
    private static final class OpenCb implements IArchiveOpenCallback, ICryptoGetTextPassword {
        final String pw;
        boolean asked;
        OpenCb(String pw) { this.pw = pw; }
        @Override public void setTotal(Long files, Long bytes) {}
        @Override public void setCompleted(Long files, Long bytes) {}
        @Override public String cryptoGetTextPassword() { asked = true; return pw; }
    }

    private void sevenZip(File f, String displayName, String pass) throws Exception {
        final boolean hasPass = pass != null && !pass.isEmpty();
        final String pw = hasPass ? pass : "";
        RandomAccessFile raf = new RandomAccessFile(f, "r");
        IInArchive arc = null;
        try {
            OpenCb cb = new OpenCb(pw);
            try {
                arc = SevenZip.openInArchive(null, new RandomAccessFileInStream(raf), cb);
            } catch (SevenZipException e) {
                if (cb.asked) throw hasPass ? new WrongPassword() : new NeedPassword();
                throw new BadFormat("صيغة الملف غير مدعومة أو الملف تالف.\nالمدعوم: ZIP, RAR, 7Z, TAR, GZ, BZ2, XZ");
            }
            ISimpleInArchive s = arc.getSimpleInterface();
            ISimpleInArchiveItem[] items = s.getArchiveItems();
            for (ISimpleInArchiveItem it : items) {
                if (!it.isFolder()) { Long z = it.getSize(); if (z != null) total += z; }
            }
            String fallback = Names.dropLastExt(displayName);
            for (ISimpleInArchiveItem it : items) {
                String raw = it.getPath();
                if (raw == null || raw.isEmpty()) raw = fallback;
                String path = Names.clean(raw);
                if (path.isEmpty()) path = "file";
                if (it.isFolder()) { w.dir(path); continue; }
                if (it.isEncrypted() && !hasPass) throw new NeedPassword();
                final OutputStream out = w.file(path);
                final String nm = path;
                ExtractOperationResult r;
                try {
                    r = it.extractSlow(data -> {
                        try { out.write(data); }
                        catch (IOException ex) { throw new SevenZipException("فشل الكتابة", ex); }
                        add(data.length, nm);
                        return data.length;
                    }, pw);
                } finally {
                    out.close();
                }
                if (r != ExtractOperationResult.OK) {
                    if (r.name().contains("PASSWORD") || (it.isEncrypted() && hasPass)) throw new WrongPassword();
                    if (it.isEncrypted()) throw new NeedPassword();
                    throw new IOException("الملف تالف: " + nm + " (" + r + ")");
                }
                count++;
                p.on(done, total, path, count);
            }
        } finally {
            if (arc != null) try { arc.close(); } catch (Exception ignore) {}
            raf.close();
        }
    }

    // ---------------- أدوات ----------------
    private void add(long n, String name) {
        done += n;
        p.on(done, total, name, count);
    }

    private static byte[] head(File f) throws IOException {
        byte[] h = new byte[16];
        try (FileInputStream in = new FileInputStream(f)) {
            int r = in.read(h);
            if (r < 0) throw new BadFormat("الملف فارغ.");
        }
        return h;
    }

    private static boolean starts(byte[] h, int... sig) {
        if (h.length < sig.length) return false;
        for (int i = 0; i < sig.length; i++) if ((h[i] & 0xFF) != sig[i]) return false;
        return true;
    }
}

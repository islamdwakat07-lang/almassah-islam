package com.islam.unzip;

final class Names {
    private Names() {}

    /** ينظف المسار ويمنع الخروج من مجلد فك الضغط (../) */
    static String clean(String raw) {
        if (raw == null) return "";
        String s = raw.replace('\\', '/');
        StringBuilder b = new StringBuilder();
        for (String part : s.split("/")) {
            part = part.trim();
            if (part.isEmpty() || part.equals(".") || part.equals("..")) continue;
            part = part.replaceAll("[\\x00-\\x1F:*?\"<>|]", "_");
            if (b.length() > 0) b.append('/');
            b.append(part);
        }
        return b.toString();
    }

    /** اسم المجلد الجديد = اسم الملف بدون الامتداد */
    static String baseName(String n) {
        String s = n.replaceAll("(?i)\\.part0*1\\.rar$", "")
                .replaceAll("(?i)\\.(tar\\.gz|tar\\.bz2|tar\\.xz|tgz|tbz2|txz|zip|rar|7z|tar|gz|bz2|xz)$", "");
        s = clean(s).replace('/', '_');
        return s.isEmpty() ? "مستخرج" : s;
    }

    static String dropLastExt(String n) {
        int i = n.lastIndexOf('.');
        return i > 0 ? n.substring(0, i) : n + ".out";
    }
}

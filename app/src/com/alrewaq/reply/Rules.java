package com.alrewaq.reply;

/** قرار الرد لحاله، بدون أي شي من أندرويد، عشان ينفحص بسهولة. */
final class Rules {
    static final long HOUR = 3600000L;
    // يوم المطعم يبدأ 5 الصبح بتوقيت السعودية: رسالة 11:50 م ورسالة 12:10 ص نفس اليوم
    static long day(long ms) { return Math.floorDiv(ms + 3 * HOUR - 5 * HOUR, 24 * HOUR); }

    static String key(String shortcutId, String title) {
        if (shortcutId != null && !shortcutId.trim().isEmpty()) return "i:" + shortcutId.trim();
        String t = cleanTitle(title);
        return t.isEmpty() ? null : "t:" + t;
    }
    /** «محمد (3 رسائل)» هي نفسها «محمد» */
    static String cleanTitle(String t) {
        return t == null ? "" : t.replaceAll("[\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069]", "").replaceAll("\\s*\\([\\d\\u0660-\\u0669]+ [^)]*\\)\\s*$", "").trim();
    }
    static boolean isGroup(String shortcutId, boolean groupFlag, CharSequence conversationTitle) {
        return groupFlag || (conversationTitle != null && conversationTitle.length() > 0)
            || (shortcutId != null && (shortcutId.contains("@g.us") || shortcutId.contains("@broadcast") || shortcutId.contains("@newsletter")));
    }
    /** رسالة اليوم فقط، ومن شخص ما رديت عليه اليوم */
    static boolean due(long when, long now, long lastReply) {
        if (when <= 0 || when > now) when = now;
        return day(when) == day(now) && now - when < 6 * HOUR && (lastReply <= 0 || day(lastReply) != day(now));
    }
}

package com.alrewaq.reply;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Map;

final class Store {
    static final String DEFAULT = "يا هلا فيك في الرواق العنابي 🍇\n\n🛒 الطلب من خلال الموقع فقط:\nhttps://alrewaqalennaby.com\nتلقى فيه المنيو والأسعار، وتختار توصيل أو استلام من الفرع.\n\n🕐 الدوام يومياً من 1:15 الظهر إلى 1:00 بالليل\n🛵 التوصيل من 2:00 الظهر إلى 12:00 بالليل\n\n🎉 للحجوزات وطلبات المناسبات والطلبات الخاصة:\nاكتب طلبك هنا مع التاريخ والوقت، وسوف يتم الرد عليك في أقرب وقت.\n\n📍 جدة، حي الصفا، شارع الشاكرين\nhttps://maps.app.goo.gl/PBjVpLpkkjjpsq3C7\n\nنتشرف بخدمتك 🌹";
    final SharedPreferences set, sent;
    Store(Context c) { set = c.getSharedPreferences("set", 0); sent = c.getSharedPreferences("sent", 0); }
    boolean on() { return set.getBoolean("on", true); }
    /** واتساب الأعمال شغال من البداية، والعادي يختاره صاحب الجوال لأن أهله وأصحابه ممكن يكونون فيه */
    boolean app(String pkg) { return set.getBoolean(pkg, Listener.BUSINESS.equals(pkg)); }
    String text() { return set.getString("text", DEFAULT); }
    long last(String key) { return sent.getLong(key, 0); }
    void mark(String key, long at) {
        SharedPreferences.Editor e = sent.edit();
        for (Map.Entry<String, ?> x : sent.getAll().entrySet()) if (x.getValue() instanceof Long && Rules.day((Long) x.getValue()) != Rules.day(at)) e.remove(x.getKey());
        e.putLong(key, at).commit();
    }
    void unmark(String key) { sent.edit().remove(key).commit(); }
    int today(long now) { int n = 0; for (Object v : sent.getAll().values()) if (v instanceof Long && Rules.day((Long) v) == Rules.day(now)) n++; return n; }
}

package com.alrewaq.reply;

import android.app.Notification;
import android.app.RemoteInput;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

/** يرد من إشعار الواتساب نفسه، مثل رد الموظف من الإشعار. ما يقرأ أي تطبيق ثاني. */
public class Listener extends NotificationListenerService {
    static final String BUSINESS = "com.whatsapp.w4b", NORMAL = "com.whatsapp";
    static volatile boolean connected;
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override public void onListenerConnected() {
        connected = true;
        try { StatusBarNotification[] a = getActiveNotifications(); if (a != null) for (StatusBarNotification s : a) handle(s); } catch (RuntimeException e) { Log.w("reply", "active", e); }
    }
    @Override public void onListenerDisconnected() {
        connected = false;
        NotificationListenerService.requestRebind(new ComponentName(this, Listener.class));
    }
    @Override public void onNotificationPosted(StatusBarNotification s) { handle(s); }

    static String shortcut(Notification n) {
        if (Build.VERSION.SDK_INT < 26) return null;
        try { return (String) Notification.class.getMethod("getShortcutId").invoke(n); } catch (Exception e) { return null; }
    }
    static Notification.Action replyAction(Notification n) {
        if (n.actions != null) for (Notification.Action a : n.actions) if (a.getRemoteInputs() != null) for (RemoteInput r : a.getRemoteInputs()) if (r.getAllowFreeFormInput()) return a;
        return null;
    }

    void handle(StatusBarNotification s) {
        if (s == null || !(BUSINESS.equals(s.getPackageName()) || NORMAL.equals(s.getPackageName()))) return;
        final Store st = new Store(this);
        if (!st.app(s.getPackageName())) return;
        final Notification n = s.getNotification();
        if (!st.on() || st.text().trim().isEmpty() || n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        final Notification.Action act = replyAction(n);
        if (act == null) return;
        Bundle x = n.extras; String id = shortcut(n);
        CharSequence title = x.getCharSequence(Notification.EXTRA_TITLE);
        if (Rules.isGroup(id, x.getBoolean("android.isGroupConversation"), x.getCharSequence("android.conversationTitle"))) return;
        final String who = Rules.key(id, title == null ? null : title.toString()), key = who == null ? null : s.getPackageName() + "|" + who;
        final long now = System.currentTimeMillis();
        if (key == null || !Rules.due(n.when, now, st.last(key))) return;
        st.mark(key, now); // نسجل قبل الإرسال حتى لا تنرسل مرتين
        h.postDelayed(new Runnable() { @Override public void run() { if (!send(act, st.text())) st.unmark(key); } }, 2500);
    }

    boolean send(Notification.Action a, String text) {
        try {
            Intent i = new Intent().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); Bundle b = new Bundle();
            for (RemoteInput r : a.getRemoteInputs()) if (r.getAllowFreeFormInput()) b.putCharSequence(r.getResultKey(), text);
            RemoteInput.addResultsToIntent(a.getRemoteInputs(), i, b);
            a.actionIntent.send(this, 0, i);
            return true;
        } catch (Exception e) { Log.w("reply", "send", e); return false; }
    }
}

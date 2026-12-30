package com.alrewaq.reply;
import static org.junit.Assert.*;
import android.app.*; import android.content.*; import android.os.*; import android.service.notification.*; import android.widget.*; import android.view.*;
import java.util.*; import java.util.concurrent.TimeUnit;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.Config; import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk = 27, manifest = Config.NONE)
public class T {
  Listener l; List<String> got = new ArrayList<>(); int c = 0; Context x;
  @Before public void up() { x = RuntimeEnvironment.application; l = Robolectric.buildService(Listener.class).create().get();
    x.registerReceiver(new BroadcastReceiver() { public void onReceive(Context a, Intent i) { Bundle b = RemoteInput.getResultsFromIntent(i); got.add(i.getStringExtra("to") + "=" + (b == null ? null : b.getCharSequence("k"))); } }, new IntentFilter("R")); }
  StatusBarNotification n(String pkg, String title, String sid, long when, int flags, Bundle ex, boolean reply) {
    Notification.Builder b = new Notification.Builder(x, "ch").setContentTitle(title).setContentText("السلام").setWhen(when).setSmallIcon(1);
    if (sid != null) b.setShortcutId(sid); if (ex != null) b.addExtras(ex);
    b.addAction(new Notification.Action.Builder(0, "مقروء", null).build());
    if (reply) b.addAction(new Notification.Action.Builder(0, "رد", PendingIntent.getBroadcast(x, ++c, new Intent("R").putExtra("to", String.valueOf(title)), 0)).addRemoteInput(new RemoteInput.Builder("k").build()).build());
    Notification q = b.build(); q.flags |= flags;
    return new StatusBarNotification(pkg, pkg, 1, "t" + c, 1, 1, 0, q, android.os.Process.myUserHandle(), when); }
  void post(StatusBarNotification s) { l.onNotificationPosted(s); ShadowLooper.runUiThreadTasksIncludingDelayedTasks(); }
  static final String W = "com.whatsapp.w4b"; long now() { return System.currentTimeMillis(); }
  @Test public void oncePerDay() { Store st = new Store(x);
    post(n(W, "+966 50 000 0000", null, now(), 0, null, true)); assertEquals(1, got.size()); assertEquals("+966 50 000 0000=" + Store.DEFAULT, got.get(0));
    post(n(W, "+966 50 000 0000 (2 رسائل)", null, now(), 0, null, true)); post(n(W, "+966 50 000 0000", null, now(), 0, null, true)); assertEquals(1, got.size());
    post(n(W, "سعد", null, now(), 0, null, true)); assertEquals(2, got.size()); assertEquals(2, st.today(now()));
    st.sent.edit().putLong(W + "|t:سعد", now() - 24 * 3600000L).commit(); post(n(W, "سعد", null, now(), 0, null, true)); assertEquals("next day again", 3, got.size()); }
  @Test public void sameNameTwoPeople() { post(n(W, "محمد", "1@s.whatsapp.net", now(), 0, null, true)); post(n(W, "محمد", "2@s.whatsapp.net", now(), 0, null, true)); post(n(W, "محمد أحمد", "1@s.whatsapp.net", now(), 0, null, true)); assertEquals(2, got.size()); }
  @Test public void ignores() { Bundle g = new Bundle(); g.putBoolean("android.isGroupConversation", true); Bundle t = new Bundle(); t.putCharSequence("android.conversationTitle", "العائلة");
    post(n(W, "قروب", null, now(), 0, g, true)); post(n(W, "قروب", null, now(), 0, t, true)); post(n(W, "قروب", "5@g.us", now(), 0, null, true)); post(n(W, "WhatsApp", null, now(), Notification.FLAG_GROUP_SUMMARY, null, true));
    post(n(W, "مكالمة فائتة", null, now(), 0, null, false)); post(n("com.whatsapp", "صاحبي", null, now(), 0, null, true)); post(n("com.bank", "بنك", null, now(), 0, null, true)); post(n(W, "أمس", null, now() - 25 * 3600000L, 0, null, true)); post(n(W, null, null, now(), 0, null, true)); post(null);
    assertEquals(0, got.size()); }
  @Test public void switches() { Store st = new Store(x); st.set.edit().putBoolean("com.whatsapp", true).putString("text", "هلا").commit(); post(n("com.whatsapp", "علي", null, now(), 0, null, true)); post(n(W, "علي", null, now(), 0, null, true)); assertEquals(Arrays.asList("علي=هلا", "علي=هلا"), got);
    st.set.edit().putBoolean("on", false).commit(); post(n(W, "خالد", null, now(), 0, null, true)); assertEquals(2, got.size()); }
  @Test public void failedSendRetries() { StatusBarNotification s = n(W, "نورة", null, now(), 0, null, true); s.getNotification().actions[1].actionIntent = null; post(s); assertEquals(0, new Store(x).last(W + "|t:نورة")); post(n(W, "نورة", null, now(), 0, null, true)); assertEquals(1, got.size()); }
  @Test public void days() { long d = 1798650000000L; d -= (d + 10800000L) % 86400000L; long h = 3600000L; // 12 ص الرياض
    assertEquals(Rules.day(d - h / 6), Rules.day(d + h / 6)); assertNotEquals(Rules.day(d + 4 * h), Rules.day(d + 5 * h)); assertTrue(Rules.due(d + 6 * h, d + 6 * h, d + h)); assertFalse(Rules.due(d + 4 * h, d + 6 * h, 0)); }
  @Test public void screen() { Main m = Robolectric.buildActivity(Main.class).create().start().resume().get(); assertEquals("ناقص إذن قراءة الإشعارات", m.state.getText().toString()); assertEquals(View.VISIBLE, m.perm.getVisibility());
    android.provider.Settings.Secure.putString(m.getContentResolver(), "enabled_notification_listeners", new ComponentName(m, Listener.class).flattenToString()); Listener.connected = true; m.paint(); assertEquals("شغال ✓", m.state.getText().toString()); m.sw.setChecked(false); assertEquals("الرد الآلي موقف", m.state.getText().toString()); assertFalse(new Store(m).on()); }
}

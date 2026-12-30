package com.alrewaq.reply;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.PowerManager;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class Main extends Activity {
    static final int M = 0xFF7A0D16;
    Store st; TextView state, count; Button perm, bat; Switch sw; EditText msg; final Handler h = new Handler();
    final Runnable tick = new Runnable() { @Override public void run() { paint(); h.postDelayed(this, 2000); } };

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    GradientDrawable box(int c) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(16)); return g; }
    TextView text(String s, int size, int color) { TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setLineSpacing(0, 1.2f); return t; }
    Button button(String s, boolean main, View.OnClickListener l) {
        Button b = new Button(this); b.setText(s); b.setTextSize(17); b.setAllCaps(false); b.setStateListAnimator(null); b.setMinHeight(dp(54));
        b.setTextColor(main ? Color.WHITE : M); b.setBackground(box(main ? M : 0xFFF3E7E6)); b.setOnClickListener(l); return b;
    }
    void add(LinearLayout p, View v, int top) { LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); q.topMargin = dp(top); p.addView(v, q); }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); st = new Store(this);
        final LinearLayout p = new LinearLayout(this); p.setOrientation(LinearLayout.VERTICAL); p.setPadding(dp(18), dp(20), dp(18), dp(40)); p.setLayoutDirection(View.LAYOUT_DIRECTION_RTL); p.setFocusableInTouchMode(true);
        TextView t = text("رد الرواق العنابي", 24, M); t.getPaint().setFakeBoldText(true); add(p, t, 0);
        add(p, text("أي عميل يراسلك يوصله الرد مرة وحدة في اليوم.", 15, 0xFF6B5250), 2);
        state = text("", 18, Color.WHITE); state.setPadding(dp(16), dp(16), dp(16), dp(16)); state.getPaint().setFakeBoldText(true); add(p, state, 14);
        perm = button("اسمح للتطبيق بقراءة الإشعارات", true, new View.OnClickListener() { @Override public void onClick(View v) { open(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); } }); add(p, perm, 10);
        bat = button("خله يشتغل في الخلفية", true, new View.OnClickListener() { @Override public void onClick(View v) { open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); } }); add(p, bat, 10);
        sw = new Switch(this); sw.setText("الرد الآلي"); sw.setTextSize(18); sw.setMinHeight(dp(54)); sw.setChecked(st.on());
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() { @Override public void onCheckedChanged(CompoundButton c, boolean on) { st.set.edit().putBoolean("on", on).commit(); paint(); } }); add(p, sw, 10);
        pick(p, "يرد في واتساب الأعمال", Listener.BUSINESS); pick(p, "يرد في الواتساب العادي", Listener.NORMAL);
        count = text("", 16, 0xFF2A1414); add(p, count, 4);
        TextView l = text("نص الرد", 18, 0xFF2A1414); l.getPaint().setFakeBoldText(true); add(p, l, 18);
        msg = new EditText(this); msg.setText(st.text()); msg.setTextSize(16); msg.setGravity(Gravity.TOP | Gravity.START); msg.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG); msg.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS); msg.setMinLines(8); msg.setPadding(dp(14), dp(14), dp(14), dp(14));
        GradientDrawable e = box(Color.WHITE); e.setStroke(dp(1), 0xFFD9C9C7); msg.setBackground(e); add(p, msg, 8);
        add(p, button("حفظ النص", true, new View.OnClickListener() { @Override public void onClick(View v) {
            String s = msg.getText().toString().trim(); if (s.isEmpty()) { say("اكتب نص الرد أول"); return; }
            st.set.edit().putString("text", s).commit(); p.requestFocus(); say("انحفظ"); } }), 10);
        add(p, button("ابدأ العد من جديد (للتجربة)", false, new View.OnClickListener() { @Override public void onClick(View v) {
            new AlertDialog.Builder(Main.this).setMessage("العملاء اللي وصلهم الرد اليوم بيوصلهم مرة ثانية إذا راسلوك. متأكد؟").setNegativeButton("لا", null).setPositiveButton("إيه", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { st.sent.edit().clear().commit(); paint(); } }).show(); } }), 10);
        add(p, text("ما يرد على القروبات. ويوم المطعم يبدأ 5 الصبح. التطبيق ما عنده إذن إنترنت، فما يرسل محادثاتك لأي مكان.", 14, 0xFF6B5250), 16);
        ScrollView s = new ScrollView(this); s.setBackgroundColor(0xFFF6F0EE); s.setFillViewport(true); s.setFitsSystemWindows(true); s.addView(p); setContentView(s); p.requestFocus();
    }
    void pick(LinearLayout p, String name, final String pkg) {
        CheckBox c = new CheckBox(this); c.setText(name); c.setTextSize(16); c.setMinHeight(dp(48)); c.setChecked(st.app(pkg));
        c.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() { @Override public void onCheckedChanged(CompoundButton v, boolean on) { st.set.edit().putBoolean(pkg, on).commit(); paint(); } }); add(p, c, 0);
    }
    void say(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
    void open(Intent i) { try { startActivity(i); } catch (RuntimeException e) { try { startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (RuntimeException x) { say("افتح إعدادات الجوال"); } } }
    boolean allowed() {
        String a = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners"); if (a == null) return false;
        for (String c : a.split(":")) { ComponentName n = ComponentName.unflattenFromString(c); if (n != null && n.getPackageName().equals(getPackageName())) return true; }
        return false;
    }
    void paint() {
        boolean ok = allowed(), bg = ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName());
        perm.setVisibility(ok ? View.GONE : View.VISIBLE); bat.setVisibility(ok && !bg ? View.VISIBLE : View.GONE);
        if (ok && !Listener.connected) NotificationListenerService.requestRebind(new ComponentName(this, Listener.class));
        boolean any = st.app(Listener.BUSINESS) || st.app(Listener.NORMAL), good = ok && st.on() && any && Listener.connected;
        state.setText(!ok ? "ناقص إذن قراءة الإشعارات" : !st.on() ? "الرد الآلي موقف" : !any ? "اختر الواتساب اللي يرد فيه" : good ? "شغال ✓" : "لحظات، يتصل بالإشعارات...");
        state.setBackground(box(good ? 0xFF1F7A3E : !ok ? 0xFFB3261E : 0xFF9A4F0A));
        count.setText("وصلهم الرد اليوم: " + st.today(System.currentTimeMillis()));
    }
    @Override protected void onResume() { super.onResume(); tick.run(); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(tick); }
}

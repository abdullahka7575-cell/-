set -e; export LC_ALL=C.UTF-8
cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; KS=/home/user/alrewaq-ready/reply-app.keystore
rm -rf out; mkdir -p out/c gen
aapt package -f -m -J gen -M AndroidManifest.xml -S res -I $J
/usr/lib/jvm/java-8-openjdk-amd64/bin/javac -nowarn -encoding UTF-8 -cp /root/.m2/repository/org/robolectric/android-all/8.1.0-robolectric-4611349/android-all-8.1.0-robolectric-4611349.jar -source 8 -target 8 -d out/c $(find src gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=out/classes.dex out/c
aapt package -f -0 arsc -M AndroidManifest.xml -S res -I $J -F out/a.apk
(cd out && aapt add a.apk classes.dex >/dev/null && zipalign -f 4 a.apk b.apk)
[ -f $KS ] || { P=$(openssl rand -hex 16); keytool -genkeypair -keystore $KS -storepass $P -keypass $P -alias k -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Alrewaq" 2>/dev/null; (umask 077; echo $P > $KS.pass); }
apksigner sign --ks $KS --ks-pass file:$KS.pass --out out/reply.apk out/b.apk
apksigner verify --verbose out/reply.apk | head -4; aapt dump badging out/reply.apk | head -5; aapt dump permissions out/reply.apk; ls -la out/reply.apk

#!/bin/bash
# Fabrique l'AAB (Google Play) et l'APK (installation directe), sans Android
# Studio, avec les paquets d'Ubuntu 24.04 :
#   apt install default-jdk aapt zipalign apksigner dalvik-exchange \
#       libandroid-23-java android-framework-res
# et bundletool : https://github.com/google/bundletool/releases
#
# KEYSTORE, KEYSTORE_PASS : clé de signature, la même pour chaque mise à jour.
# BUNDLETOOL : chemin de bundletool-all-*.jar
set -euo pipefail
cd "$(dirname "$0")"
VERSION_CODE=$(sed -n 's/.*versionCode \([0-9]*\).*/\1/p' app/build.gradle)
VERSION_NAME=$(sed -n 's/.*VERSION = "\(.*\)".*/\1/p' app/src/main/java/ch/appelmaison/app/Prefs.java)
ANDROID_JAR=/usr/share/java/com.android.android-23.jar
FRAMEWORK=/usr/share/android-framework-res/framework-res.apk
ZXING=app/libs/zxing-core-3.4.1.jar
MAIN=app/src/main
B=build
OUT=$B/AppelMaison-$VERSION_NAME
rm -rf $B && mkdir -p $B/{gen,classes,zxing,base/manifest,base/dex}

# Android Studio lit l'identifiant dans build.gradle ; aapt2, dans le manifeste.
sed -e 's/<manifest /<manifest package="app.appelmaison" /' -e 's/\(android:name\|parentActivityName\)="\./\1="ch.appelmaison.app./' -e 's/"specialUse"/"dataSync"/' \
    $MAIN/AndroidManifest.xml > $B/AndroidManifest.xml
aapt2 compile --dir $MAIN/res -o $B/res.zip
aapt2 link --proto-format -I $FRAMEWORK --manifest $B/AndroidManifest.xml -A $MAIN/assets --java $B/gen --custom-package ch.appelmaison.app \
    --min-sdk-version 26 --target-sdk-version 36 \
    --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" -o $B/proto.zip $B/res.zip
unzip -q $B/proto.zip -d $B/base
mv $B/base/AndroidManifest.xml $B/base/manifest/
java -cp "$BUNDLETOOL" tools/PatchManifest.java $B/base/manifest/AndroidManifest.xml

javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath $ANDROID_JAR -cp $ZXING \
    -d $B/classes $(find $MAIN/java $B/gen -name '*.java')
# Seulement la partie QR code de ZXing.
(cd $B/zxing && unzip -q ../../$ZXING 'com/google/zxing/*.class' 'com/google/zxing/common/*' 'com/google/zxing/qrcode/*')
dalvik-exchange --dex --min-sdk-version=26 --output=$B/base/dex/classes.dex $B/classes $B/zxing

(cd $B/base && zip -qr ../base.zip .)
java -jar "$BUNDLETOOL" build-bundle --modules=$B/base.zip --output=$OUT.aab
ALIAS=$(keytool -list -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" 2>/dev/null | sed -n 's/^\([^,]*\),.*PrivateKeyEntry.*/\1/p')
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" \
    $OUT.aab "$ALIAS" > /dev/null

# L'APK est tiré de l'AAB, comme le fait Google Play.
java -jar "$BUNDLETOOL" validate --bundle=$OUT.aab > /dev/null
java -jar "$BUNDLETOOL" build-apks --mode=universal --bundle=$OUT.aab --output=$B/universal.apks \
    --ks="$KEYSTORE" --ks-pass="pass:$KEYSTORE_PASS" --ks-key-alias="$ALIAS"
unzip -qp $B/universal.apks universal.apk > $OUT.apk
apksigner verify --min-sdk-version 26 $OUT.apk
ls -l $OUT.*

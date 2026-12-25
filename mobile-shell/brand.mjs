import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const main = "android/app/src/main";
const manifest = main + "/AndroidManifest.xml";
const styles = main + "/res/values/styles.xml";
copyFileSync("../public/brand/icon-512.png", main + "/res/drawable/atnewslo.png");
writeFileSync(manifest, readFileSync(manifest,"utf8")
  .replace(/@mipmap\/ic_launcher(?:_round)?/g, "@drawable/atnewslo")
  .replace('android:allowBackup="true"', 'android:allowBackup="false" android:usesCleartextTraffic="false"'));
writeFileSync(styles, readFileSync(styles,"utf8").replace(
  '<item name="android:background">@drawable/splash</item>',
  '<item name="windowSplashScreenBackground">#062356</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/atnewslo</item>'
));

// Each upload to Google Play needs an increasing version code.
const gradle = "android/app/build.gradle";
const version = Number(process.env.ANDROID_VERSION_CODE ?? process.env.GITHUB_RUN_NUMBER ?? 1);
if (!Number.isInteger(version) || version < 1 || version > 2100000000) throw Error("Invalid Android version");
const build = readFileSync(gradle, "utf8");
if (!/versionCode \d+/.test(build)) throw Error("Missing Android versionCode");
writeFileSync(gradle, build.replace(/versionCode \d+/, "versionCode " + version));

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

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const main = "android/app/src/main";
const resDir = path.join(main, "res");
const assetsDir = "brand-assets";

if (existsSync(main)) {
  // 1. Copy pre-generated crisp adaptive & legacy icons (1A · Mic + AT@ White) into Android res/
  if (existsSync(assetsDir)) {
    const dirs = readdirSync(assetsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const dir of dirs) {
      const srcFolder = path.join(assetsDir, dir.name);
      const dstFolder = path.join(resDir, dir.name);
      mkdirSync(dstFolder, { recursive: true });
      for (const file of readdirSync(srcFolder)) {
        if (file.endsWith(".png")) {
          copyFileSync(path.join(srcFolder, file), path.join(dstFolder, file));
        }
      }
    }
  } else {
    mkdirSync(path.join(resDir, "drawable"), { recursive: true });
    copyFileSync("../public/brand/icon-512.png", path.join(resDir, "drawable/atnewslo.png"));
  }

  // 2. Keep AndroidManifest.xml wired to proper adaptive @mipmap/ic_launcher + security hardening + Android 11+ TTS query
  const manifest = path.join(main, "AndroidManifest.xml");
  let manifestXml = readFileSync(manifest, "utf8");
  manifestXml = manifestXml
    .replace('android:icon="@drawable/atnewslo"', 'android:icon="@mipmap/ic_launcher"')
    .replace('android:roundIcon="@drawable/atnewslo"', 'android:roundIcon="@mipmap/ic_launcher_round"')
    .replace('android:allowBackup="true"', 'android:allowBackup="false" android:usesCleartextTraffic="false"');
  if (!manifestXml.includes("usesCleartextTraffic")) {
    manifestXml = manifestXml.replace("<application", '<application android:usesCleartextTraffic="false"');
  }
  if (!manifestXml.includes("TTS_SERVICE")) {
    manifestXml = manifestXml.replace(
      "</manifest>",
      `    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n</manifest>`,
    );
  }
  writeFileSync(manifest, manifestXml);

  // 3. Ensure adaptive icon background matches Option 1 Navy Broadcast icon seamlessly (#041637)
  const icBg = path.join(resDir, "values/ic_launcher_background.xml");
  mkdirSync(path.dirname(icBg), { recursive: true });
  writeFileSync(
    icBg,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#041637</color>\n</resources>\n`,
  );

  // 3b. Ensure launcher display name stays "@NewsLo"
  const stringsXmlPath = path.join(resDir, "values/strings.xml");
  if (existsSync(stringsXmlPath)) {
    const updatedStrings = readFileSync(stringsXmlPath, "utf8")
      .replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">@NewsLo</string>')
      .replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">@NewsLo</string>');
    writeFileSync(stringsXmlPath, updatedStrings);
  }

  // 4. Match Android 12+ splash screen seamlessly to the Navy Broadcast @NewsLo icon
  const styles = path.join(resDir, "values/styles.xml");
  let stylesXml = readFileSync(styles, "utf8");
  stylesXml = stylesXml.replace(
    /<style name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/,
    `<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">\n        <item name="windowSplashScreenBackground">#041637</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/atnewslo</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    </style>`,
  );
  writeFileSync(styles, stylesXml);

  // 5. Increment Play Store versionCode automatically on CI
  const gradle = "android/app/build.gradle";
  const version = Number(process.env.ANDROID_VERSION_CODE ?? process.env.GITHUB_RUN_NUMBER ?? 1);
  if (!Number.isInteger(version) || version < 1 || version > 2100000000) throw Error("Invalid Android version");
  const build = readFileSync(gradle, "utf8");
  if (!/versionCode \d+/.test(build)) throw Error("Missing Android versionCode");
  writeFileSync(gradle, build.replace(/versionCode \d+/, "versionCode " + version));

  // 6. Wire Android hardware/gesture Back to WebView history so screens pop back cleanly before exiting
  const mainAct = path.join(main, "java/in/atnewslo/app/MainActivity.java");
  if (existsSync(path.dirname(mainAct))) {
    writeFileSync(
      mainAct,
      `package in.atnewslo.app;

import android.graphics.Color;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;

    private final class TtsBridge {
        @JavascriptInterface
        public boolean speak(String text, String langTag) {
            if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) return false;
            runOnUiThread(() -> {
                try {
                    Locale loc = (langTag != null && langTag.toLowerCase(Locale.ROOT).startsWith("te"))
                        ? Locale.forLanguageTag("te-IN")
                        : Locale.forLanguageTag("en-IN");
                    int avail = tts.setLanguage(loc);
                    if (avail == TextToSpeech.LANG_MISSING_DATA || avail == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.forLanguageTag("en-IN"));
                    }
                    tts.setSpeechRate(0.96f);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "atnewslo-story");
                } catch (Exception ignored) {
                }
            });
            return true;
        }

        @JavascriptInterface
        public void stop() {
            if (tts == null) return;
            runOnUiThread(() -> {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public boolean isAvailable() {
            return ttsReady;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Native free Telugu/English TTS engine (Android WebView omits window.speechSynthesis)
        try {
            tts = new TextToSpeech(this, status -> {
                ttsReady = (status == TextToSpeech.SUCCESS);
                if (ttsReady && tts != null) {
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) {}
                        @Override public void onDone(String utteranceId) { notifyTtsDone(); }
                        @Override public void onError(String utteranceId) { notifyTtsDone(); }
                    });
                }
            });
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                wv.addJavascriptInterface(new TtsBridge(), "ATNativeTTS");
            }
        } catch (Exception ignored) {
        }

        // Keep WebView cleanly clear of Android status bar & gesture navigation bar on all versions (Android 7–16)
        View root = findViewById(android.R.id.content);
        if (root != null) {
            root.setBackgroundColor(Color.parseColor("#062356"));
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }
        WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        ctrl.setAppearanceLightStatusBars(false);
        ctrl.setAppearanceLightNavigationBars(false);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }

    private void notifyTtsDone() {
        runOnUiThread(() -> {
            try {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null) {
                    wv.evaluateJavascript("window.dispatchEvent(new CustomEvent('at-tts-done'))", null);
                }
            } catch (Exception ignored) {
            }
        });
    }

    @Override
    public void onDestroy() {
        try {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
                tts = null;
            }
        } catch (Exception ignored) {
        }
        super.onDestroy();
    }
}
`,
    );
  }
}

// 6. If iOS project exists (on macOS CI), install exact 1024x1024 App Store icon too
const iosIcon = "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png";
if (existsSync(path.dirname(iosIcon))) {
  copyFileSync("../public/brand/icon-1024.png", iosIcon);
}

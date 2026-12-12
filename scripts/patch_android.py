#!/usr/bin/env python3
"""Делает из проекта Capacitor полноэкранное горизонтальное приложение."""
import glob, re, sys

# 1. Горизонтальная ориентация
mf = 'android/app/src/main/AndroidManifest.xml'
s = open(mf, encoding='utf8').read()
if 'screenOrientation' not in s:
    s = s.replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"', 1)
open(mf, 'w', encoding='utf8').write(s)

# 2. Полноэкранный режим (скрыть панели) + экран не гаснет
files = glob.glob('android/app/src/main/java/**/MainActivity.java', recursive=True)
if not files:
    sys.exit('MainActivity.java not found')
path = files[0]
pkg = re.search(r'package\s+([\w.]+);', open(path, encoding='utf8').read()).group(1)
open(path, 'w', encoding='utf8').write('''package %s;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
}
''' % pkg)
print('patched', path)

# версия приложения 1.1
import os
gp = 'android/app/build.gradle'
if os.path.exists(gp):
    g = open(gp, encoding='utf8').read()
    g = re.sub(r'versionCode\s+\d+', 'versionCode 11', g)
    g = re.sub(r'versionName\s+"[^"]*"', 'versionName "1.1"', g)
    open(gp, 'w', encoding='utf8').write(g)

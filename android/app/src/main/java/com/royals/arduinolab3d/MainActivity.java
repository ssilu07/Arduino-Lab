package com.royals.arduinolab3d;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            final boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            this.bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean isDebug() {
                    return isDebuggable;
                }
            }, "AndroidBuildInfo");
        }
    }
}

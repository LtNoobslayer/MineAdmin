package com.mineadmin.mobile;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private OnBackPressedCallback backPressedCallback;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MinecraftRconPlugin.class);
        super.onCreate(savedInstanceState);

        backPressedCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){ return typeof window.__mineadminHandleBack === 'function' ? window.__mineadminHandleBack() : false; })()",
                        value -> {
                            if ("true".equals(value)) {
                                return;
                            }
                            runDefaultBackBehavior();
                        }
                    );
                } else {
                    runDefaultBackBehavior();
                }
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backPressedCallback);
    }

    private void runDefaultBackBehavior() {
        if (backPressedCallback != null) {
            backPressedCallback.setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
            backPressedCallback.setEnabled(true);
        }
    }
}

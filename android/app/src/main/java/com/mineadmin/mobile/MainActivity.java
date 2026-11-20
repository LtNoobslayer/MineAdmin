package com.mineadmin.mobile;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MinecraftRconPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

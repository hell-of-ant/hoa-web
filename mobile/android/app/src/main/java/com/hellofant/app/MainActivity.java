package com.hellofant.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HoaCalendarPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

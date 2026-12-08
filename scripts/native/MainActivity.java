package com.jdco.uhad;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(ShareReceiverPlugin.class);
    super.onCreate(savedInstanceState);

    // زر الرجوع (والإيماءة من الحافة) يمر أولاً إلى الصفحة، فتقرر هي ما تفعله
    getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
      @Override
      public void handleOnBackPressed() {
        getBridge().getWebView().evaluateJavascript(
            "(window.__nativeBack ? window.__nativeBack() : false)",
            value -> {
              if ("true".equals(value)) return;
              // الصفحة لم تتعامل مع الرجوع: نترك النظام يخرج من التطبيق
              setEnabled(false);
              getOnBackPressedDispatcher().onBackPressed();
              setEnabled(true);
            });
      }
    });
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
  }
}

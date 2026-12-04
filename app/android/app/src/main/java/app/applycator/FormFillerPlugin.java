package app.applycator;

import android.app.Dialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Opens a company's application form in a full-screen browser inside the app and runs Applycator's
 * fill-in script on each page it loads (core/autofill.ts). It never submits: the person checks the
 * form and presses the site's own Submit button. Resolves when the browser is closed.
 */
@CapacitorPlugin(name = "FormFiller")
public class FormFillerPlugin extends Plugin {

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        String script = call.getString("script", "");
        String title = call.getString("title", "");
        String doneLabel = call.getString("doneLabel", "Done");
        if (url == null || !url.startsWith("https://")) {
            call.reject("An https address is needed.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Dialog dialog = new Dialog(getActivity(), android.R.style.Theme_DeviceDefault_Light_NoActionBar);

            LinearLayout root = new LinearLayout(getContext());
            root.setOrientation(LinearLayout.VERTICAL);
            root.setBackgroundColor(Color.parseColor("#f5f1e8"));

            LinearLayout bar = new LinearLayout(getContext());
            bar.setOrientation(LinearLayout.HORIZONTAL);
            bar.setGravity(Gravity.CENTER_VERTICAL);
            int pad = dp(12);
            bar.setPadding(dp(16), pad / 2, pad / 2, pad / 2);

            TextView heading = new TextView(getContext());
            heading.setText(title);
            heading.setTextColor(Color.parseColor("#1b1915"));
            heading.setTypeface(Typeface.DEFAULT_BOLD);
            heading.setTextSize(16);
            heading.setSingleLine(true);
            heading.setEllipsize(TextUtils.TruncateAt.END);
            bar.addView(heading, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button done = new Button(getContext());
            done.setText(doneLabel);
            done.setAllCaps(false);
            done.setMinHeight(dp(44));
            bar.addView(done, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

            WebView web = new WebView(getContext());
            WebSettings settings = web.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            web.setWebChromeClient(new WebChromeClient());
            web.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView view, String loaded) {
                    // Forms are often drawn after the page loads; the script itself waits and retries.
                    view.evaluateJavascript(script, null);
                }
            });

            root.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
            // Keep clear of the status bar, the navigation bar and the keyboard.
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });

            dialog.setContentView(root);
            dialog.setOnKeyListener((d, keyCode, event) -> {
                if (keyCode == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_UP && web.canGoBack()) {
                    web.goBack();
                    return true;
                }
                return false;
            });
            dialog.setOnDismissListener(d -> {
                web.destroy();
                JSObject result = new JSObject();
                result.put("closed", true);
                call.resolve(result);
            });
            done.setOnClickListener(v -> dialog.dismiss());

            web.loadUrl(url);
            dialog.show();
        });
    }

    private int dp(int value) {
        return Math.round(value * getContext().getResources().getDisplayMetrics().density);
    }
}

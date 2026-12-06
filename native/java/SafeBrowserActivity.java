package __PAKET__;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.window.OnBackInvokedDispatcher;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import java.io.ByteArrayInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

public class SafeBrowserActivity extends Activity {

    private WebView web;
    private EditText kolomUrl;
    private ProgressBar progres;
    private FrameLayout lapisanVideo;
    private View tampilanVideo;
    private FilterSitus filter;
    private JSONArray bookmark = new JSONArray();

    private static final String HALAMAN_BLOK =
        "<html><body style='font-family:sans-serif;background:#07110e;color:#e8f1ed;padding:2rem'>"
            + "<h2>Situs ini diblokir</h2><p>Situs ini tidak tersedia di aplikasi belajar sekolah.</p></body></html>";

    private int dp(int n) {
        return (int) (n * getResources().getDisplayMetrics().density);
    }

    private Button tombol(String teks, View.OnClickListener aksi) {
        Button b = new Button(this);
        b.setText(teks);
        b.setAllCaps(false);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(10), 0, dp(10), 0);
        b.setOnClickListener(aksi);
        return b;
    }

    private String keUrl(String masukan) {
        String t = masukan.trim();
        if (t.isEmpty()) return "https://www.google.com/";
        if (t.matches("(?i)^https?://.*")) return t;
        if (!t.contains(" ") && t.matches("^[\\w-]+(\\.[\\w-]+)+(/.*)?$")) return "https://" + t;
        return "https://www.google.com/search?safe=active&q=" + Uri.encode(t);
    }

    private void muat(String url) {
        String aman = filter.amankanPencarian(url);
        if (!filter.boleh(aman)) {
            web.loadData(HALAMAN_BLOK, "text/html", "UTF-8");
            return;
        }
        web.loadUrl(aman);
    }

    @Override
    @SuppressWarnings({"deprecation", "SetJavaScriptEnabled"})
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        JSONObject konfig;
        try {
            konfig = new JSONObject(getIntent().getStringExtra("konfig"));
        } catch (Exception e) {
            finish();
            return;
        }
        filter = new FilterSitus(konfig);
        bookmark = konfig.optJSONArray("bookmark") == null ? new JSONArray() : konfig.optJSONArray("bookmark");

        LinearLayout akar = new LinearLayout(this);
        akar.setOrientation(LinearLayout.VERTICAL);
        akar.setBackgroundColor(Color.parseColor("#07110e"));
        akar.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(4), dp(4), dp(4), dp(4));
        kolomUrl = new EditText(this);
        kolomUrl.setSingleLine(true);
        kolomUrl.setImeOptions(EditorInfo.IME_ACTION_GO);
        kolomUrl.setTextColor(Color.WHITE);
        kolomUrl.setHintTextColor(Color.GRAY);
        kolomUrl.setHint("Cari atau ketik alamat");
        kolomUrl.setOnEditorActionListener((v, aksi, e) -> {
            muat(keUrl(kolomUrl.getText().toString()));
            return true;
        });
        bar.addView(tombol("◀", v -> { if (web.canGoBack()) web.goBack(); }));
        bar.addView(tombol("↻", v -> web.reload()));
        bar.addView(kolomUrl, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bar.addView(tombol("★", v -> tampilBookmark()));
        bar.addView(tombol("Tutup", v -> finish()));
        akar.addView(bar);

        progres = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        akar.addView(progres, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        FrameLayout badan = new FrameLayout(this);
        web = new WebView(this);
        badan.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        lapisanVideo = new FrameLayout(this);
        lapisanVideo.setBackgroundColor(Color.BLACK);
        lapisanVideo.setVisibility(View.GONE);
        badan.addView(lapisanVideo, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        akar.addView(badan, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(akar);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                String aman = filter.amankanPencarian(url);
                if (!filter.boleh(aman)) {
                    view.loadData(HALAMAN_BLOK, "text/html", "UTF-8");
                    return true;
                }
                if (!aman.equals(url)) {
                    view.loadUrl(aman);
                    return true;
                }
                return false;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!filter.bebas() && !filter.boleh(request.getUrl().toString()) && !request.getUrl().toString().startsWith("data:")) {
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Diblokir", null, new ByteArrayInputStream(new byte[0]));
                }
                return null;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null && !url.startsWith("data:")) kolomUrl.setText(url);
                progres.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progres.setVisibility(View.GONE);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int nilai) {
                progres.setProgress(nilai);
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                tampilanVideo = view;
                lapisanVideo.addView(view);
                lapisanVideo.setVisibility(View.VISIBLE);
            }

            @Override
            public void onHideCustomView() {
                lapisanVideo.removeAllViews();
                lapisanVideo.setVisibility(View.GONE);
                tampilanVideo = null;
            }
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::kembali);
        }
        String awal = konfig.optString("url", "https://www.google.com/");
        muat(awal);
    }

    private void tampilBookmark() {
        final int n = bookmark.length();
        if (n == 0) return;
        final String[] nama = new String[n];
        final String[] url = new String[n];
        for (int i = 0; i < n; i++) {
            JSONObject b = bookmark.optJSONObject(i);
            nama[i] = b == null ? "" : b.optString("nama");
            url[i] = b == null ? "" : b.optString("url");
        }
        new AlertDialog.Builder(this).setTitle("Situs belajar").setItems(nama, (d, i) -> muat(url[i])).show();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (Build.VERSION.SDK_INT >= 33) {
            super.onBackPressed();
            return;
        }
        kembali();
    }

    private void kembali() {
        if (tampilanVideo != null) {
            web.getWebChromeClient().onHideCustomView();
        } else if (web.canGoBack()) {
            web.goBack();
        } else {
            finish();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
        }
        super.onDestroy();
    }
}

package com.ajocentral.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge == null || bridge.getWebView() == null) {
            return;
        }

        bridge.getWebView().setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public void onReceivedError(
                WebView view,
                WebResourceRequest request,
                WebResourceError error
            ) {
                if (request.isForMainFrame() && isLocalFallbackPage(request.getUrl())) {
                    showEmergencyFallback(view);
                    return;
                }
                super.onReceivedError(view, request, error);
            }

            @Override
            public void onReceivedHttpError(
                WebView view,
                WebResourceRequest request,
                WebResourceResponse response
            ) {
                if (request.isForMainFrame() && isLocalFallbackPage(request.getUrl())) {
                    showEmergencyFallback(view);
                    return;
                }
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    view.loadUrl("https://localhost/error.html");
                    return;
                }
                super.onReceivedHttpError(view, request, response);
            }
        });
    }

    private boolean isLocalFallbackPage(Uri uri) {
        return "localhost".equals(uri.getHost())
            && uri.getPath() != null
            && (uri.getPath().endsWith("/offline.html")
                || uri.getPath().endsWith("/error.html"));
    }

    private void showEmergencyFallback(WebView view) {
        String html =
            "<!doctype html><html lang='en'><meta charset='utf-8'>"
            + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
            + "<meta name='theme-color' content='#f4f7ff'>"
            + "<title>AJO CENTRAL</title>"
            + "<style>body{margin:0;min-height:100vh;display:grid;place-items:center;"
            + "padding:24px;box-sizing:border-box;background:#f4f7ff;color:#09205f;"
            + "font:16px/1.55 Arial,sans-serif;text-align:center}main{max-width:420px}"
            + ".mark{margin:0 auto 18px;width:54px;height:54px;border-radius:17px;"
            + "display:grid;place-items:center;background:#1057df;color:#fff;font-size:30px;"
            + "font-weight:bold}h1{font-size:25px;line-height:1.2}p{color:#43577e}"
            + "a{display:inline-block;margin-top:14px;padding:15px 28px;border-radius:15px;"
            + "background:#0b4ad6;color:white;text-decoration:none;font-weight:bold}</style>"
            + "<main><div class='mark'>A</div><strong>AJO CENTRAL</strong>"
            + "<h1>We couldn’t open this screen</h1>"
            + "<p>Please check your internet connection and try again. AJO CENTRAL records "
            + "group activity; it does not hold or move your money. If you were entering a "
            + "record, check the latest group activity before trying again.</p>"
            + "<a href='https://jumex-contribution.vercel.app/'>Try again</a></main></html>";
        view.loadDataWithBaseURL(
            "https://localhost/",
            html,
            "text/html",
            "UTF-8",
            null
        );
    }
}

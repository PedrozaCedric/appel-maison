package ch.appelmaison.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Une caméra en direct (assets/player.html : photo, HLS, WebRTC). */
@SuppressLint({"SetJavaScriptEnabled", "ViewConstructor"})
final class StreamView extends WebView {
    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<Link.Subscription> subscriptions = new ArrayList<>();
    private boolean released;

    StreamView(Context context, String entity, boolean muted, boolean cover) {
        super(context);
        setBackgroundColor(Color.TRANSPARENT);
        getSettings().setJavaScriptEnabled(true);
        getSettings().setMediaPlaybackRequiresUserGesture(false);
        getSettings().setAllowFileAccess(false);
        getSettings().setAllowContentAccess(false);
        setVerticalScrollBarEnabled(false);
        setHorizontalScrollBarEnabled(false);
        setFocusable(false);
        // Les gestes appartiennent à l'écran d'appel.
        setOnTouchListener(
                new OnTouchListener() {
                    @Override
                    public boolean onTouch(android.view.View view, android.view.MotionEvent event) {
                        return true;
                    }
                });
        setWebChromeClient(
                new WebChromeClient() {
                    @Override
                    public boolean onConsoleMessage(ConsoleMessage message) {
                        Log.i(Api.TAG, "player: " + message.message());
                        return true;
                    }
                });
        setWebViewClient(
                new WebViewClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                        if (!"/__appel_maison/hls.js".equals(request.getUrl().getPath())) return null;
                        try {
                            return new WebResourceResponse(
                                    "application/javascript", "utf-8", getContext().getAssets().open("hls.js"));
                        } catch (IOException err) {
                            return null;
                        }
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, String url) {
                        return true;
                    }
                });
        addJavascriptInterface(new Bridge(), "Bridge");
        String page;
        try {
            page = Pairing.readAll(context.getAssets().open("player.html"));
        } catch (IOException err) {
            return;
        }
        if (entity == null || !entity.matches("camera\\.[a-z0-9_]+")) return;
        // Même origine que Home Assistant : photos et vidéo se chargent sans détour.
        loadDataWithBaseURL(
                Uri.parse(new Prefs(context).url()) + "/",
                page.replace("__ENTITY__", entity)
                        .replace("__MUTED__", String.valueOf(muted))
                        .replace("__FIT__", cover ? "cover" : "contain"),
                "text/html",
                "utf-8",
                null);
    }

    void release() {
        if (released) return;
        released = true;
        for (Link.Subscription subscription : subscriptions) subscription.cancel();
        subscriptions.clear();
        stopLoading();
        loadUrl("about:blank");
        if (getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) getParent()).removeView(this);
        destroy();
    }

    private void answer(int id, String kind, Object data) {
        if (released) return;
        String json = data == null ? "null" : data instanceof String ? JSONObject.quote((String) data) : data.toString();
        evaluateJavascript("fromApp(" + id + ",'" + kind + "'," + JSONObject.quote(json) + ")", null);
    }

    private final class Bridge {
        /** Appelée par la page : une commande de caméra, rien d'autre. */
        @JavascriptInterface
        public void send(final int id, String text, final boolean subscribe) {
            final JSONObject command = J.parse(text);
            if (command == null) return;
            final String type = command.optString("type");
            if (!type.startsWith("camera/") && !type.equals("state")) return;
            main.post(
                    new Runnable() {
                        @Override
                        public void run() {
                            if (!released) forward(id, type, command, subscribe);
                        }
                    });
        }
    }

    private void forward(final int id, String type, JSONObject command, boolean subscribe) {
        if (type.equals("state")) {
            final String entity = command.optString("entity_id");
            subscriptions.add(
                    Entities.watch(
                            getContext(),
                            java.util.Collections.singleton(entity),
                            new Entities.Listener() {
                                @Override
                                public void onStates(java.util.Map<String, JSONObject> states) {
                                    JSONObject state = states.get(entity);
                                    if (state != null) answer(id, "ok", state);
                                }
                            }));
            return;
        }
        HaSession.Reply reply =
                new HaSession.Reply() {
                    @Override
                    public void ok(Object result) {
                        answer(id, "ok", result);
                    }

                    @Override
                    public void error(String code, String message) {
                        answer(id, "error", String.valueOf(message));
                    }
                };
        if (!subscribe) {
            Link.get(getContext()).command(command, reply);
            return;
        }
        subscriptions.add(
                Link.get(getContext())
                        .subscribe(
                                command,
                                false,
                                reply,
                                new HaSession.Events() {
                                    @Override
                                    public void event(JSONObject event) {
                                        answer(id, "event", event);
                                    }
                                }));
    }
}

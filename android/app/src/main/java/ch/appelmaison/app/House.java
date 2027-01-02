package ch.appelmaison.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Ce que le téléphone envoie à la maison : textes, voix, boutons rapides. Fil principal. */
final class House {
    interface Done {
        /** Null si la maison l'a reçu, sinon la raison. */
        void done(String problem);
    }

    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** Un texte peut être lu ou affiché à la maison. */
    final boolean text;
    /** Une enceinte peut diffuser la voix. */
    final boolean voice;
    final List<String> replies = new ArrayList<>();
    final List<JSONObject> shortcuts = new ArrayList<>();

    /** Réglages du panneau, reçus avec la configuration. */
    House(Context context) {
        JSONObject settings = J.obj(J.parse(new Prefs(context).config()), "settings");
        JSONObject house = J.obj(settings, "house");
        text = house != null && house.optBoolean("text");
        voice = house != null && house.optBoolean("voice");
        JSONArray phrases = house == null ? null : house.optJSONArray("replies");
        for (int i = 0; phrases != null && i < phrases.length(); i++) replies.add(phrases.optString(i));
        JSONArray buttons = settings == null ? null : settings.optJSONArray("shortcuts");
        for (int i = 0; buttons != null && i < buttons.length(); i++) {
            if (buttons.optJSONObject(i) != null) shortcuts.add(buttons.optJSONObject(i));
        }
    }

    /** message : celui auquel on répond, ou null. */
    static void say(Context context, String typed, String message, Done done) {
        String text = typed.substring(0, Math.min(500, typed.length()));
        JSONObject command =
                message == null
                        ? J.of("type", "appel_maison/say", "text", text)
                        : J.of("type", "appel_maison/message_reply", "message_id", message, "text", text);
        send(context, command, done);
    }

    static void shortcut(Context context, String id, String code, Done done) {
        JSONObject command = J.of("type", "appel_maison/run_shortcut", "shortcut_id", id);
        if (code != null) command = J.of("type", "appel_maison/run_shortcut", "shortcut_id", id, "code", code);
        send(context, command, done);
    }

    private static void send(Context context, JSONObject command, final Done done) {
        Link.get(context)
                .device(
                        command,
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                if (result instanceof JSONObject) Messages.update((JSONObject) result);
                                done.done(null);
                            }

                            @Override
                            public void error(String code, String message) {
                                done.done(message == null || message.isEmpty() ? "Envoi impossible" : message);
                            }
                        });
    }

    /** Envoie l'enregistrement, diffusé aussitôt. */
    static void voice(final Context context, final byte[] wav, final String message, final Done done) {
        new Thread("voice") {
            @Override
            public void run() {
                JSONObject answer = null;
                String problem = null;
                try {
                    answer = upload(context, wav, message);
                } catch (IOException | RuntimeException err) {
                    Log.w(Api.TAG, "voix : " + err);
                    problem = err instanceof Refused ? err.getMessage() : "Maison injoignable, message non envoyé";
                }
                final JSONObject result = answer;
                final String reason = problem;
                MAIN.post(
                        new Runnable() {
                            @Override
                            public void run() {
                                if (result != null && result.has("id")) Messages.update(result);
                                done.done(reason);
                            }
                        });
            }
        }.start();
    }

    /** La maison a répondu non, avec une raison à montrer. */
    private static final class Refused extends IOException {
        Refused(String message) {
            super(message);
        }
    }

    private static JSONObject upload(Context context, byte[] wav, String message) throws IOException {
        Prefs prefs = new Prefs(context);
        String path = "/api/appel_maison/voice" + (message == null ? "" : "?message_id=" + message);
        HttpURLConnection http = (HttpURLConnection) new URL(prefs.url() + path).openConnection();
        try {
            http.setConnectTimeout(8000);
            http.setReadTimeout(20000);
            http.setInstanceFollowRedirects(false);
            http.setRequestMethod("POST");
            http.setRequestProperty("Authorization", "Bearer " + prefs.token());
            http.setRequestProperty("Content-Type", "audio/wav");
            http.setDoOutput(true);
            http.setFixedLengthStreamingMode(wav.length);
            http.getOutputStream().write(wav);
            int status = http.getResponseCode();
            if (status == 200) return J.parse(Pairing.readAll(http.getInputStream()));
            InputStream error = http.getErrorStream();
            JSONObject answer = error == null ? null : J.parse(Pairing.readAll(error));
            throw new Refused(J.str(answer, "message", "Réponse de la maison : " + status));
        } finally {
            http.disconnect();
        }
    }
}

package ch.appelmaison.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Messages de la maison : une notification, puis une liste qui reste lisible
 * hors ligne. Home Assistant garde les messages ; l'app en a une copie. Fil
 * principal.
 */
final class Messages {
    interface Listener {
        void onMessagesChanged();
    }

    private static final int NOTIFICATION = 5;
    private static final int MAX = 100;
    /** Au retour d'une longue absence, seulement les derniers et récents. */
    private static final int MAX_LATE = 5;
    private static final long LATE_MS = 3 * 24 * 60 * 60 * 1000L;
    private static final String FILE = "messages.json";

    private static final List<Listener> LISTENERS = new ArrayList<>();
    /** Du plus récent au plus ancien. */
    private static List<JSONObject> messages;

    /** Notifications affichées, pas encore lues. */
    private static final Set<String> SHOWN = new HashSet<>();
    /** La liste est à l'écran. */
    private static boolean visible;

    private static Context app;

    private Messages() {}

    static void init(Context context) {
        app = context;
        Link.get(context)
                .addListener(
                        new Link.StateListener() {
                            private boolean online;

                            @Override
                            public void onLinkState() {
                                boolean now = Link.get(app).state() == Link.ONLINE;
                                boolean fresh = now && !online;
                                online = now;
                                if (fresh) sync();
                            }
                        });
    }

    static void addListener(Listener listener) {
        LISTENERS.add(listener);
    }

    static void removeListener(Listener listener) {
        LISTENERS.remove(listener);
    }

    // Liste ----------------------------------------------------------------

    static List<JSONObject> all() {
        if (messages == null) {
            messages = new ArrayList<>();
            File file = new File(app.getFilesDir(), FILE);
            if (file.exists()) {
                try {
                    JSONArray saved = new JSONArray(Pairing.readAll(new FileInputStream(file)));
                    for (int i = 0; i < saved.length(); i++) messages.add(saved.getJSONObject(i));
                } catch (IOException | JSONException err) {
                    Log.w(Api.TAG, "messages : " + err);
                }
            }
        }
        return messages;
    }

    private static void save() {
        JSONArray out = new JSONArray();
        for (JSONObject message : messages) out.put(message);
        // Écrit à côté puis renommé : jamais de fichier à moitié écrit.
        File temporary = new File(app.getFilesDir(), FILE + ".tmp");
        try {
            FileOutputStream stream = new FileOutputStream(temporary);
            try {
                stream.write(out.toString().getBytes("UTF-8"));
            } finally {
                stream.close();
            }
            if (!temporary.renameTo(new File(app.getFilesDir(), FILE))) Log.w(Api.TAG, "messages : enregistrement");
        } catch (IOException err) {
            Log.w(Api.TAG, "messages : " + err);
        }
        Set<String> ids = new HashSet<>();
        for (JSONObject message : messages) ids.add(message.optString("id"));
        Images.keepOnly(app, ids);
        for (Listener listener : new ArrayList<>(LISTENERS)) listener.onMessagesChanged();
    }

    /** Les messages à montrer : sans ceux supprimés un par un. */
    static List<JSONObject> shown() {
        Set<String> deleted = new Prefs(app).messagesDeleted();
        List<JSONObject> list = new ArrayList<>();
        for (JSONObject message : all()) if (!deleted.contains(message.optString("id"))) list.add(message);
        return list;
    }

    /** Supprime un message de ce téléphone, ou le remet. */
    static void delete(String id, boolean gone) {
        Set<String> deleted = new Prefs(app).messagesDeleted();
        if (gone) deleted.add(id);
        else deleted.remove(id);
        // Oublie ceux que la maison n'a plus.
        Set<String> known = new HashSet<>();
        for (JSONObject message : all()) known.add(message.optString("id"));
        deleted.retainAll(known);
        new Prefs(app).messagesDeleted(deleted);
        for (Listener listener : new ArrayList<>(LISTENERS)) listener.onMessagesChanged();
    }

    private static int index(String id) {
        List<JSONObject> list = all();
        for (int i = 0; i < list.size(); i++) if (list.get(i).optString("id").equals(id)) return i;
        return -1;
    }

    static JSONObject find(String id) {
        int i = index(id);
        return i < 0 ? null : all().get(i);
    }

    /** Tout est lu : plus de notification ni de compteur. */
    static void markRead() {
        long newest = 0;
        for (JSONObject message : all()) newest = Math.max(newest, message.optLong("at"));
        new Prefs(app).messagesRead(newest);
        for (JSONObject message : all()) manager().cancel(tag(message), NOTIFICATION);
        SHOWN.clear();
    }

    static void visible(boolean value) {
        visible = value;
        if (value) markRead();
    }

    /** Vide la liste de ce téléphone ; les autres gardent la leur. */
    static void clear() {
        markRead();
        new Prefs(app).messagesCleared(new Prefs(app).messagesRead());
        all().clear();
        save();
    }

    /** Téléphone dissocié. */
    static void forget() {
        for (JSONObject message : all()) manager().cancel(tag(message), NOTIFICATION);
        all().clear();
        if (!new File(app.getFilesDir(), FILE).delete()) Log.i(Api.TAG, "messages : aucun fichier");
        new Prefs(app).forgetMessages();
        Images.keepOnly(app, new HashSet<String>());
    }

    // Réception ------------------------------------------------------------

    static void incoming(JSONObject message) {
        String id = J.str(message, "id");
        if (id == null) return;
        // Réponse d'un autre téléphone, bouton utilisé, vidéo prête.
        if (message.optBoolean("update")) {
            message.remove("update");
            update(message);
            return;
        }
        if (index(id) >= 0) return;
        if (message.optLong("at") <= new Prefs(app).messagesCleared()) return;
        add(message);
        save();
        notifyPhone(message);
    }

    /** Nouvel état d'un message déjà là. */
    static void update(JSONObject message) {
        int i = index(message.optString("id"));
        if (i < 0) return;
        all().set(i, message);
        save();
    }

    private static void add(JSONObject message) {
        String label = J.str(message, "tag");
        List<JSONObject> list = all();
        // Même étiquette : le nouveau message prend la place de l'ancien.
        for (int i = list.size() - 1; label != null && i >= 0; i--) {
            if (label.equals(J.str(list.get(i), "tag"))) list.remove(i);
        }
        int at = 0;
        while (at < list.size() && list.get(at).optLong("at") > message.optLong("at")) at++;
        list.add(at, message);
        while (list.size() > MAX) list.remove(list.size() - 1);
    }

    /** Messages manqués téléphone éteint, textes complets, boutons déjà utilisés. */
    static void sync() {
        Link.get(app)
                .device(
                        J.of("type", "appel_maison/get_messages"),
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                JSONArray list = ((JSONObject) result).optJSONArray("messages");
                                if (list != null) replace(list);
                            }

                            @Override
                            public void error(String code, String message) {
                                // Intégration plus ancienne, ou connexion perdue.
                            }
                        });
    }

    private static void replace(JSONArray latest) {
        long cleared = new Prefs(app).messagesCleared();
        List<JSONObject> fresh = new ArrayList<>();
        List<JSONObject> list = new ArrayList<>();
        for (int i = 0; i < latest.length(); i++) {
            JSONObject message = latest.optJSONObject(i);
            if (message == null || message.optLong("at") <= cleared) continue;
            if (index(message.optString("id")) < 0) fresh.add(message);
            list.add(message);
        }
        if (list.toString().equals(all().toString())) return;
        messages = list;
        save();
        long limit = System.currentTimeMillis() - LATE_MS;
        for (int i = Math.min(fresh.size(), MAX_LATE) - 1; i >= 0; i--) {
            if (fresh.get(i).optLong("at") > limit) notifyPhone(fresh.get(i));
        }
    }

    // Boutons ----------------------------------------------------------------

    static void press(final String id, int button, final Runnable done) {
        Link.get(app)
                .device(
                        J.of("type", "appel_maison/message_action", "message_id", id, "index", button),
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                update((JSONObject) result);
                                Calls.toast("C'est fait");
                                done.run();
                            }

                            @Override
                            public void error(String code, String message) {
                                Calls.toast(message == null || message.isEmpty() ? "Action impossible" : message);
                                done.run();
                            }
                        });
    }

    // Notification -----------------------------------------------------------

    static String imagePath(JSONObject message) {
        return message.optBoolean("image") ? Images.MESSAGE + message.optString("id") : null;
    }

    private static NotificationManager manager() {
        return (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private static String tag(JSONObject message) {
        return J.str(message, "tag", message.optString("id"));
    }

    private static void notifyPhone(final JSONObject message) {
        if (visible) return;
        final String id = message.optString("id");
        SHOWN.add(id);
        manager().notify(tag(message), NOTIFICATION, build(message, null));
        String path = imagePath(message);
        if (path == null) return;
        // Le texte d'abord, la photo dès qu'elle est là.
        Link.get(app).stayAwake(20000);
        Images.load(
                app,
                path,
                new Images.Callback() {
                    @Override
                    public void done(Bitmap bitmap) {
                        // Déjà lu, effacé ou remplacé entre-temps : ne pas le faire réapparaître.
                        if (bitmap == null || !SHOWN.contains(id) || find(id) == null) return;
                        manager().notify(tag(message), NOTIFICATION, build(message, bitmap));
                    }
                });
    }

    private static Notification build(JSONObject message, Bitmap picture) {
        String id = message.optString("id");
        String title = J.str(message, "title", "Maison");
        String text = message.optString("message");
        String importance = J.str(message, "importance", "normal");
        String channel =
                Quiet.now(app)
                        ? Api.CHANNEL_MESSAGE_LOW
                        : importance.equals("high")
                        ? Api.CHANNEL_MESSAGE_HIGH
                        : importance.equals("low") ? Api.CHANNEL_MESSAGE_LOW : Api.CHANNEL_MESSAGE;
        Notification.Builder builder =
                Api.notification(app, channel)
                        .setContentTitle(title)
                        .setContentText(text)
                        .setWhen(message.optLong("at"))
                        .setShowWhen(true)
                        .setAutoCancel(true)
                        .setOnlyAlertOnce(true)
                        // Verrouillé, le contenu suit le réglage du téléphone.
                        .setVisibility(Notification.VISIBILITY_PRIVATE)
                        .setContentIntent(open(id, -1));
        if (picture == null) {
            builder.setStyle(new Notification.BigTextStyle().bigText(text));
        } else {
            builder.setLargeIcon(picture)
                    .setStyle(
                            new Notification.BigPictureStyle()
                                    .bigPicture(picture)
                                    .bigLargeIcon((Icon) null)
                                    .setSummaryText(text));
        }
        JSONArray buttons = message.optJSONArray("buttons");
        for (int i = 0; buttons != null && i < buttons.length(); i++) {
            // Par l'écran de l'app : Android demande d'abord le déverrouillage.
            builder.addAction(
                    new Notification.Action.Builder(
                                    (Icon) null, J.str(buttons.optJSONObject(i), "label", "?"), open(id, i))
                            .build());
        }
        if (message.optBoolean("reply")) replies(builder, id, buttons == null ? 0 : buttons.length());
        return builder.build();
    }

    /** « Répondre », puis les phrases toutes prêtes, dans les 3 places d'Android. */
    private static void replies(Notification.Builder builder, String id, int used) {
        List<String> phrases = new House(app).replies;
        if (used < 3) {
            RemoteInput field =
                    new RemoteInput.Builder(SystemReceiver.TEXT)
                            .setLabel("Ta réponse, lue à la maison")
                            .setChoices(phrases.toArray(new CharSequence[0]))
                            .build();
            builder.addAction(
                    new Notification.Action.Builder((Icon) null, "Répondre", reply(id, null)).addRemoteInput(field).build());
            used++;
        }
        for (int i = 0; i < phrases.size() && used < 3; i++, used++) {
            builder.addAction(new Notification.Action.Builder((Icon) null, phrases.get(i), reply(id, phrases.get(i))).build());
        }
    }

    private static PendingIntent reply(String id, String text) {
        Intent intent =
                new Intent(app, SystemReceiver.class)
                        .setAction(SystemReceiver.REPLY)
                        .addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
                        .putExtra("message", id);
        if (text != null) intent.putExtra(SystemReceiver.TEXT, text);
        // Android ajoute le texte saisi à l'Intent : il doit rester modifiable.
        int mutable = text == null && Build.VERSION.SDK_INT >= 31 ? 0x02000000 : 0;
        int fixed = text == null ? 0 : PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(
                app, (id + "/" + text).hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | mutable | fixed);
    }

    /** Réponse partie : la notification s'en va. Sinon, elle revient avec son bouton. */
    static void replied(String id, String problem) {
        Calls.toast(problem == null ? "Réponse diffusée à la maison" : problem);
        JSONObject message = find(id);
        if (message == null) return;
        if (problem == null) {
            SHOWN.remove(id);
            manager().cancel(tag(message), NOTIFICATION);
        } else {
            manager().notify(tag(message), NOTIFICATION, build(message, null));
        }
    }

    private static PendingIntent open(String id, int button) {
        return PendingIntent.getActivity(
                app,
                (id + button).hashCode(),
                new Intent(app, MainActivity.class).putExtra("message", id).putExtra("button", button),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}

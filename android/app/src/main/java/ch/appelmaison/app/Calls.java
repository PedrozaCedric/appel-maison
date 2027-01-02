package ch.appelmaison.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Les appels en cours : sonnerie, notification, réponse. Fil principal
 * seulement, sauf push().
 */
final class Calls {
    static final String RINGING = "ringing";
    static final String ANSWERED = "answered";
    private static final int CALL_ID = 2;
    private static final int MAX_RING_MS = 15 * 60 * 1000;

    interface Listener {
        void onCallsChanged();
    }

    /** Un appel, tel que ce téléphone le connaît. */
    static final class Call {
        String id;
        String definitionId;
        String name = "Appel";
        String priority = "normal";
        /** Écrans et boutons ; null tant qu'ils ne sont pas connus. */
        JSONObject definition;
        /** Textes, photos, variables (get_call). */
        JSONObject data = new JSONObject();
        JSONObject overrides = new JSONObject();
        /** Vrai quand ce téléphone a répondu. */
        boolean mine;
        /** Répondu ailleurs, mais continue à sonner ici. */
        String answeredBy;
        long startedAt = SystemClock.elapsedRealtime();
        Link.Subscription subscription;
        JSONObject trace;
        JSONObject phoneState;
        boolean reported;
        boolean joining;

        String screen() {
            return mine ? "active" : RINGING;
        }

        void mark(String step) {
            if (trace == null || trace.has(step)) return;
            try {
                trace.put(step, SystemClock.elapsedRealtime());
            } catch (org.json.JSONException ignored) {
                // Mesure facultative.
            }
        }
    }

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final List<Call> CALLS = new ArrayList<>();
    private static final List<Listener> LISTENERS = new ArrayList<>();
    /** Appels déjà reçus : les deux canaux livrent le même message. */
    private static final Set<String> SEEN = new LinkedHashSet<>();

    private static Context app;
    private static Ringer ringer;
    /** Appel de la notification affichée. */
    private static String shown;
    private static PowerManager.WakeLock wakeLock;

    private Calls() {}

    static void init(Context context) {
        app = context;
        ringer = new Ringer(context);
        wakeLock =
                ((PowerManager) context.getSystemService(Context.POWER_SERVICE))
                        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AppelMaison:call");
        wakeLock.setReferenceCounted(false);
        Link.get(context)
                .addListener(
                        new Link.StateListener() {
                            private boolean online;

                            @Override
                            public void onLinkState() {
                                boolean now = Link.get(app).state() == Link.ONLINE;
                                // Connexion rétablie pendant un appel : tout relire.
                                if (now && !online) {
                                    for (Call call : new ArrayList<>(CALLS)) load(call);
                                }
                                online = now;
                            }
                        });
    }

    static void addListener(Listener listener) {
        LISTENERS.add(listener);
    }

    static void removeListener(Listener listener) {
        LISTENERS.remove(listener);
    }

    static Ringer ringer() {
        return ringer;
    }

    static Call find(String id) {
        for (Call call : CALLS) if (call.id.equals(id)) return call;
        return null;
    }

    /** L'appel à montrer : une alarme critique, celui auquel on a répondu, le plus important. */
    static Call front() {
        Call best = null;
        for (Call call : CALLS) {
            if (best == null || rank(call) >= rank(best)) best = call;
        }
        return best;
    }

    private static int rank(Call call) {
        // Une alarme critique passe même devant une conversation.
        boolean critical = call.priority.equals("critical");
        if (call.mine) return critical ? 4 : 2;
        return critical ? 3 : call.priority.equals("high") ? 1 : 0;
    }

    // Messages reçus --------------------------------------------------------

    /** Déchiffre un message (tous fils) ; faux s'il ne vient pas de notre maison. */
    static boolean push(Context context, final String kind, String blob) {
        final long received = SystemClock.elapsedRealtime();
        final JSONObject payload;
        try {
            payload = Crypto.decrypt(new Prefs(context).key(), kind, blob);
        } catch (Exception err) {
            Log.w(Api.TAG, "message refusé : " + err);
            return false;
        }
        Link.get(context).stayAwake(20000);
        MAIN.post(
                new Runnable() {
                    @Override
                    public void run() {
                        if (kind.equals("incoming_call")) incoming(payload, received);
                        else if (kind.equals("call_cancelled")) cancelled(payload);
                        else if (kind.equals("backup_test")) Power.tested(app);
                        else if (kind.equals("check")) Check.answer(app, payload);
                        else if (kind.equals("message")) Messages.incoming(payload);
                    }
                });
        return true;
    }

    private static void incoming(JSONObject payload, long received) {
        final Call call = new Call();
        call.id = J.str(payload, "call_id");
        if (call.id == null || !remember(call.id)) return;
        call.definitionId = J.str(payload, "definition_id");
        call.priority = J.str(payload, "priority", "normal");
        JSONObject texts = J.obj(payload, "texts");
        if (texts != null) call.data = texts;
        setDefinition(call, cachedDefinition(call.definitionId));
        if (payload.optBoolean("trace")) {
            call.trace = J.of("received", received);
            call.phoneState = phoneState();
        }
        CALLS.add(call);
        wakeLock.acquire(MAX_RING_MS);
        refresh();
        call.mark("notified");
        load(call);
        // Filet de sécurité si la fin de l'appel ne nous parvient jamais.
        MAIN.postDelayed(
                new Runnable() {
                    @Override
                    public void run() {
                        if (CALLS.contains(call) && !call.mine) finish(call, null);
                    }
                },
                MAX_RING_MS);
    }

    private static boolean remember(String id) {
        if (!SEEN.add(id)) return false;
        if (SEEN.size() > 100) SEEN.remove(SEEN.iterator().next());
        return true;
    }

    private static void cancelled(JSONObject payload) {
        // Même si l'appel n'est pas encore arrivé ici : il ne doit plus sonner.
        String id = J.str(payload, "call_id");
        if (id == null) return;
        remember(id);
        Call call = find(id);
        if (call != null) {
            apply(call, J.str(payload, "state", ""), J.str(payload, "answered_by_name"), payload.optBoolean("broadcast"), false);
        }
    }

    /** Applique l'état annoncé par Home Assistant. */
    private static void apply(Call call, String state, String by, boolean broadcast, boolean byMe) {
        if (state.equals(RINGING)) return;
        if (state.equals(ANSWERED)) {
            if (byMe || call.mine) {
                if (!call.mine) {
                    call.mine = true;
                    refresh();
                }
            } else if (broadcast) {
                call.answeredBy = by;
                // Rejoindre un appel auquel quelqu'un d'autre a déjà répondu.
                if (call.joining) call.mine = true;
                refresh();
            } else {
                finish(call, by == null ? "Répondu sur un autre téléphone" : by + " a répondu");
            }
        } else if (state.equals("missed")) {
            missed(call);
            finish(call, null);
        } else {
            finish(call, null);
        }
    }

    // Données de l'appel ---------------------------------------------------

    private static JSONObject cachedDefinition(String id) {
        JSONObject config = J.parse(new Prefs(app).config());
        JSONArray list = config == null ? null : config.optJSONArray("definitions");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject definition = list.optJSONObject(i);
            if (definition != null && definition.optString("id").equals(id)) return definition;
        }
        return null;
    }

    private static void setDefinition(Call call, JSONObject definition) {
        if (definition == null) return;
        call.definition = definition;
        call.name = J.str(definition, "name", call.name);
        call.priority = J.str(definition, "priority", call.priority);
    }

    private static void load(final Call call) {
        Link.get(app)
                .device(
                        J.of("type", "appel_maison/get_call", "call_id", call.id),
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                if (!CALLS.contains(call) || !(result instanceof JSONObject)) return;
                                setDefinition(call, J.obj((JSONObject) result, "definition"));
                                call.mark("loaded");
                                update(call, (JSONObject) result);
                                report(call);
                                if (CALLS.contains(call)) subscribe(call);
                            }

                            @Override
                            public void error(String code, String message) {
                                // Appel terminé entre-temps ; une coupure, elle, se répare seule.
                                if (code.equals("call_error") || code.equals("unauthorized")) finish(call, null);
                            }
                        });
    }

    private static void subscribe(final Call call) {
        if (call.subscription != null) call.subscription.cancel();
        call.subscription =
                Link.get(app)
                        .subscribe(
                                J.of("type", "appel_maison/subscribe_call", "call_id", call.id),
                                true,
                                null,
                                new HaSession.Events() {
                                    @Override
                                    public void event(JSONObject event) {
                                        if (CALLS.contains(call)) update(call, event);
                                    }
                                });
    }

    private static void update(Call call, JSONObject state) {
        JSONObject data = J.obj(state, "data");
        if (data != null) call.data = data;
        JSONObject overrides = J.obj(state, "overrides");
        if (overrides != null) call.overrides = overrides;
        JSONObject ring = J.obj(call.definition, "ring");
        String by = J.str(state, "answered_by");
        apply(
                call,
                J.str(state, "state", ""),
                J.str(state, "answered_by_name"),
                ring != null && ring.optBoolean("broadcast"),
                by != null && by.equals(new Prefs(app).deviceId()));
        if (CALLS.contains(call)) changed();
    }

    // Gestes ---------------------------------------------------------------

    static void answer(final Call call) {
        ringer.stop();
        call.joining = true;
        command(call, "answer", null);
    }

    static void decline(Call call) {
        Link.get(app).device(J.of("type", "appel_maison/decline", "call_id", call.id), null);
        finish(call, null);
    }

    static void hangup(Call call) {
        Link.get(app).device(J.of("type", "appel_maison/hangup", "call_id", call.id), null);
        finish(call, null);
    }

    static void runAction(final Call call, final JSONObject action, String code) {
        final String kind = action.optString("kind");
        JSONObject command = J.of("type", "appel_maison/run_action", "call_id", call.id, "action_id", action.optString("id"));
        if (code != null) {
            try {
                command.put("code", code);
            } catch (org.json.JSONException ignored) {
                // Une chaîne est toujours acceptée.
            }
        }
        send(call, command, kind.equals("perform") || kind.equals("script") ? "C'est fait" : null);
    }

    private static void command(Call call, String name, String success) {
        send(call, J.of("type", "appel_maison/" + name, "call_id", call.id), success);
    }

    private static void send(final Call call, JSONObject command, final String success) {
        Link.get(app)
                .device(
                        command,
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                if (success != null) toast(success);
                                if (CALLS.contains(call) && result instanceof JSONObject) update(call, (JSONObject) result);
                            }

                            @Override
                            public void error(String code, String message) {
                                toast(message == null || message.isEmpty() ? "Action impossible" : message);
                                call.joining = false;
                                if (CALLS.contains(call)) {
                                    // L'appel n'est peut-être plus dans l'état affiché.
                                    if (code.equals("call_error")) load(call);
                                    refresh();
                                }
                            }
                        });
    }

    private static void finish(Call call, String message) {
        if (!CALLS.remove(call)) return;
        if (call.subscription != null) call.subscription.cancel();
        if (message != null) toast(call.name + " : " + message);
        if (CALLS.isEmpty() && wakeLock.isHeld()) wakeLock.release();
        refresh();
    }

    static void toast(String text) {
        Toast.makeText(app, text, Toast.LENGTH_LONG).show();
    }

    // Sonnerie et notifications --------------------------------------------

    private static void changed() {
        for (Listener listener : new ArrayList<>(LISTENERS)) listener.onCallsChanged();
    }

    private static void refresh() {
        Call front = front();
        NotificationManager manager = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (front == null) {
            ringer.stop();
            manager.cancel(CALL_ID);
            shown = null;
        } else {
            if (front.mine || Quiet.call(app, front.priority)) ringer.stop();
            else ringer.start(front.priority);
            // Nouvel appel : une notification neuve, qui s'affiche à nouveau.
            boolean fresh = !front.id.equals(shown);
            if (fresh) manager.cancel(CALL_ID);
            shown = front.id;
            manager.notify(CALL_ID, notification(front));
            if (fresh) show(front);
        }
        changed();
        Power.update(app);
    }

    /** Ouvre l'écran directement si Android le permet ; sinon la notification le fait. */
    private static void show(Call call) {
        if (!Settings.canDrawOverlays(app) && LISTENERS.isEmpty()) return;
        try {
            app.startActivity(activity(call, false));
        } catch (RuntimeException err) {
            Log.i(Api.TAG, "écran : " + err);
        }
    }

    private static Intent activity(Call call, boolean answer) {
        return new Intent(app, CallActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)
                .putExtra("call", call.id)
                .putExtra("answer", answer);
    }

    private static Notification notification(Call call) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(app, 10, activity(call, false), flags);
        Notification.Builder builder =
                Api.notification(app, call.mine ? Api.CHANNEL_LINK : Api.CHANNEL_CALL)
                        .setContentTitle(call.name)
                        .setContentText(call.mine ? "Appel en cours" : "Appel de la maison")
                        .setCategory(Notification.CATEGORY_CALL)
                        .setPriority(Notification.PRIORITY_MAX)
                        .setVisibility(Notification.VISIBILITY_PUBLIC)
                        .setOngoing(true)
                        .setOnlyAlertOnce(true)
                        .setContentIntent(open);
        if (!call.mine) {
            Intent decline =
                    new Intent(app, SystemReceiver.class).setAction(SystemReceiver.DECLINE).putExtra("call", call.id);
            builder.setFullScreenIntent(open, true)
                    .addAction(
                            new Notification.Action.Builder(
                                            null, "Refuser", PendingIntent.getBroadcast(app, 11, decline, flags))
                                    .build())
                    .addAction(
                            new Notification.Action.Builder(
                                            null,
                                            "Répondre",
                                            PendingIntent.getActivity(app, 12, activity(call, true), flags))
                                    .build());
        }
        return builder.build();
    }

    private static void missed(Call call) {
        PendingIntent open =
                PendingIntent.getActivity(app, 13, new Intent(app, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        ((NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE))
                .notify(
                        call.id,
                        3,
                        Api.notification(app, Api.CHANNEL_MISSED)
                                .setContentTitle("Appel manqué : " + call.name)
                                .setContentText("Personne n'a répondu")
                                .setAutoCancel(true)
                                .setShowWhen(true)
                                .setContentIntent(open)
                                .build());
    }

    // Mesure de la latence (Réglages du panneau) ------------------------------

    private static JSONObject phoneState() {
        PowerManager power = (PowerManager) app.getSystemService(Context.POWER_SERVICE);
        NetworkInfo network =
                ((ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE)).getActiveNetworkInfo();
        return J.of(
                "idle", power.isDeviceIdleMode(),
                "interactive", power.isInteractive(),
                "power_save", power.isPowerSaveMode(),
                "battery_optimized", !power.isIgnoringBatteryOptimizations(app.getPackageName()),
                "full_screen_intent", Api.canFullScreen(app),
                "network", network == null ? "none" : network.getTypeName().toLowerCase());
    }

    private static void report(final Call call) {
        if (call.trace == null || call.reported) return;
        call.reported = true;
        final long sent = SystemClock.elapsedRealtime();
        Link.get(app)
                .device(
                        J.of("type", "appel_maison/time"),
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object result) {
                                JSONObject sync =
                                        J.of(
                                                "sent", sent,
                                                "received", SystemClock.elapsedRealtime(),
                                                "server_time", ((JSONObject) result).optDouble("now"));
                                Link.get(app)
                                        .device(
                                                J.of(
                                                        "type", "appel_maison/report_timing",
                                                        "call_id", call.id,
                                                        "report",
                                                                J.of("marks", call.trace, "sync", sync, "device", call.phoneState)),
                                                null);
                            }

                            @Override
                            public void error(String code, String message) {}
                        });
    }
}

package ch.appelmaison.app;

import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.util.Log;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * La connexion à Home Assistant : ouverte en permanence, rétablie toute seule.
 * Les réponses et les événements arrivent sur le fil principal.
 */
final class Link {
    static final int UNPAIRED = 0;
    static final int CONNECTING = 1;
    static final int ONLINE = 2;
    static final int OFFLINE = 3;
    /** Jeton refusé : il faut associer le téléphone à nouveau. */
    static final int REFUSED = 4;
    /** Coupée exprès, pour économiser la batterie. */
    static final int IDLE = 5;

    interface StateListener {
        void onLinkState();
    }

    interface Subscription {
        void cancel();
    }

    private static final int[] BACKOFF_S = {1, 2, 5, 15, 30, 60, 120, 300, 600};
    /** Home Assistant se manifeste au moins toutes les 55 s. */
    private static final int SILENCE_MS = 150000;
    private static final int QUEUE_MS = 20000;
    private static Link instance;

    private final Context context;
    private final Handler main = new Handler(Looper.getMainLooper());
    /** Les écritures réseau sont interdites sur le fil principal. */
    private final ExecutorService sender = Executors.newSingleThreadExecutor();

    private final List<StateListener> listeners = new ArrayList<>();
    private final List<Runnable> waiting = new ArrayList<>();
    private final Object sleep = new Object();
    private final PowerManager.WakeLock wakeLock;
    /** Pendant une tentative de connexion seulement. */
    private final PowerManager.WakeLock connecting;
    private long awakeUntil;

    // Fil principal seulement.
    private Thread worker;
    private int state = UNPAIRED;
    private String detail = "";

    private volatile HaSession session;
    private volatile boolean running;
    private volatile boolean kicked;
    private volatile boolean refused;
    private volatile long lastFrame;

    static Link get(Context context) {
        if (instance == null) instance = new Link(context.getApplicationContext());
        return instance;
    }

    private Link(Context context) {
        this.context = context;
        wakeLock =
                ((PowerManager) context.getSystemService(Context.POWER_SERVICE))
                        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AppelMaison:message");
        wakeLock.setReferenceCounted(false);
        connecting =
                ((PowerManager) context.getSystemService(Context.POWER_SERVICE))
                        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AppelMaison:connect");
        connecting.setReferenceCounted(false);
    }

    int state() {
        return state;
    }

    String detail() {
        return detail;
    }

    void addListener(StateListener listener) {
        listeners.add(listener);
    }

    void removeListener(StateListener listener) {
        listeners.remove(listener);
    }

    /** Garde le téléphone éveillé le temps de traiter un message. */
    synchronized void stayAwake(int ms) {
        // Une demande courte ne doit pas raccourcir une plus longue.
        long until = SystemClock.elapsedRealtime() + ms;
        if (until <= awakeUntil) return;
        awakeUntil = until;
        wakeLock.acquire(ms);
    }

    // Cycle de vie ---------------------------------------------------------

    /** Se connecte, ou réessaie tout de suite si une attente est en cours. */
    void ensure() {
        if (!new Prefs(context).paired()) {
            setState(UNPAIRED, "");
            return;
        }
        // Un jeton refusé le restera : insister ferait bannir le téléphone.
        if (state == REFUSED) return;
        if (worker == null || !worker.isAlive()) {
            running = true;
            worker =
                    new Thread("link") {
                        @Override
                        public void run() {
                            work();
                        }
                    };
            worker.start();
            setState(CONNECTING, "");
        } else {
            kick();
        }
    }

    /** Le réseau a changé : l'ancienne connexion est probablement morte. */
    void reconnect() {
        HaSession current = session;
        if (current != null) close(current);
        ensure();
    }

    /** En veille, une ligne coupée passe inaperçue : on la remplace. */
    void check() {
        if (state == ONLINE && SystemClock.elapsedRealtime() - lastFrame > SILENCE_MS) reconnect();
        else ensure();
    }

    void stop() {
        halt(UNPAIRED);
    }

    /** Coupe au repos ; ensure() ou une commande rouvre la connexion. */
    void pause() {
        if (state != REFUSED) halt(IDLE);
    }

    private void halt(int end) {
        running = false;
        HaSession current = session;
        if (current != null) close(current);
        kick();
        final Thread old = worker;
        worker = null;
        if (old != null) old.interrupt();
        setState(end, "");
    }

    /** Fermer une connexion chiffrée écrit sur le réseau. */
    private void close(final HaSession target) {
        new Thread("link-close") {
            @Override
            public void run() {
                target.close();
            }
        }.start();
    }

    private void kick() {
        synchronized (sleep) {
            kicked = true;
            sleep.notifyAll();
        }
    }

    private void work() {
        final Thread self = Thread.currentThread();
        int failures = 0;
        while (running && !self.isInterrupted()) {
            Prefs prefs = new Prefs(context);
            if (!prefs.paired()) return;
            post(self, CONNECTING, "");
            String error;
            final boolean[] online = {false};
            HaSession current =
                    new HaSession(prefs.url(), prefs.token()) {
                        @Override
                        protected void onFrame() {
                            lastFrame = SystemClock.elapsedRealtime();
                            // Surtout des pings, toutes les 55 s : juste le temps de répondre.
                            stayAwake(500);
                        }
                    };
            session = current;
            try {
                connecting.acquire(20000);
                current.open();
                register(self, current, prefs, online, true);
                stayAwake(3000);
                connecting.release();
                current.readLoop();
                error = "Connexion fermée";
            } catch (HaSession.AuthException err) {
                post(self, REFUSED, err.getMessage());
                return;
            } catch (IOException | RuntimeException err) {
                Log.i(Api.TAG, "link: " + err);
                error = err.getMessage() == null ? err.getClass().getSimpleName() : err.getMessage();
            } finally {
                current.close();
                if (connecting.isHeld()) connecting.release();
                if (session == current) session = null;
            }
            if (!running || self.isInterrupted() || refused) {
                refused = false;
                return;
            }
            post(self, OFFLINE, error);
            if (online[0]) failures = 0;
            int delay = BACKOFF_S[Math.min(failures++, BACKOFF_S.length - 1)];
            synchronized (sleep) {
                if (!kicked) {
                    try {
                        sleep.wait(delay * 1000L);
                    } catch (InterruptedException err) {
                        return;
                    }
                }
                kicked = false;
            }
        }
    }

    /** Inscription du téléphone puis canal direct des messages. */
    private void register(
            final Thread owner,
            final HaSession target,
            final Prefs prefs,
            final boolean[] online,
            final boolean retryId)
            throws IOException {
        final JSONObject device = J.of("device_id", prefs.deviceId());
        final HaSession.Reply subscribed =
                new HaSession.Reply() {
                    @Override
                    public void ok(Object result) {
                        online[0] = true;
                        lastFrame = SystemClock.elapsedRealtime();
                        stayAwake(3000);
                        post(owner, ONLINE, "");
                        loadConfig(target, prefs);
                    }

                    @Override
                    public void error(String code, String message) {
                        target.close();
                    }
                };
        final HaSession.Events pushes =
                new HaSession.Events() {
                    @Override
                    public void event(JSONObject event) {
                        String kind = event.optString("kind");
                        if (kind.equals("channel_closed")) {
                            target.close();
                            return;
                        }
                        if (kind.equals("config_updated")) loadConfig(target, prefs);
                        Calls.push(context, kind, event.optString("payload"));
                    }
                };
        target.send(
                J.of(
                        "type", "appel_maison/register_device",
                        "device_id", prefs.deviceId(),
                        "name", phoneName(),
                        "platform", "android",
                        "app_version", Prefs.VERSION,
                        "encryption_key", prefs.key(),
                        "hardware", hardware()),
                new HaSession.Reply() {
                    @Override
                    public void ok(Object result) {
                        try {
                            target.send(
                                    J.of("type", "appel_maison/subscribe_pushes", "device_id", device.optString("device_id")),
                                    subscribed,
                                    pushes);
                        } catch (IOException err) {
                            target.close();
                        }
                    }

                    @Override
                    public void error(String code, String message) {
                        if (code.equals("unauthorized") && retryId) {
                            // Ancien téléphone révoqué dans le panneau : nouvelle identité.
                            prefs.newDeviceId();
                            try {
                                register(owner, target, prefs, online, false);
                                return;
                            } catch (IOException ignored) {
                                // Fermé ci-dessous.
                            }
                        } else if (code.equals("not_paired") || code.equals("unauthorized")) {
                            refused = true;
                            post(owner, REFUSED, "Ce téléphone n'est plus autorisé");
                        }
                        // Sinon (Home Assistant démarre encore) : nouvel essai plus tard.
                        target.close();
                    }
                },
                null);
    }

    private void loadConfig(HaSession target, final Prefs prefs) {
        try {
            target.send(
                    J.of("type", "appel_maison/get_config", "device_id", prefs.deviceId()),
                    new HaSession.Reply() {
                        @Override
                        public void ok(Object result) {
                            prefs.config(String.valueOf(result));
                            main.post(
                                    new Runnable() {
                                        @Override
                                        public void run() {
                                            notifyListeners();
                                        }
                                    });
                        }

                        @Override
                        public void error(String code, String message) {}
                    },
                    null);
        } catch (IOException err) {
            target.close();
        }
    }

    private void post(final Thread owner, final int value, final String text) {
        main.post(
                new Runnable() {
                    @Override
                    public void run() {
                        if (owner == worker) setState(value, text);
                    }
                });
    }

    private void setState(int value, String text) {
        state = value;
        detail = text;
        if (value == ONLINE) {
            List<Runnable> ready = new ArrayList<>(waiting);
            waiting.clear();
            for (Runnable command : ready) command.run();
        }
        notifyListeners();
    }

    private void notifyListeners() {
        for (StateListener listener : new ArrayList<>(listeners)) listener.onLinkState();
    }

    // Commandes ------------------------------------------------------------

    /** Envoie une commande de ce téléphone (device_id ajouté), dès que possible. */
    void device(JSONObject command, HaSession.Reply reply) {
        request(command, true, reply, null, new int[1]);
    }

    void command(JSONObject command, HaSession.Reply reply) {
        request(command, false, reply, null, new int[1]);
    }

    /** Abonnement valable pour la connexion en cours. */
    Subscription subscribe(JSONObject command, boolean device, HaSession.Reply reply, HaSession.Events events) {
        final int[] id = new int[1];
        final HaSession[] target = {null};
        final boolean[] cancelled = {false};
        request(command, device, reply, guarded(events, cancelled), id, target);
        return new Subscription() {
            @Override
            public void cancel() {
                cancelled[0] = true;
                sender.execute(
                        new Runnable() {
                            @Override
                            public void run() {
                                if (target[0] != null && id[0] != 0) target[0].unsubscribe(id[0]);
                            }
                        });
            }
        };
    }

    private HaSession.Events guarded(final HaSession.Events events, final boolean[] cancelled) {
        return new HaSession.Events() {
            @Override
            public void event(final JSONObject event) {
                main.post(
                        new Runnable() {
                            @Override
                            public void run() {
                                if (!cancelled[0]) events.event(event);
                            }
                        });
            }
        };
    }

    private void request(
            JSONObject command, boolean device, HaSession.Reply reply, HaSession.Events events, int[] id) {
        request(command, device, reply, events, id, new HaSession[1]);
    }

    private void request(
            final JSONObject command,
            final boolean device,
            HaSession.Reply reply,
            final HaSession.Events events,
            final int[] id,
            final HaSession[] used) {
        final HaSession.Reply answer = onMain(reply);
        final Runnable send =
                new Runnable() {
                    @Override
                    public void run() {
                        final HaSession target = session;
                        sender.execute(
                                new Runnable() {
                                    @Override
                                    public void run() {
                                        try {
                                            if (target == null) throw new IOException("Connexion perdue");
                                            if (device) command.put("device_id", new Prefs(context).deviceId());
                                            used[0] = target;
                                            id[0] = target.send(command, answer, events);
                                        } catch (IOException | org.json.JSONException err) {
                                            answer.error("disconnected", "Connexion perdue");
                                        }
                                    }
                                });
                    }
                };
        if (state == ONLINE) {
            send.run();
            return;
        }
        waiting.add(send);
        ensure();
        main.postDelayed(
                new Runnable() {
                    @Override
                    public void run() {
                        if (waiting.remove(send)) answer.error("disconnected", "Maison injoignable");
                    }
                },
                QUEUE_MS);
    }

    private HaSession.Reply onMain(final HaSession.Reply reply) {
        return new HaSession.Reply() {
            @Override
            public void ok(final Object result) {
                if (reply == null) return;
                main.post(
                        new Runnable() {
                            @Override
                            public void run() {
                                reply.ok(result);
                            }
                        });
            }

            @Override
            public void error(final String code, final String message) {
                if (reply == null) return;
                main.post(
                        new Runnable() {
                            @Override
                            public void run() {
                                reply.error(code, message);
                            }
                        });
            }
        };
    }

    // Description du téléphone --------------------------------------------

    static String phoneName() {
        String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER;
        String name = (maker + " " + Build.MODEL).trim();
        if (name.isEmpty()) return "Téléphone";
        return name.substring(0, Math.min(64, name.length()));
    }

    /** Pour l'aperçu du panneau et le choix automatique du canal de secours. */
    private JSONObject hardware() {
        DisplayMetrics metrics = new DisplayMetrics();
        ((android.view.WindowManager) context.getSystemService(Context.WINDOW_SERVICE))
                .getDefaultDisplay()
                .getRealMetrics(metrics);
        int a = Math.round(metrics.widthPixels / metrics.density);
        int b = Math.round(metrics.heightPixels / metrics.density);
        return J.of(
                "manufacturer", cut(Build.MANUFACTURER),
                "model", cut(Build.MODEL),
                "screen",
                        J.of(
                                "width_dp", Math.min(a, b),
                                "height_dp", Math.max(a, b),
                                "density", (double) metrics.density,
                                "insets",
                                        J.of(
                                                "top", bar("status_bar_height", metrics.density),
                                                "bottom", bar("navigation_bar_height", metrics.density),
                                                "left", 0,
                                                "right", 0)));
    }

    private int bar(String name, float density) {
        int id = context.getResources().getIdentifier(name, "dimen", "android");
        return id == 0 ? 0 : Math.round(context.getResources().getDimensionPixelSize(id) / density);
    }

    private static String cut(String text) {
        return text == null ? "" : text.substring(0, Math.min(64, text.length()));
    }
}

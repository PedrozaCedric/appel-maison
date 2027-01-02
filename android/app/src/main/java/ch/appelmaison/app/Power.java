package ch.appelmaison.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;

/**
 * Décide quand la connexion directe doit rester ouverte. Fil principal.
 *
 * Sans économie : en permanence. Avec : seulement écran de l'app ouvert ou appel
 * en cours ; le reste du temps, l'app officielle Home Assistant réveille celle-ci.
 * L'économie ne s'active qu'après un essai réussi de ce réveil, refait chaque
 * jour : s'il échoue, la connexion permanente revient toute seule.
 */
final class Power {
    interface Result {
        /** Null si le réveil a fonctionné, sinon la raison. */
        void done(String problem);
    }

    /** Le temps d'envoyer la dernière réponse avant de couper. */
    private static final int LINGER_MS = 40000;
    private static final int TEST_MS = 30000;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private static int screens;
    private static Result test;
    private static Runnable testTimeout;
    private static Runnable pausing;

    private Power() {}

    private static boolean needed(Context context) {
        return !new Prefs(context).economy() || screens > 0 || test != null || Calls.front() != null;
    }

    static void screen(Context context, boolean visible) {
        screens += visible ? 1 : -1;
        update(context);
    }

    /** À appeler quand une des raisons de rester connecté change. */
    static void update(Context context) {
        final Context app = context.getApplicationContext();
        if (!new Prefs(app).paired()) return;
        if (needed(app)) {
            if (pausing != null) MAIN.removeCallbacks(pausing);
            pausing = null;
            Link link = Link.get(app);
            if (link.state() == Link.UNPAIRED || link.state() == Link.IDLE) {
                Api.startLink(app);
                link.ensure();
            }
            return;
        }
        if (pausing != null) return;
        pausing =
                new Runnable() {
                    @Override
                    public void run() {
                        pausing = null;
                        if (!new Prefs(app).paired() || needed(app)) return;
                        Link.get(app).pause();
                        app.stopService(new Intent(app, LinkService.class));
                    }
                };
        MAIN.postDelayed(pausing, LINGER_MS);
    }

    // Essai du réveil --------------------------------------------------------

    /** Demande à la maison un message qui ne passe que par l'app officielle. */
    static void test(final Context context, Result result) {
        if (test != null) return;
        final Context app = context.getApplicationContext();
        test = result;
        update(app);
        Link.get(app)
                .device(
                        J.of("type", "appel_maison/test_backup"),
                        new HaSession.Reply() {
                            @Override
                            public void ok(Object answer) {
                                if (test == null) return;
                                if (!((JSONObject) answer).optBoolean("sent")) {
                                    finish(app, "Pas de canal de secours pour ce téléphone. Dans le panneau : Téléphones → Modifier.");
                                    return;
                                }
                                testTimeout =
                                        new Runnable() {
                                            @Override
                                            public void run() {
                                                finish(app, "L'app officielle Home Assistant n'a pas réveillé Appel Maison en 30 secondes.");
                                            }
                                        };
                                MAIN.postDelayed(testTimeout, TEST_MS);
                            }

                            @Override
                            public void error(String code, String message) {
                                finish(
                                        app,
                                        code.equals("unknown_command")
                                                ? "Mets d'abord à jour l'intégration Appel Maison dans HACS."
                                                : UNREACHABLE);
                            }
                        });
    }

    private static final String UNREACHABLE = "Maison injoignable : réessaie plus tard.";

    /** Le message d'essai est arrivé. */
    static void tested(Context context) {
        finish(context.getApplicationContext(), null);
    }

    private static void finish(Context app, String problem) {
        if (test == null) return;
        if (testTimeout != null) MAIN.removeCallbacks(testTimeout);
        testTimeout = null;
        Result result = test;
        test = null;
        result.done(problem);
        update(app);
    }

    /** Contrôle quotidien, en économie. */
    static void dailyCheck(final Context context) {
        test(
                context,
                new Result() {
                    @Override
                    public void done(String problem) {
                        // Maison injoignable : cela ne dit rien du réveil.
                        if (problem == null || problem.equals(UNREACHABLE)) return;
                        economy(context, false);
                        warn(context, problem);
                    }
                });
    }

    static void economy(Context context, boolean on) {
        new Prefs(context).economy(on);
        report(context);
        Api.scheduleWatchdog(context);
        update(context);
    }

    /** Le panneau affiche « économie » au lieu de « déconnecté ». */
    static void report(Context context) {
        Link.get(context)
                .device(J.of("type", "appel_maison/set_economy", "economy", new Prefs(context).economy()), null);
    }

    private static void warn(Context context, String problem) {
        PendingIntent open =
                PendingIntent.getActivity(
                        context, 14, new Intent(context, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE);
        ((NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE))
                .notify(
                        4,
                        Api.notification(context, Api.CHANNEL_MISSED)
                                .setContentTitle("Économie de batterie désactivée")
                                .setContentText("Connexion permanente rétablie, les appels arrivent toujours.")
                                .setStyle(
                                        new Notification.BigTextStyle()
                                                .bigText("Connexion permanente rétablie, les appels arrivent toujours. " + problem))
                                .setAutoCancel(true)
                                .setContentIntent(open)
                                .build());
    }
}

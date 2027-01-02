package ch.appelmaison.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

/** Service au premier plan : Android laisse la connexion ouverte. */
public final class LinkService extends Service implements Link.StateListener {
    private static final int ID = 1;

    private final Handler main = new Handler(Looper.getMainLooper());
    private ConnectivityManager.NetworkCallback network;
    private Network current;
    private String shown = "";

    @Override
    public void onCreate() {
        super.onCreate();
        Link link = Link.get(this);
        link.addListener(this);
        startForeground(ID, notification());
        network =
                new ConnectivityManager.NetworkCallback() {
                    @Override
                    public void onAvailable(Network available) {
                        changed(available);
                    }

                    @Override
                    public void onLost(final Network lost) {
                        main.post(
                                new Runnable() {
                                    @Override
                                    public void run() {
                                        if (lost.equals(current)) {
                                            current = null;
                                            Link.get(LinkService.this).reconnect();
                                        }
                                    }
                                });
                    }
                };
        ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE))
                .registerNetworkCallback(
                        new NetworkRequest.Builder()
                                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                                .build(),
                        network);
    }

    /** Wi-Fi retrouvé ou perdu : la connexion suit le réseau actif. */
    private void changed(final Network available) {
        main.postDelayed(
                new Runnable() {
                    @Override
                    public void run() {
                        if (network == null) return;
                        Network active =
                                ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE))
                                        .getActiveNetwork();
                        if (active == null || active.equals(current)) return;
                        boolean switched = current != null;
                        current = active;
                        if (switched) Link.get(LinkService.this).reconnect();
                        else Link.get(LinkService.this).ensure();
                    }
                },
                1000);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(ID, notification());
        if (!new Prefs(this).paired()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        Link.get(this).ensure();
        Api.scheduleWatchdog(this);
        Power.update(this);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        Link.get(this).removeListener(this);
        ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).unregisterNetworkCallback(network);
        network = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onLinkState() {
        if (describe(this).equals(shown)) return;
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(ID, notification());
    }

    static String describe(Context context) {
        switch (Link.get(context).state()) {
            case Link.ONLINE:
                return "Connecté à la maison";
            case Link.CONNECTING:
                return "Connexion…";
            case Link.REFUSED:
                return "Accès refusé : associer à nouveau ce téléphone";
            case Link.IDLE:
                return "Économie de batterie : au repos, prêt à sonner";
            case Link.UNPAIRED:
                return "Non associé";
            default:
                return "Maison injoignable, nouvel essai automatique";
        }
    }

    private Notification notification() {
        shown = describe(this);
        return Api.notification(this, Api.CHANNEL_LINK)
                .setContentTitle(shown)
                .setOngoing(true)
                .setShowWhen(false)
                .setContentIntent(
                        PendingIntent.getActivity(
                                this, 0, new Intent(this, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE))
                .build();
    }
}

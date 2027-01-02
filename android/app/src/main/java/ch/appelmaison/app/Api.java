package ch.appelmaison.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;
import java.lang.reflect.InvocationTargetException;

/**
 * Méthodes publiques d'Android plus récentes que le SDK de compilation
 * (Android 6), appelées par réflexion. L'app demande Android 8 au minimum.
 */
final class Api {
    static final String TAG = "AppelMaison";
    static final String CHANNEL_CALL = "call";
    static final String CHANNEL_LINK = "link";
    static final String CHANNEL_MISSED = "missed";
    static final String CHANNEL_MESSAGE = "message";
    static final String CHANNEL_MESSAGE_HIGH = "message_high";
    static final String CHANNEL_MESSAGE_LOW = "message_low";
    static final int WATCHDOG_MS = 30 * 60 * 1000;
    private static final int DAY_MS = 24 * 60 * 60 * 1000;

    private Api() {}

    static void channel(Context context, String id, String name, int importance, boolean silent) {
        try {
            Class<?> type = Class.forName("android.app.NotificationChannel");
            Object channel =
                    type.getConstructor(String.class, CharSequence.class, int.class).newInstance(id, name, importance);
            type.getMethod("setLockscreenVisibility", int.class).invoke(channel, Notification.VISIBILITY_PUBLIC);
            type.getMethod("setShowBadge", boolean.class).invoke(channel, !silent);
            if (silent) {
                // L'app sonne et vibre elle-même (voir Ringer).
                type.getMethod("setSound", android.net.Uri.class, android.media.AudioAttributes.class)
                        .invoke(channel, null, null);
                type.getMethod("enableVibration", boolean.class).invoke(channel, false);
            }
            NotificationManager.class
                    .getMethod("createNotificationChannel", type)
                    .invoke(context.getSystemService(Context.NOTIFICATION_SERVICE), channel);
        } catch (ReflectiveOperationException err) {
            Log.e(TAG, "channel", err);
        }
    }

    static Notification.Builder notification(Context context, String channel) {
        Notification.Builder builder = new Notification.Builder(context);
        try {
            Notification.Builder.class.getMethod("setChannelId", String.class).invoke(builder, channel);
        } catch (ReflectiveOperationException err) {
            Log.e(TAG, "notification", err);
        }
        return builder.setSmallIcon(R.drawable.ic_stat).setColor(0xFF1565C0);
    }

    /** Démarre la connexion permanente ; faux si Android le refuse maintenant. */
    static boolean startLink(Context context) {
        try {
            Context.class
                    .getMethod("startForegroundService", Intent.class)
                    .invoke(context, new Intent(context, LinkService.class));
            return true;
        } catch (InvocationTargetException err) {
            // Refusé en arrière-plan tant que l'optimisation de batterie est active.
            Log.w(TAG, "startForegroundService", err.getCause());
        } catch (ReflectiveOperationException err) {
            Log.e(TAG, "startForegroundService", err);
        }
        return false;
    }

    static boolean canFullScreen(Context context) {
        if (Build.VERSION.SDK_INT < 34) return true;
        try {
            return (Boolean)
                    NotificationManager.class
                            .getMethod("canUseFullScreenIntent")
                            .invoke(context.getSystemService(Context.NOTIFICATION_SERVICE));
        } catch (ReflectiveOperationException err) {
            return true;
        }
    }

    static boolean notificationsEnabled(Context context) {
        try {
            return (Boolean)
                    NotificationManager.class
                            .getMethod("areNotificationsEnabled")
                            .invoke(context.getSystemService(Context.NOTIFICATION_SERVICE));
        } catch (ReflectiveOperationException err) {
            return true;
        }
    }

    /** L'utilisateur a coupé cette catégorie de notifications. */
    static boolean channelBlocked(Context context, String id) {
        try {
            Object channel =
                    NotificationManager.class
                            .getMethod("getNotificationChannel", String.class)
                            .invoke(context.getSystemService(Context.NOTIFICATION_SERVICE), id);
            return channel != null && (Integer) channel.getClass().getMethod("getImportance").invoke(channel) == 0;
        } catch (ReflectiveOperationException err) {
            return false;
        }
    }

    /** Vérifie la connexion plus tard, même téléphone en veille. */
    static void scheduleWatchdog(Context context) {
        PendingIntent intent =
                PendingIntent.getBroadcast(
                        context,
                        1,
                        new Intent(context, SystemReceiver.class).setAction(SystemReceiver.WATCHDOG),
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (new Prefs(context).economy()) {
            // Essai quotidien du réveil ; attend que le téléphone soit éveillé.
            alarms.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + DAY_MS, intent);
            return;
        }
        alarms.setAndAllowWhileIdle(
                        AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + WATCHDOG_MS, intent);
    }
}

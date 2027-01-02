package ch.appelmaison.app;

import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioManager;
import android.os.PowerManager;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Essai silencieux demandé par la maison : répondre prouve que le message
 * arrive ; la réponse dit aussi ce qui empêcherait un appel critique de sonner.
 */
final class Check {
    private Check() {}

    static void answer(Context context, JSONObject payload) {
        Link.get(context)
                .device(
                        J.of(
                                "type", "appel_maison/report_check",
                                "check_id", J.str(payload, "check_id", ""),
                                "channel", J.str(payload, "channel", ""),
                                "problems", problems(context)),
                        null);
    }

    private static JSONArray problems(Context context) {
        JSONArray found = new JSONArray();
        if (!Api.notificationsEnabled(context)) found.put("notifications");
        else if (Api.channelBlocked(context, Api.CHANNEL_CALL)) found.put("call_channel");
        if (!Api.canFullScreen(context)) found.put("full_screen");
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (!power.isIgnoringBatteryOptimizations(context.getPackageName())) found.put("battery");
        AudioManager audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        if (audio.getStreamVolume(AudioManager.STREAM_ALARM) == 0) found.put("volume");
        if (!new Ringer(context).canPlay("critical")) found.put("sound");
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_NONE) {
            found.put("total_silence");
        }
        return found;
    }
}

package ch.appelmaison.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Vibrator;
import android.util.Log;
import java.io.IOException;

/**
 * Sonnerie en boucle et vibreur, selon la priorité de l'appel :
 * - critique : volume du réveil, s'entend même en silencieux ou « Ne pas déranger » ;
 * - urgente : sonnerie d'appel ;
 * - normale : vibreur seul, sauf autre choix dans l'app.
 */
final class Ringer {
    private static final long[] INSISTENT = {0, 400, 200, 400, 200, 400, 600};
    private static final long[] REGULAR = {0, 800, 700};
    private static final long[] DISCREET = {0, 300, 200, 300, 1700};

    private final Context context;
    private MediaPlayer player;
    /** Priorité de l'appel qui sonne ; null au repos. */
    private String ringing;

    Ringer(Context context) {
        this.context = context;
    }

    void start(String priority) {
        if (priority.equals(ringing)) return;
        stop();
        ringing = priority;
        boolean alarm = priority.equals("critical");
        boolean vibrateOnly = new Prefs(context).vibrateOnly(priority);
        int mode = ((AudioManager) context.getSystemService(Context.AUDIO_SERVICE)).getRingerMode();
        // Vibreur seul : comme une notification, car Android peut couper le
        // vibreur des sonneries quand le téléphone n'est pas en mode vibreur.
        int usage =
                alarm
                        ? AudioAttributes.USAGE_ALARM
                        : vibrateOnly
                                ? AudioAttributes.USAGE_NOTIFICATION
                                : AudioAttributes.USAGE_NOTIFICATION_RINGTONE;
        AudioAttributes audio =
                new AudioAttributes.Builder()
                        .setUsage(usage)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
        if (alarm || (!vibrateOnly && mode == AudioManager.RINGER_MODE_NORMAL)) play(priority, audio);
        if (alarm || mode != AudioManager.RINGER_MODE_SILENT) {
            long[] pattern = alarm ? INSISTENT : priority.equals("high") ? REGULAR : DISCREET;
            ((Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE)).vibrate(pattern, 0, audio);
        }
    }

    /** Son par défaut d'une priorité : réveil pour un appel critique. */
    static int soundType(String priority) {
        return priority.equals("critical") ? RingtoneManager.TYPE_ALARM : RingtoneManager.TYPE_RINGTONE;
    }

    /** Un son est-il lisible pour cette priorité ? Rien ne se fait entendre. */
    boolean canPlay(String priority) {
        MediaPlayer ready =
                open(priority, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
        if (ready != null) ready.release();
        return ready != null;
    }

    private void play(String priority, AudioAttributes audio) {
        player = open(priority, audio);
        if (player != null) player.start();
    }

    /** Le premier son lisible, prêt à jouer ; null s'il n'y en a aucun. */
    private MediaPlayer open(String priority, AudioAttributes audio) {
        String chosen = new Prefs(context).ringtone(priority);
        Uri[] candidates = {
            chosen == null ? null : Uri.parse(chosen),
            RingtoneManager.getActualDefaultRingtoneUri(context, soundType(priority)),
            RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_RINGTONE),
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
        };
        for (Uri uri : candidates) {
            if (uri == null) continue;
            MediaPlayer attempt = new MediaPlayer();
            try {
                attempt.setAudioAttributes(audio);
                attempt.setDataSource(context, uri);
                attempt.setLooping(true);
                attempt.prepare();
                return attempt;
            } catch (IOException | RuntimeException err) {
                Log.w(Api.TAG, "sonnerie " + uri + " : " + err);
                attempt.release();
            }
        }
        return null;
    }

    /** Baisse la sonnerie pendant un message parlé. */
    void duck(boolean quiet) {
        if (player != null) player.setVolume(quiet ? 0.15f : 1f, quiet ? 0.15f : 1f);
    }

    void stop() {
        if (ringing == null) return;
        silence();
        ringing = null;
    }

    /** Coupe le son de cet appel, qui reste affiché. */
    void silence() {
        ((Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE)).cancel();
        if (player != null) {
            player.release();
            player = null;
        }
    }
}

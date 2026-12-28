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
 * Sonnerie en boucle et vibreur. Un appel « critique » sonne comme un réveil :
 * il s'entend même en mode silencieux ou « Ne pas déranger ».
 */
final class Ringer {
    private static final long[] PATTERN = {0, 800, 700};

    private final Context context;
    private MediaPlayer player;
    private boolean ringing;
    private boolean critical;

    Ringer(Context context) {
        this.context = context;
    }

    void start(boolean asAlarm) {
        if (ringing && critical == asAlarm) return;
        stop();
        ringing = true;
        critical = asAlarm;
        int mode = ((AudioManager) context.getSystemService(Context.AUDIO_SERVICE)).getRingerMode();
        AudioAttributes audio =
                new AudioAttributes.Builder()
                        .setUsage(asAlarm ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
        if (asAlarm || mode == AudioManager.RINGER_MODE_NORMAL) play(audio);
        if (asAlarm || mode != AudioManager.RINGER_MODE_SILENT) {
            ((Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE)).vibrate(PATTERN, 0, audio);
        }
    }

    private void play(AudioAttributes audio) {
        String chosen = new Prefs(context).ringtone();
        Uri[] candidates = {
            chosen == null ? null : Uri.parse(chosen),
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
                attempt.start();
                player = attempt;
                return;
            } catch (IOException | RuntimeException err) {
                Log.w(Api.TAG, "sonnerie " + uri + " : " + err);
                attempt.release();
            }
        }
    }

    /** Baisse la sonnerie pendant un message parlé. */
    void duck(boolean quiet) {
        if (player != null) player.setVolume(quiet ? 0.15f : 1f, quiet ? 0.15f : 1f);
    }

    void stop() {
        if (!ringing) return;
        silence();
        ringing = false;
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

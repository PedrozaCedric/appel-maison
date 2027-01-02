package ch.appelmaison.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.widget.TextView;
import java.util.Locale;

/** Enregistre la voix, 30 secondes au plus, puis l'envoie à la maison. */
final class Voice {
    private static final int PERMISSION = 91;
    private static final int MAX_SECONDS = 30;
    private static final int MIN_BYTES = 12000;
    private static final int[] RATES = {16000, 44100};
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static Voice current;

    private final Activity activity;
    private final String message;
    private AlertDialog dialog;
    private TextView clock;
    private AudioRecord recorder;
    private int rate;
    private byte[] pcm;
    private volatile int length;
    private volatile boolean recording;
    private Thread reader;

    private Voice(Activity activity, String message) {
        this.activity = activity;
        this.message = message;
    }

    /** message : celui auquel on répond, ou null. */
    static void open(Activity activity, String message) {
        if (current != null) return;
        if (activity.checkSelfPermission("android.permission.RECORD_AUDIO") != PackageManager.PERMISSION_GRANTED) {
            Calls.toast("Autorise le micro, puis touche à nouveau « Parler »");
            activity.requestPermissions(new String[] {"android.permission.RECORD_AUDIO"}, PERMISSION);
            return;
        }
        Voice voice = new Voice(activity, message);
        if (!voice.start()) {
            Calls.toast("Micro indisponible (déjà utilisé, ou bloqué par le téléphone)");
            return;
        }
        current = voice;
        voice.show();
    }

    /** Écran quitté : rien n'est envoyé. */
    static void cancel(Activity activity) {
        if (current != null && current.activity == activity) current.dialog.dismiss();
    }

    private boolean start() {
        for (int candidate : RATES) {
            int minimum =
                    AudioRecord.getMinBufferSize(
                            candidate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            if (minimum <= 0) continue;
            AudioRecord attempt = null;
            try {
                attempt =
                        new AudioRecord(
                                MediaRecorder.AudioSource.MIC,
                                candidate,
                                AudioFormat.CHANNEL_IN_MONO,
                                AudioFormat.ENCODING_PCM_16BIT,
                                Math.max(minimum * 2, candidate));
                if (attempt.getState() == AudioRecord.STATE_INITIALIZED) {
                    attempt.startRecording();
                    if (attempt.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                        recorder = attempt;
                        rate = candidate;
                        break;
                    }
                }
            } catch (RuntimeException err) {
                Log.w(Api.TAG, "micro : " + err);
            }
            if (attempt != null) attempt.release();
        }
        if (recorder == null) return false;
        pcm = new byte[rate * 2 * MAX_SECONDS];
        recording = true;
        reader =
                new Thread("voice-record") {
                    @Override
                    public void run() {
                        while (recording && length < pcm.length) {
                            int read = recorder.read(pcm, length, Math.min(3200, pcm.length - length));
                            if (read <= 0) break;
                            length += read;
                        }
                        recording = false;
                    }
                };
        reader.start();
        return true;
    }

    private void show() {
        clock = new TextView(activity);
        clock.setTextSize(20);
        clock.setGravity(Gravity.CENTER);
        int pad = Math.round(24 * activity.getResources().getDisplayMetrics().density);
        clock.setPadding(pad, pad, pad, pad);
        dialog =
                new AlertDialog.Builder(activity)
                        .setTitle(message == null ? "🎤 Parler à la maison" : "🎤 Répondre à la voix")
                        .setView(clock)
                        .setNegativeButton("Annuler", null)
                        .setPositiveButton(
                                "Envoyer",
                                new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface box, int which) {
                                        send();
                                    }
                                })
                        .create();
        dialog.setCanceledOnTouchOutside(false);
        dialog.setOnDismissListener(
                new DialogInterface.OnDismissListener() {
                    @Override
                    public void onDismiss(DialogInterface box) {
                        stop();
                        current = null;
                    }
                });
        dialog.show();
        tick();
    }

    private void tick() {
        if (current != this) return;
        int seconds = length / (rate * 2);
        clock.setText(
                recording
                        ? String.format(Locale.ROOT, "Parle maintenant…\n\n● 0:%02d / 0:%02d", seconds, MAX_SECONDS)
                        : "Durée maximale atteinte.\nEnvoyer ?");
        MAIN.postDelayed(
                new Runnable() {
                    @Override
                    public void run() {
                        tick();
                    }
                },
                250);
    }

    private void stop() {
        if (recorder == null) return;
        recording = false;
        try {
            recorder.stop();
        } catch (IllegalStateException err) {
            Log.i(Api.TAG, "micro : " + err);
        }
        try {
            reader.join(1000);
        } catch (InterruptedException err) {
            Thread.currentThread().interrupt();
        }
        recorder.release();
        recorder = null;
    }

    private void send() {
        stop();
        if (length < MIN_BYTES) {
            Calls.toast("Message trop court, rien n'a été envoyé");
            return;
        }
        Calls.toast("Envoi…");
        House.voice(
                activity.getApplicationContext(),
                Wav.file(pcm, length, rate),
                message,
                new House.Done() {
                    @Override
                    public void done(String problem) {
                        Calls.toast(problem == null ? "Diffusé à la maison" : problem);
                    }
                });
    }
}

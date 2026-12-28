package ch.appelmaison.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.res.Configuration;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import java.util.Locale;
import org.json.JSONObject;

/** L'appel en plein écran, par-dessus l'écran verrouillé. */
public final class CallActivity extends Activity implements Calls.Listener, Screen.Actions {
    private static final int UNLOCK = 1;

    private FrameLayout frame;
    private Screen screen;
    private String drawn = "";
    private String callId;
    private JSONObject pending;
    private String pendingCall;
    private WindowInsets insets;
    private TextToSpeech speech;
    private boolean speechReady;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow()
                .addFlags(
                        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        frame = new FrameLayout(this);
        frame.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        frame.setOnApplyWindowInsetsListener(
                new View.OnApplyWindowInsetsListener() {
                    @Override
                    public WindowInsets onApplyWindowInsets(View view, WindowInsets value) {
                        insets = value;
                        applyInsets();
                        return value;
                    }
                });
        setContentView(frame);
        Calls.addListener(this);
        if (saved == null) handle(getIntent());
        draw();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
        draw();
    }

    private void handle(Intent intent) {
        Calls.Call call = Calls.find(intent.getStringExtra("call"));
        if (call != null && intent.getBooleanExtra("answer", false) && !call.mine) Calls.answer(call);
    }

    @Override
    protected void onDestroy() {
        Calls.removeListener(this);
        if (screen != null) screen.release();
        if (speech != null) speech.shutdown();
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        draw();
    }

    @Override
    public void onCallsChanged() {
        draw();
    }

    /** Redessine si l'écran a changé, sinon met seulement les données à jour. */
    private void draw() {
        Calls.Call call = Calls.front();
        if (call == null) {
            finishAndRemoveTask();
            return;
        }
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        JSONObject definition = call.definition;
        String key =
                call.id + call.screen() + landscape + call.overrides
                        + (definition == null ? "" : definition.toString().hashCode());
        if (!key.equals(drawn)) {
            drawn = key;
            if (screen != null) screen.release();
            frame.removeAllViews();
            screen = new Screen(this, call, landscape, this);
            frame.addView(screen.root);
            applyInsets();
            callId = call.id;
            call.mark("screen");
        } else {
            screen.refresh();
        }
        speak();
    }

    private void applyInsets() {
        if (screen == null || insets == null) return;
        screen.insets(
                insets.getSystemWindowInsetLeft(),
                insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),
                insets.getSystemWindowInsetBottom());
    }

    /** Volume bas ou haut : coupe la sonnerie sans refuser l'appel. */
    @Override
    public boolean onKeyDown(int code, KeyEvent event) {
        Calls.Call call = Calls.front();
        boolean volume = code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP;
        if (volume && call != null && !call.mine) {
            Calls.ringer().silence();
            return true;
        }
        return super.onKeyDown(code, event);
    }

    // Boutons -------------------------------------------------------------

    private Calls.Call current() {
        return callId == null ? null : Calls.find(callId);
    }

    @Override
    public void onAnswer() {
        if (current() != null) Calls.answer(current());
    }

    @Override
    public void onDecline() {
        if (current() != null) Calls.decline(current());
    }

    @Override
    public void onHangup() {
        if (current() != null) Calls.hangup(current());
    }

    @Override
    public void onAction(final JSONObject action) {
        pendingCall = callId;
        if (!action.optBoolean("require_confirm")) {
            unlock(action);
            return;
        }
        new AlertDialog.Builder(this)
                .setMessage(J.str(action, "label", "Continuer") + " ?")
                .setNegativeButton("Annuler", null)
                .setPositiveButton(
                        "Oui",
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                unlock(action);
                            }
                        })
                .show();
    }

    /** Empreinte, visage ou code du téléphone, demandés par Android lui-même. */
    @SuppressWarnings("deprecation")
    private void unlock(JSONObject action) {
        if (!action.optBoolean("require_biometric")) {
            askCode(action);
            return;
        }
        Intent intent =
                ((KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE))
                        .createConfirmDeviceCredentialIntent("Appel Maison", J.str(action, "label", "Confirmer"));
        if (intent == null) {
            Calls.toast("Ce bouton exige un verrouillage d'écran (code ou empreinte) sur ce téléphone");
            return;
        }
        pending = action;
        startActivityForResult(intent, UNLOCK);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        JSONObject action = pending;
        pending = null;
        if (request == UNLOCK && result == RESULT_OK && action != null) askCode(action);
    }

    private void askCode(final JSONObject action) {
        if (!action.optBoolean("requires_code")) {
            run(action, null);
            return;
        }
        final EditText field = new EditText(this);
        field.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        field.setHint("Code");
        AlertDialog dialog =
                new AlertDialog.Builder(this)
                        .setTitle(J.str(action, "label", "Code"))
                        .setView(field)
                        .setNegativeButton("Annuler", null)
                        .setPositiveButton(
                                "Valider",
                                new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface box, int which) {
                                        run(action, field.getText().toString());
                                    }
                                })
                        .create();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        }
        dialog.show();
    }

    private void run(JSONObject action, String code) {
        // L'appel affiché a pu changer pendant la confirmation.
        Calls.Call call = pendingCall == null ? null : Calls.find(pendingCall);
        if (call == null) {
            Calls.toast("L'appel est terminé");
            return;
        }
        String kind = action.optString("kind");
        String target = J.str(action, "target", "");
        if (kind.equals("tel")) {
            open(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", target, null)));
        } else if (kind.equals("url")) {
            if (target.startsWith("https://") || target.startsWith("http://")) {
                open(new Intent(Intent.ACTION_VIEW, Uri.parse(target)));
            }
        } else {
            Calls.runAction(call, action, code);
        }
    }

    private void open(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException err) {
            Calls.toast("Aucune application pour cela");
        }
    }

    // Message parlé ----------------------------------------------------------

    private void speak() {
        if (screen == null || screen.speeches.isEmpty()) return;
        // Un appel réglé sur « vibreur seul » ne parle pas avant qu'on réponde.
        Calls.Call call = current();
        if (call != null && !call.mine && new Prefs(this).vibrateOnly(call.priority)) return;
        if (speech == null) {
            speech =
                    new TextToSpeech(
                            this,
                            new TextToSpeech.OnInitListener() {
                                @Override
                                public void onInit(int status) {
                                    if (speech == null) return;
                                    if (status != TextToSpeech.SUCCESS) {
                                        Calls.toast("Synthèse vocale indisponible sur ce téléphone");
                                        return;
                                    }
                                    if (speech.setLanguage(Locale.getDefault()) < TextToSpeech.LANG_AVAILABLE) {
                                        speech.setLanguage(Locale.FRENCH);
                                    }
                                    speech.setOnUtteranceProgressListener(new Duck());
                                    speechReady = true;
                                    speak();
                                }
                            });
            return;
        }
        if (!speechReady) return;
        // Même volume que la sonnerie de l'appel, celui des médias une fois répondu.
        boolean ringing = call != null && !call.mine;
        speech.setAudioAttributes(
                new AudioAttributes.Builder()
                        .setUsage(
                                !ringing
                                        ? AudioAttributes.USAGE_MEDIA
                                        : call.priority.equals("critical")
                                                ? AudioAttributes.USAGE_ALARM
                                                : AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
        for (String text : screen.speeches) speech.speak(text, TextToSpeech.QUEUE_ADD, null, "appel");
        screen.speeches.clear();
    }

    private final class Duck extends UtteranceProgressListener {
        private void quiet(final boolean value) {
            runOnUiThread(
                    new Runnable() {
                        @Override
                        public void run() {
                            Calls.ringer().duck(value);
                        }
                    });
        }

        @Override
        public void onStart(String id) {
            quiet(true);
        }

        @Override
        public void onDone(String id) {
            quiet(false);
        }

        @Override
        public void onError(String id) {
            quiet(false);
        }
    }
}

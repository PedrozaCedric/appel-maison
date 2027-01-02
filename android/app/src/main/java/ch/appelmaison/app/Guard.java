package ch.appelmaison.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.text.InputType;
import android.view.WindowManager;
import android.widget.EditText;
import org.json.JSONObject;

/** Ce qu'un bouton demande avant d'agir : confirmation, empreinte, code. */
final class Guard {
    interface Allowed {
        /** Code saisi, ou null si le bouton n'en demande pas. */
        void go(String code);
    }

    private static final int UNLOCK = 90;

    private final Activity activity;
    private JSONObject pending;
    private Allowed next;

    Guard(Activity activity) {
        this.activity = activity;
    }

    void ask(final JSONObject action, final Allowed allowed) {
        if (!action.optBoolean("require_confirm")) {
            unlock(action, allowed);
            return;
        }
        new AlertDialog.Builder(activity)
                .setMessage(J.str(action, "label", "Continuer") + " ?")
                .setNegativeButton("Annuler", null)
                .setPositiveButton(
                        "Oui",
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                unlock(action, allowed);
                            }
                        })
                .show();
    }

    /** Empreinte, visage ou code du téléphone, demandés par Android lui-même. */
    @SuppressWarnings("deprecation")
    private void unlock(JSONObject action, Allowed allowed) {
        if (!action.optBoolean("require_biometric")) {
            askCode(action, allowed);
            return;
        }
        Intent intent =
                ((KeyguardManager) activity.getSystemService(Context.KEYGUARD_SERVICE))
                        .createConfirmDeviceCredentialIntent("Appel Maison", J.str(action, "label", "Confirmer"));
        if (intent == null) {
            Calls.toast("Ce bouton exige un verrouillage d'écran (code ou empreinte) sur ce téléphone");
            return;
        }
        pending = action;
        next = allowed;
        activity.startActivityForResult(intent, UNLOCK);
    }

    /** À appeler depuis onActivityResult. */
    void result(int request, int result) {
        if (request != UNLOCK) return;
        JSONObject action = pending;
        pending = null;
        if (result == Activity.RESULT_OK && action != null) askCode(action, next);
    }

    private void askCode(JSONObject action, final Allowed allowed) {
        if (!action.optBoolean("requires_code")) {
            allowed.go(null);
            return;
        }
        final EditText field = new EditText(activity);
        field.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        field.setHint("Code");
        AlertDialog dialog =
                new AlertDialog.Builder(activity)
                        .setTitle(J.str(action, "label", "Code"))
                        .setView(field)
                        .setNegativeButton("Annuler", null)
                        .setPositiveButton(
                                "Valider",
                                new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface box, int which) {
                                        allowed.go(field.getText().toString());
                                    }
                                })
                        .create();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        }
        dialog.show();
    }
}

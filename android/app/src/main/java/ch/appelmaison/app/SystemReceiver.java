package ch.appelmaison.app;

import android.app.RemoteInput;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

/** Démarrage du téléphone, mise à jour, surveillance, bouton Refuser. */
public final class SystemReceiver extends BroadcastReceiver {
    static final String WATCHDOG = "ch.appelmaison.WATCHDOG";
    static final String REPLY = "ch.appelmaison.REPLY";
    /** Texte saisi ou phrase choisie. */
    static final String TEXT = "text";
    /** Android n'attend pas plus longtemps un bouton de notification. */
    private static final int REPLY_MS = 9000;
    static final String DECLINE = "ch.appelmaison.DECLINE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (DECLINE.equals(intent.getAction())) {
            Calls.Call call = Calls.find(intent.getStringExtra("call"));
            if (call != null) Calls.decline(call);
            return;
        }
        if (REPLY.equals(intent.getAction())) {
            reply(context, intent);
            return;
        }
        if (!new Prefs(context).paired()) return;
        Api.scheduleWatchdog(context);
        Link link = Link.get(context);
        if (new Prefs(context).economy()) {
            Power.dailyCheck(context.getApplicationContext());
            return;
        }
        link.stayAwake(2000);
        Api.startLink(context);
        link.check();
    }

    private void reply(Context context, Intent intent) {
        final String id = intent.getStringExtra("message");
        Bundle typed = RemoteInput.getResultsFromIntent(intent);
        CharSequence text = typed == null ? intent.getStringExtra(TEXT) : typed.getCharSequence(TEXT);
        if (id == null) return;
        if (text == null || text.toString().trim().isEmpty()) {
            Messages.replied(id, "Réponse vide, rien n'a été envoyé");
            return;
        }
        final PendingResult waiting = goAsync();
        final boolean[] finished = {false};
        final Runnable finish =
                new Runnable() {
                    @Override
                    public void run() {
                        if (finished[0]) return;
                        finished[0] = true;
                        waiting.finish();
                    }
                };
        new Handler(Looper.getMainLooper()).postDelayed(finish, REPLY_MS);
        Link.get(context).stayAwake(20000);
        House.say(
                context,
                text.toString().trim(),
                id,
                new House.Done() {
                    @Override
                    public void done(String problem) {
                        Messages.replied(id, problem);
                        finish.run();
                    }
                });
        Power.update(context);
    }
}

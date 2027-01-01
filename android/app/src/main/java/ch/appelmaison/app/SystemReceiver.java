package ch.appelmaison.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Démarrage du téléphone, mise à jour, surveillance, bouton Refuser. */
public final class SystemReceiver extends BroadcastReceiver {
    static final String WATCHDOG = "ch.appelmaison.WATCHDOG";
    static final String DECLINE = "ch.appelmaison.DECLINE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (DECLINE.equals(intent.getAction())) {
            Calls.Call call = Calls.find(intent.getStringExtra("call"));
            if (call != null) Calls.decline(call);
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
}

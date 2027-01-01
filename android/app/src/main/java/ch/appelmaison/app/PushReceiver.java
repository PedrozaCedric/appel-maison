package ch.appelmaison.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Canal de secours : message chiffré transmis par l'app officielle. */
public final class PushReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Prefs prefs = new Prefs(context);
        String device = intent.getStringExtra("device");
        String kind = intent.getStringExtra("kind");
        String payload = intent.getStringExtra("payload");
        if (!prefs.paired() || device == null || !device.equals(prefs.deviceId())) return;
        if (kind == null || payload == null) return;
        if (!Calls.push(context, kind, payload)) return;
        if (kind.equals("incoming_call") || !prefs.economy()) {
            // Le message prouve que la connexion directe manque peut-être.
            Api.startLink(context);
            Link.get(context).ensure();
        }
        Power.update(context);
    }
}

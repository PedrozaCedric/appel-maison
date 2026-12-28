package ch.appelmaison.app;

import android.app.Application;

public final class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        // Importance : 4 haute, 3 normale, 1 minimale.
        Api.channel(this, Api.CHANNEL_CALL, "Appels", 4, true);
        Api.channel(this, Api.CHANNEL_MISSED, "Appels manqués", 3, false);
        Api.channel(this, Api.CHANNEL_LINK, "Connexion à la maison", 1, true);
        Calls.init(this);
    }
}

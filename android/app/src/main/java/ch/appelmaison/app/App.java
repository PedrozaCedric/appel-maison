package ch.appelmaison.app;

import android.app.Application;

public final class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        // Importance : 4 haute, 3 normale, 2 sans son, 1 minimale.
        Api.channel(this, Api.CHANNEL_CALL, "Appels", 4, true);
        Api.channel(this, Api.CHANNEL_MISSED, "Appels manqués", 3, false);
        Api.channel(this, Api.CHANNEL_LINK, "Connexion à la maison", 1, true);
        Api.channel(this, Api.CHANNEL_MESSAGE_HIGH, "Messages importants", 4, false);
        Api.channel(this, Api.CHANNEL_MESSAGE, "Messages", 3, false);
        Api.channel(this, Api.CHANNEL_MESSAGE_LOW, "Messages discrets", 2, false);
        Calls.init(this);
        Messages.init(this);
    }
}

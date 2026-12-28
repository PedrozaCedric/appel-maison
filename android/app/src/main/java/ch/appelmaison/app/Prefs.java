package ch.appelmaison.app;

import android.content.Context;
import android.content.SharedPreferences;

/** Association et réglages, dans l'espace privé de l'app (jamais sauvegardés). */
final class Prefs {
    static final String VERSION = "1.1.1";

    private final SharedPreferences prefs;

    Prefs(Context context) {
        prefs = context.getSharedPreferences("appel_maison", Context.MODE_PRIVATE);
    }

    String url() {
        return prefs.getString("url", null);
    }

    String token() {
        return prefs.getString("token", null);
    }

    String deviceId() {
        return prefs.getString("device_id", null);
    }

    String key() {
        return prefs.getString("key", null);
    }

    boolean paired() {
        return token() != null;
    }

    void pair(String url, String token) {
        // Même maison : on garde l'identité, l'ancien jeton est remplacé.
        boolean same = url.equals(prefs.getString("last_url", null)) && deviceId() != null;
        prefs.edit()
                .putString("url", url)
                .putString("last_url", url)
                .putString("token", token)
                .putString("device_id", same ? deviceId() : Crypto.newId())
                .putString("key", Crypto.newKey())
                .remove("config")
                .apply();
    }

    void newDeviceId() {
        prefs.edit().putString("device_id", Crypto.newId()).apply();
    }

    void unpair() {
        prefs.edit().remove("url").remove("token").remove("key").remove("config").apply();
    }

    /** Dernière configuration reçue : l'écran s'affiche sans attendre le réseau. */
    String config() {
        return prefs.getString("config", null);
    }

    void config(String json) {
        prefs.edit().putString("config", json).apply();
    }

    String ringtone() {
        return prefs.getString("ringtone", null);
    }

    void ringtone(String uri) {
        prefs.edit().putString("ringtone", uri).apply();
    }

    boolean askedNotifications() {
        return prefs.getBoolean("asked_notifications", false);
    }

    void setAskedNotifications() {
        prefs.edit().putBoolean("asked_notifications", true).apply();
    }
}

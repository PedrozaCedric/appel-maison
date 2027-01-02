package ch.appelmaison.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashSet;
import java.util.Set;

/** Association et réglages, dans l'espace privé de l'app (jamais sauvegardés). */
final class Prefs {
    static final String VERSION = "1.6.0";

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
                .remove("economy")
                .apply();
    }

    void newDeviceId() {
        prefs.edit().putString("device_id", Crypto.newId()).apply();
    }

    void unpair() {
        prefs.edit().remove("url").remove("token").remove("key").remove("config").remove("economy").apply();
    }

    /** Dernière configuration reçue : l'écran s'affiche sans attendre le réseau. */
    String config() {
        return prefs.getString("config", null);
    }

    void config(String json) {
        prefs.edit().putString("config", json).apply();
    }

    /** Son choisi pour une priorité ; null : celui par défaut. */
    String ringtone(String priority) {
        // Avant la 1.2.0, une seule sonnerie servait à tous les appels.
        String old = priority.equals("high") ? prefs.getString("ringtone", null) : null;
        return prefs.getString("ringtone_" + priority, old);
    }

    void ringtone(String priority, String uri) {
        prefs.edit().putString("ringtone_" + priority, uri).putBoolean("vibrate_only_" + priority, false).apply();
    }

    /** Vibreur sans son. Jamais pour un appel critique ; d'origine pour un appel normal. */
    boolean vibrateOnly(String priority) {
        return !priority.equals("critical")
                && prefs.getBoolean("vibrate_only_" + priority, priority.equals("normal"));
    }

    void vibrateOnly(String priority, boolean value) {
        prefs.edit().putBoolean("vibrate_only_" + priority, value).apply();
    }

    /** Connexion directe coupée au repos (voir Power). */
    boolean economy() {
        return prefs.getBoolean("economy", false);
    }

    void economy(boolean on) {
        prefs.edit().putBoolean("economy", on).apply();
    }

    /** Heure du dernier message lu (ms, horloge de Home Assistant). */
    long messagesRead() {
        return prefs.getLong("messages_read", 0);
    }

    void messagesRead(long at) {
        if (at > messagesRead()) prefs.edit().putLong("messages_read", at).apply();
    }

    /** Les messages jusqu'à cette heure ont été effacés ici. */
    long messagesCleared() {
        return prefs.getLong("messages_cleared", 0);
    }

    void messagesCleared(long at) {
        prefs.edit().putLong("messages_cleared", at).apply();
    }

    void forgetMessages() {
        prefs.edit().remove("messages_read").remove("messages_cleared").remove("messages_deleted").apply();
    }

    /** Messages supprimés un par un sur ce téléphone. */
    Set<String> messagesDeleted() {
        return new HashSet<>(prefs.getStringSet("messages_deleted", new HashSet<String>()));
    }

    void messagesDeleted(Set<String> ids) {
        prefs.edit().putStringSet("messages_deleted", ids).apply();
    }

    // Heures calmes (voir Quiet), en minutes depuis minuit.

    boolean quiet() {
        return prefs.getBoolean("quiet", false);
    }

    void quiet(boolean on) {
        prefs.edit().putBoolean("quiet", on).apply();
    }

    int quietStart() {
        return prefs.getInt("quiet_start", 22 * 60);
    }

    int quietEnd() {
        return prefs.getInt("quiet_end", 7 * 60);
    }

    void quietBetween(int start, int end) {
        prefs.edit().putInt("quiet_start", start).putInt("quiet_end", end).apply();
    }

    /** Les appels non critiques aussi. */
    boolean quietCalls() {
        return prefs.getBoolean("quiet_calls", false);
    }

    void quietCalls(boolean on) {
        prefs.edit().putBoolean("quiet_calls", on).apply();
    }

    boolean askedNotifications() {
        return prefs.getBoolean("asked_notifications", false);
    }

    void setAskedNotifications() {
        prefs.edit().putBoolean("asked_notifications", true).apply();
    }
}

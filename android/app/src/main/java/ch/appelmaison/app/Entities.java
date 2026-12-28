package ch.appelmaison.app;

import android.content.Context;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** États en direct (subscribe_entities, format compact de Home Assistant). */
final class Entities {
    interface Listener {
        /** Chaque état : {"state": ..., "attributes": {...}} */
        void onStates(Map<String, JSONObject> states);
    }

    private Entities() {}

    static Link.Subscription watch(Context context, Collection<String> ids, final Listener listener) {
        final Map<String, JSONObject> states = new HashMap<>();
        return Link.get(context)
                .subscribe(
                        J.of("type", "subscribe_entities", "entity_ids", new JSONArray(ids)),
                        false,
                        null,
                        new HaSession.Events() {
                            @Override
                            public void event(JSONObject event) {
                                try {
                                    merge(states, event);
                                } catch (JSONException err) {
                                    return;
                                }
                                listener.onStates(states);
                            }
                        });
    }

    static void merge(Map<String, JSONObject> states, JSONObject event) throws JSONException {
        JSONObject added = event.optJSONObject("a");
        if (added != null) {
            for (Iterator<String> it = added.keys(); it.hasNext(); ) {
                String id = it.next();
                JSONObject value = added.getJSONObject(id);
                JSONObject attributes = value.optJSONObject("a");
                states.put(
                        id,
                        new JSONObject()
                                .put("state", value.optString("s"))
                                .put("attributes", attributes == null ? new JSONObject() : attributes));
            }
        }
        JSONObject changes = event.optJSONObject("c");
        if (changes != null) {
            for (Iterator<String> it = changes.keys(); it.hasNext(); ) {
                String id = it.next();
                JSONObject state = states.get(id);
                if (state == null) continue;
                JSONObject change = changes.getJSONObject(id);
                JSONObject attributes = state.getJSONObject("attributes");
                JSONObject plus = change.optJSONObject("+");
                if (plus != null) {
                    if (plus.has("s")) state.put("state", plus.optString("s"));
                    JSONObject set = plus.optJSONObject("a");
                    if (set != null) {
                        for (Iterator<String> keys = set.keys(); keys.hasNext(); ) {
                            String key = keys.next();
                            attributes.put(key, set.get(key));
                        }
                    }
                }
                JSONObject minus = change.optJSONObject("-");
                JSONArray gone = minus == null ? null : minus.optJSONArray("a");
                for (int i = 0; gone != null && i < gone.length(); i++) attributes.remove(gone.getString(i));
            }
        }
        JSONArray removed = event.optJSONArray("r");
        for (int i = 0; removed != null && i < removed.length(); i++) states.remove(removed.getString(i));
    }

    static String name(String id, JSONObject state) {
        return J.str(J.obj(state, "attributes"), "friendly_name", id);
    }

    /** État lisible : unité ajoutée, valeurs courantes en français. */
    static String text(String id, JSONObject state) {
        if (state == null) return "—";
        String value = state.optString("state");
        JSONObject attributes = J.obj(state, "attributes");
        String unit = J.str(attributes, "unit_of_measurement");
        if (unit != null) return value + " " + unit;
        String kind = J.str(attributes, "device_class", "");
        if (id.startsWith("binary_sensor.") && (value.equals("on") || value.equals("off"))) {
            boolean on = value.equals("on");
            if (kind.matches("door|window|garage_door|opening")) return on ? "Ouvert" : "Fermé";
            if (kind.matches("motion|occupancy|presence|smoke|gas|carbon_monoxide|moisture|sound|vibration|problem|tamper|safety")) {
                return on ? "Détecté" : "Rien à signaler";
            }
            if (kind.equals("lock")) return on ? "Déverrouillé" : "Verrouillé";
        }
        switch (value.toLowerCase(Locale.ROOT)) {
            case "on":
                return "Allumé";
            case "off":
                return "Éteint";
            case "open":
                return "Ouvert";
            case "closed":
                return "Fermé";
            case "opening":
                return "S'ouvre";
            case "closing":
                return "Se ferme";
            case "locked":
                return "Verrouillé";
            case "unlocked":
                return "Déverrouillé";
            case "home":
                return "À la maison";
            case "not_home":
                return "Absent";
            case "unavailable":
                return "Indisponible";
            case "unknown":
                return "Inconnu";
            case "disarmed":
                return "Désarmée";
            case "armed_home":
            case "armed_away":
            case "armed_night":
                return "Armée";
            case "triggered":
                return "Déclenchée";
            default:
                return value;
        }
    }

    static String icon(String id, JSONObject state) {
        String icon = J.str(J.obj(state, "attributes"), "icon");
        if (icon != null && icon.startsWith("mdi:")) return icon;
        String kind = J.str(J.obj(state, "attributes"), "device_class", "");
        switch (kind) {
            case "door":
                return "mdi:door";
            case "window":
                return "mdi:window-closed-variant";
            case "garage_door":
                return "mdi:garage";
            case "motion":
                return "mdi:motion-sensor";
            case "smoke":
                return "mdi:smoke-detector-variant";
            case "moisture":
                return "mdi:water";
            case "temperature":
                return "mdi:thermometer";
            case "battery":
                return "mdi:battery";
            default:
                break;
        }
        switch (id.substring(0, Math.max(0, id.indexOf('.')))) {
            case "light":
                return "mdi:lightbulb";
            case "switch":
                return "mdi:toggle-switch-variant";
            case "cover":
                return "mdi:window-shutter";
            case "lock":
                return "mdi:lock";
            case "camera":
                return "mdi:video";
            case "person":
                return "mdi:account";
            case "climate":
                return "mdi:thermostat";
            case "alarm_control_panel":
                return "mdi:shield-home";
            default:
                return "mdi:eye";
        }
    }
}

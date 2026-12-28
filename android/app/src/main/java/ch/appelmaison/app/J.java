package ch.appelmaison.app;

import org.json.JSONException;
import org.json.JSONObject;

/** Lecture tolérante du JSON (null reste null) et écriture sans exception. */
final class J {
    private J() {}

    static String str(JSONObject object, String key) {
        return object == null || object.isNull(key) ? null : object.optString(key, null);
    }

    static String str(JSONObject object, String key, String fallback) {
        String value = str(object, key);
        return value == null || value.isEmpty() ? fallback : value;
    }

    static JSONObject obj(JSONObject object, String key) {
        return object == null ? null : object.optJSONObject(key);
    }

    static JSONObject parse(String text) {
        try {
            return text == null ? null : new JSONObject(text);
        } catch (JSONException err) {
            return null;
        }
    }

    /** of("a", 1, "b", 2) */
    static JSONObject of(Object... pairs) {
        JSONObject out = new JSONObject();
        try {
            for (int i = 0; i < pairs.length; i += 2) out.put((String) pairs[i], pairs[i + 1]);
        } catch (JSONException err) {
            throw new IllegalArgumentException(err);
        }
        return out;
    }
}

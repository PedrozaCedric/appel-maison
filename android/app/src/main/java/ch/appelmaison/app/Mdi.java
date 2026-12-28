package ch.appelmaison.app;

import android.content.Context;
import android.graphics.Typeface;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Icônes « mdi:... » de Home Assistant, dessinées avec leur police. */
final class Mdi {
    private static Map<String, String> glyphs;
    private static Typeface font;

    private Mdi() {}

    static Typeface font(Context context) {
        if (font == null) font = Typeface.createFromAsset(context.getAssets(), "mdi.ttf");
        return font;
    }

    /** Caractère de l'icône, ou null si elle est inconnue. */
    static String glyph(Context context, String icon) {
        if (icon == null || !icon.startsWith("mdi:")) return null;
        if (glyphs == null) {
            glyphs = new HashMap<>(16384);
            try {
                for (String line : Pairing.readAll(context.getAssets().open("mdi.txt")).split("\n")) {
                    int space = line.indexOf(' ');
                    if (space < 0) continue;
                    int code = Integer.parseInt(line.substring(space + 1).trim(), 16);
                    glyphs.put(line.substring(0, space), new String(Character.toChars(code)));
                }
            } catch (IOException err) {
                return null;
            }
        }
        return glyphs.get(icon.substring(4));
    }
}

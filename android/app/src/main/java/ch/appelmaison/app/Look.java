package ch.appelmaison.app;

import android.content.Context;
import android.content.res.Configuration;

/** Couleurs des écrans de l'app, claires ou sombres selon le téléphone. */
final class Look {
    final int title;
    final int heading;
    final int text;
    final int muted;
    final int card;
    final int fresh;
    final int good;
    final int bad;
    final int waiting;

    Look(Context context) {
        boolean night =
                (context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                        == Configuration.UI_MODE_NIGHT_YES;
        title = night ? 0xFF90CAF9 : 0xFF0D47A1;
        heading = night ? 0xFF64B5F6 : 0xFF1565C0;
        text = night ? 0xFFE8EAED : 0xFF202124;
        muted = night ? 0xFFA9AFB6 : 0xFF5F6368;
        card = night ? 0xFF1F2124 : 0xFFF3F4F6;
        fresh = night ? 0xFF14324C : 0xFFE3F2FD;
        good = night ? 0xFF81C784 : 0xFF2E7D32;
        bad = night ? 0xFFEF5350 : 0xFFD32F2F;
        waiting = night ? 0xFFFFD54F : 0xFFF9A825;
    }
}

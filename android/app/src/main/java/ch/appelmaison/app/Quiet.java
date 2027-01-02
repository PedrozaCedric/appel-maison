package ch.appelmaison.app;

import android.content.Context;
import java.util.Calendar;

/** Heures calmes : messages sans son. Un appel critique sonne toujours. */
final class Quiet {
    private Quiet() {}

    static boolean now(Context context) {
        Prefs prefs = new Prefs(context);
        if (!prefs.quiet()) return false;
        Calendar time = Calendar.getInstance();
        int minute = time.get(Calendar.HOUR_OF_DAY) * 60 + time.get(Calendar.MINUTE);
        return within(minute, prefs.quietStart(), prefs.quietEnd());
    }

    /** Minutes depuis minuit ; la période peut passer minuit. */
    static boolean within(int minute, int start, int end) {
        return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
    }

    /** Un appel de cette priorité doit-il s'afficher sans sonner ? */
    static boolean call(Context context, String priority) {
        return !priority.equals("critical") && new Prefs(context).quietCalls() && now(context);
    }

    static String label(int minute) {
        return String.format(java.util.Locale.ROOT, "%02d:%02d", minute / 60, minute % 60);
    }
}

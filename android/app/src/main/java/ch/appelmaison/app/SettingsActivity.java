package ch.appelmaison.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.TimePickerDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.TimePicker;
import java.io.IOException;
import java.util.Arrays;
import org.json.JSONArray;
import org.json.JSONObject;

/** Association, état de la connexion, autorisations, sonnerie. */
public final class SettingsActivity extends Activity implements Link.StateListener, Calls.Listener {
    private static final int SCAN = 1;
    /** Suivi du rang dans PRIORITIES. */
    private static final int RINGTONE = 10;
    private static final String[] PRIORITIES = {"critical", "high", "normal"};

    private LinearLayout page;
    private Look look;
    private boolean pairing;
    /** Essai du réveil en cours. */
    private boolean testing;
    /** Sonnerie à l'essai. */
    private Ringer sample;
    private final Runnable endPreview =
            new Runnable() {
                @Override
                public void run() {
                    page.removeCallbacks(this);
                    if (sample != null) sample.stop();
                    sample = null;
                }
            };

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        look = new Look(this);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(24), dp(20), dp(24));
        scroll.addView(page);
        setContentView(scroll);
        if (saved == null) opened(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        opened(intent);
    }

    private void opened(Intent intent) {
        if (Intent.ACTION_VIEW.equals(intent.getAction())) ask(intent.getDataString());
    }

    @Override
    protected void onStart() {
        super.onStart();
        Link.get(this).addListener(this);
        Calls.addListener(this);
        Power.screen(this, true);
        if (new Prefs(this).paired()) Api.startLink(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        draw();
    }

    @Override
    protected void onStop() {
        endPreview.run();
        Link.get(this).removeListener(this);
        Calls.removeListener(this);
        Power.screen(this, false);
        super.onStop();
    }

    @Override
    public void onLinkState() {
        draw();
    }

    @Override
    public void onCallsChanged() {
        if (Calls.front() != null) endPreview.run();
        draw();
    }

    // Écran ----------------------------------------------------------------

    private void draw() {
        page.removeAllViews();
        title(new Prefs(this).paired() ? "Réglages" : "Appel Maison");
        final Prefs prefs = new Prefs(this);
        if (!prefs.paired()) {
            text(
                    "Dans Home Assistant, ouvre le panneau « Appel Maison », onglet Téléphones, puis « Associer un"
                            + " téléphone ».");
            button(
                    pairing ? "Association en cours…" : "Scanner le QR code",
                    new Runnable() {
                        @Override
                        public void run() {
                            if (!pairing) startActivityForResult(new Intent(SettingsActivity.this, ScanActivity.class), SCAN);
                        }
                    });
            button(
                    "Coller le lien",
                    new Runnable() {
                        @Override
                        public void run() {
                            paste();
                        }
                    });
            return;
        }

        final Calls.Call call = Calls.front();
        if (call != null) {
            button(
                    "Revenir à l'appel : " + call.name,
                    new Runnable() {
                        @Override
                        public void run() {
                            startActivity(new Intent(SettingsActivity.this, CallActivity.class).putExtra("call", call.id));
                        }
                    });
        }

        Link link = Link.get(this);
        JSONObject config = J.parse(prefs.config());
        heading("Connexion");
        text(LinkService.describe(this) + (link.detail().isEmpty() ? "" : "\n" + link.detail()));
        text(J.str(config, "home_name", "Maison") + " · " + prefs.url());
        if (link.state() == Link.OFFLINE) {
            button(
                    "Réessayer",
                    new Runnable() {
                        @Override
                        public void run() {
                            Link.get(SettingsActivity.this).ensure();
                        }
                    });
        }

        permissions();
        battery(prefs);

        heading("Appels reçus par ce téléphone");
        JSONArray definitions = config == null ? null : config.optJSONArray("definitions");
        if (definitions == null || definitions.length() == 0) {
            text("Aucun pour l'instant : les créer dans le panneau Appel Maison.");
        } else {
            StringBuilder names = new StringBuilder();
            for (int i = 0; i < definitions.length(); i++) {
                names.append(i == 0 ? "• " : "\n• ").append(J.str(definitions.optJSONObject(i), "name", "?"));
            }
            text(names.toString());
        }

        heading("Sonneries");
        ringtone(prefs, "critical", "Critique", "Volume du réveil, même en silencieux.");
        ringtone(prefs, "high", "Urgente", "Suit le mode du téléphone.");
        ringtone(prefs, "normal", "Normale", "Suit le mode du téléphone.");

        quiet(prefs);

        heading("Ce téléphone");
        text("Version " + Prefs.VERSION);
        button(
                "Dissocier",
                new Runnable() {
                    @Override
                    public void run() {
                        confirmUnpair();
                    }
                });
    }

    private void quiet(final Prefs prefs) {
        heading("Heures calmes");
        final boolean on = prefs.quiet();
        text(
                on
                        ? "De " + Quiet.label(prefs.quietStart()) + " à " + Quiet.label(prefs.quietEnd())
                                + ", les messages arrivent sans son."
                                + (prefs.quietCalls() ? " Les appels normaux et urgents s'affichent sans sonner." : "")
                                + " Un appel critique sonne toujours."
                        : "La nuit, les messages peuvent arriver sans son. Un appel critique sonne toujours.");
        button(
                on ? "Désactiver les heures calmes" : "Activer les heures calmes",
                new Runnable() {
                    @Override
                    public void run() {
                        prefs.quiet(!on);
                        draw();
                    }
                });
        if (!on) return;
        button(
                "Changer les heures",
                new Runnable() {
                    @Override
                    public void run() {
                        quietStart(prefs);
                    }
                });
        final boolean calls = prefs.quietCalls();
        button(
                calls ? "Laisser sonner les appels non critiques" : "Ne pas faire sonner les appels non critiques",
                new Runnable() {
                    @Override
                    public void run() {
                        prefs.quietCalls(!calls);
                        draw();
                    }
                });
    }

    private void quietStart(final Prefs prefs) {
        time(
                "Début des heures calmes",
                prefs.quietStart(),
                new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int hour, int minute) {
                        quietEnd(prefs, hour * 60 + minute);
                    }
                });
    }

    private void quietEnd(final Prefs prefs, final int start) {
        time(
                "Fin des heures calmes",
                prefs.quietEnd(),
                new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int hour, int minute) {
                        prefs.quietBetween(start, hour * 60 + minute);
                        draw();
                    }
                });
    }

    private void time(String title, int value, TimePickerDialog.OnTimeSetListener chosen) {
        TimePickerDialog dialog = new TimePickerDialog(this, chosen, value / 60, value % 60, true);
        dialog.setTitle(title);
        dialog.show();
    }

    private void battery(final Prefs prefs) {
        heading("Batterie");
        final boolean economy = prefs.economy();
        text(
                economy
                        ? "Économie activée : au repos, aucune connexion. L'app officielle Home Assistant réveille"
                                + " Appel Maison à chaque appel. Ce réveil est vérifié une fois par jour."
                        : "Connexion permanente : la sonnerie la plus rapide, mais la plus gourmande.");
        button(
                testing ? "Essai en cours… (30 s au plus)" : economy ? "Revenir à la connexion permanente" : "Activer l'économie de batterie",
                new Runnable() {
                    @Override
                    public void run() {
                        if (testing) return;
                        if (economy) {
                            Power.economy(getApplicationContext(), false);
                            draw();
                        } else {
                            tryEconomy();
                        }
                    }
                });
    }

    private void tryEconomy() {
        testing = true;
        draw();
        final android.content.Context app = getApplicationContext();
        Power.test(
                this,
                new Power.Result() {
                    @Override
                    public void done(String problem) {
                        testing = false;
                        if (problem == null) Power.economy(app, true);
                        if (isDestroyed()) return;
                        message(
                                problem == null
                                        ? "Le réveil fonctionne : l'économie est activée. Fais quand même un appel de test"
                                                + " après une heure, téléphone verrouillé."
                                        : "L'économie n'est pas activée.\n" + problem);
                        draw();
                    }
                });
    }

    /** Une autorisation sans laquelle un appel peut passer inaperçu. */
    static boolean incomplete(Context context) {
        return !Api.notificationsEnabled(context)
                || !Api.canFullScreen(context)
                || !((PowerManager) context.getSystemService(POWER_SERVICE))
                        .isIgnoringBatteryOptimizations(context.getPackageName());
    }

    private void permissions() {
        boolean header = false;
        if (!Api.notificationsEnabled(this)) {
            header = need(header, "Notifications", "Sans elles, aucun appel ne s'affiche.", notificationSettings());
        }
        if (!Api.canFullScreen(this)) {
            header =
                    need(
                            header,
                            "Plein écran",
                            "Pour afficher l'appel sur l'écran verrouillé.",
                            packageIntent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT"));
        }
        if (!((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName())) {
            header =
                    need(
                            header,
                            "Batterie sans restriction",
                            "Pour sonner aussi quand le téléphone est en veille.",
                            packageIntent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS));
        }
        if (!Settings.canDrawOverlays(this)) {
            header =
                    need(
                            header,
                            "Par-dessus les autres apps (conseillé)",
                            "Pour ouvrir l'appel en grand même quand tu utilises le téléphone.",
                            packageIntent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
        }
        if (!header) {
            heading("Autorisations");
            text("Tout est en ordre.");
        }
    }

    private boolean need(boolean header, String name, String why, final Runnable action) {
        if (!header) heading("À autoriser");
        text(name + "\n" + why);
        button("Autoriser", action);
        return true;
    }

    private Runnable notificationSettings() {
        return new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED
                        && !new Prefs(SettingsActivity.this).askedNotifications()) {
                    new Prefs(SettingsActivity.this).setAskedNotifications();
                    requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 1);
                    return;
                }
                // Refusé auparavant : Android n'affiche plus la question.
                open(
                        new Intent("android.settings.APP_NOTIFICATION_SETTINGS")
                                .putExtra("android.provider.extra.APP_PACKAGE", getPackageName()));
            }
        };
    }

    private Runnable packageIntent(final String action) {
        return new Runnable() {
            @Override
            public void run() {
                open(new Intent(action, Uri.parse("package:" + getPackageName())));
            }
        };
    }

    private void open(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException err) {
            details();
        }
    }

    private void details() {
        startActivity(
                new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
    }

    // Association -----------------------------------------------------------

    private void paste() {
        ClipData clip = ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).getPrimaryClip();
        CharSequence text = clip == null || clip.getItemCount() == 0 ? null : clip.getItemAt(0).coerceToText(this);
        ask(text == null ? null : text.toString());
    }

    /** Montre toujours l'adresse : un lien peut venir de n'importe où. */
    private void ask(String link) {
        final Pairing target = Pairing.parse(link);
        if (target == null) {
            message("Ce n'est pas un code d'association Appel Maison.");
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Associer ce téléphone ?")
                .setMessage("Home Assistant : " + target.url)
                .setNegativeButton("Annuler", null)
                .setPositiveButton(
                        "Associer",
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                pair(target);
                            }
                        })
                .show();
    }

    private void pair(final Pairing target) {
        if (pairing) return;
        pairing = true;
        draw();
        new Thread("pair") {
            @Override
            public void run() {
                String token = null, error = null;
                try {
                    token = target.exchange(Link.phoneName());
                } catch (IOException | RuntimeException err) {
                    error = err.getMessage() == null ? err.toString() : err.getMessage();
                }
                final String newToken = token, problem = error;
                runOnUiThread(
                        new Runnable() {
                            @Override
                            public void run() {
                                paired(target, newToken, problem);
                            }
                        });
            }
        }.start();
    }

    private void paired(Pairing target, String token, String problem) {
        pairing = false;
        if (token != null) {
            Link.get(this).stop();
            new Prefs(this).pair(target.url, token);
            Api.startLink(this);
            Link.get(this).ensure();
            Power.report(this);
            if (!Api.notificationsEnabled(this)) notificationSettings().run();
        }
        if (isDestroyed()) return;
        if (problem != null) message("Association impossible.\n" + problem);
        draw();
    }

    private void confirmUnpair() {
        new AlertDialog.Builder(this)
                .setMessage("Dissocier ce téléphone ? Il ne recevra plus d'appels. Pense à le supprimer aussi dans le panneau.")
                .setNegativeButton("Annuler", null)
                .setPositiveButton(
                        "Dissocier",
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                new Prefs(SettingsActivity.this).unpair();
                                Messages.forget();
                                Link.get(SettingsActivity.this).stop();
                                stopService(new Intent(SettingsActivity.this, LinkService.class));
                                draw();
                            }
                        })
                .show();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null) return;
        if (request == SCAN) {
            ask(data.getStringExtra("text"));
        } else if (request >= RINGTONE && request < RINGTONE + PRIORITIES.length) {
            Uri uri = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
            boolean standard = uri == null || RingtoneManager.isDefault(uri);
            new Prefs(this).ringtone(PRIORITIES[request - RINGTONE], standard ? null : uri.toString());
            draw();
        }
    }

    // Sonnerie -------------------------------------------------------------

    private void ringtone(final Prefs prefs, final String priority, final String label, String rule) {
        text(label + " : " + ringtoneName(prefs, priority) + "\n" + rule);
        button(
                "Régler « " + label + " »",
                new Runnable() {
                    @Override
                    public void run() {
                        ringtoneMenu(prefs, priority, label);
                    }
                });
    }

    private void ringtoneMenu(final Prefs prefs, final String priority, String label) {
        // Une alarme doit toujours s'entendre : pas de vibreur seul.
        final boolean critical = priority.equals("critical");
        String[] choices =
                critical
                        ? new String[] {"Choisir la sonnerie", "Essayer 5 secondes"}
                        : new String[] {"Choisir la sonnerie", "Essayer 5 secondes", "Vibreur seul"};
        new AlertDialog.Builder(this)
                .setTitle("Appel de priorité « " + label + " »")
                .setItems(
                        choices,
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                if (which == 0) {
                                    chooseRingtone(prefs, priority);
                                } else if (which == 1) {
                                    preview(priority);
                                } else {
                                    prefs.vibrateOnly(priority, true);
                                    draw();
                                }
                            }
                        })
                .show();
    }

    /** Sonne comme le ferait un vrai appel de cette priorité. */
    private void preview(String priority) {
        // Un vrai appel est en cours : ne pas s'y mêler.
        if (Calls.front() != null) return;
        endPreview.run();
        sample = new Ringer(this);
        sample.start(priority);
        page.postDelayed(endPreview, 5000);
    }

    private String ringtoneName(Prefs prefs, String priority) {
        if (prefs.vibrateOnly(priority)) return "vibreur seul";
        String standard = priority.equals("critical") ? "son du réveil" : "sonnerie du téléphone";
        if (prefs.ringtone(priority) == null) return standard;
        try {
            Ringtone tone = RingtoneManager.getRingtone(this, Uri.parse(prefs.ringtone(priority)));
            return tone == null ? standard : tone.getTitle(this);
        } catch (RuntimeException err) {
            return standard;
        }
    }

    private void chooseRingtone(Prefs prefs, String priority) {
        int type = Ringer.soundType(priority);
        Uri standard = RingtoneManager.getDefaultUri(type);
        String chosen = prefs.ringtone(priority);
        Intent picker =
                new Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
                        .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, type)
                        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
                        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
                        .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, standard)
                        .putExtra(
                                RingtoneManager.EXTRA_RINGTONE_EXISTING_URI,
                                chosen == null ? standard : Uri.parse(chosen));
        try {
            startActivityForResult(picker, RINGTONE + Arrays.asList(PRIORITIES).indexOf(priority));
        } catch (ActivityNotFoundException err) {
            message("Pas de sélecteur de sonnerie sur ce téléphone.");
        }
    }

    // Aides ----------------------------------------------------------------

    private void message(String text) {
        new AlertDialog.Builder(this).setMessage(text).setPositiveButton("OK", null).show();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView add(String value, int size, int color, int top) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        LinearLayout.LayoutParams params =
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(top);
        page.addView(view, params);
        return view;
    }

    private void title(String value) {
        add(value, 28, look.title, 0).setTypeface(Typeface.DEFAULT_BOLD);
    }

    private void heading(String value) {
        add(value, 18, look.heading, 24).setTypeface(Typeface.DEFAULT_BOLD);
    }

    private void text(String value) {
        add(value, 16, look.text, 8);
    }

    private void button(String label, final Runnable action) {
        Button view = new Button(this);
        view.setText(label);
        view.setAllCaps(false);
        view.setTextSize(16);
        view.setMinHeight(dp(48));
        view.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        action.run();
                    }
                });
        LinearLayout.LayoutParams params =
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(8);
        page.addView(view, params);
    }
}

package ch.appelmaison.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.text.format.DateUtils;
import android.util.LruCache;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.VideoView;
import java.io.File;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Accueil : les messages de la maison, l'état de la connexion et l'accès aux réglages. */
public final class MainActivity extends Activity implements Messages.Listener, Link.StateListener, Calls.Listener {
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;
    /** Même limite que Home Assistant : ensuite, les boutons n'agissent plus. */
    private static final long BUTTONS_MS = 24 * 60 * 60 * 1000L;

    /** Photos déjà chargées, 24 Mo au plus. */
    private static final LruCache<String, Bitmap> PICTURES =
            new LruCache<String, Bitmap>(24 * 1024 * 1024) {
                @Override
                protected int sizeOf(String path, Bitmap picture) {
                    return picture.getByteCount();
                }
            };

    private LinearLayout page;
    private Look look;
    private final Guard guard = new Guard(this);
    private EditText search;
    /** « Message supprimé », avec de quoi le remettre. */
    private Button undo;
    private final Runnable hideUndo =
            new Runnable() {
                @Override
                public void run() {
                    undo.setVisibility(View.GONE);
                }
            };
    /** Catégorie montrée ; null : toutes ; vide : les messages sans catégorie. */
    private String category;
    /** Configuration dessinée, pour suivre les réglages du panneau. */
    private String config = "";
    private ImageView dot;
    private boolean busy;
    /** Limite des messages signalés comme nouveaux sur cet écran. */
    private long readBefore;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        look = new Look(this);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        root.addView(header(), new LinearLayout.LayoutParams(MATCH, WRAP));
        root.addView(searchField(), new LinearLayout.LayoutParams(MATCH, WRAP));
        ScrollView scroll = new ScrollView(this);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(16), dp(4), dp(16), dp(24));
        scroll.addView(page);
        root.addView(scroll, new LinearLayout.LayoutParams(MATCH, 0, 1));
        undo = button("");
        undo.setVisibility(View.GONE);
        root.addView(undo, new LinearLayout.LayoutParams(MATCH, WRAP));
        setContentView(root);
        // Écran recréé (rotation) : ne pas appuyer une seconde fois sur le bouton.
        if (saved != null) return;
        press(getIntent());
        // Première ouverture : commencer par l'association.
        if (!new Prefs(this).paired()) settings();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        press(intent);
    }

    /** Bouton touché dans la notification. */
    private void press(Intent intent) {
        int button = intent.getIntExtra("button", -1);
        JSONObject message = Messages.find(intent.getStringExtra("message"));
        // Rouvert depuis les apps récentes : Android rend l'ancien Intent.
        boolean replayed = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (button >= 0 && message != null && !replayed) press(message, button);
    }

    @Override
    protected void onStart() {
        super.onStart();
        readBefore = new Prefs(this).messagesRead();
        Messages.addListener(this);
        Link.get(this).addListener(this);
        Calls.addListener(this);
        Power.screen(this, true);
        if (new Prefs(this).paired()) Api.startLink(this);
        if (Link.get(this).state() == Link.ONLINE) Messages.sync();
        Messages.visible(true);
    }

    /** Aussi au retour des réglages d'Android, où une autorisation a pu changer. */
    @Override
    protected void onResume() {
        super.onResume();
        drawState();
        draw();
    }

    @Override
    protected void onStop() {
        Voice.cancel(this);
        Messages.visible(false);
        Messages.removeListener(this);
        Link.get(this).removeListener(this);
        Calls.removeListener(this);
        Power.screen(this, false);
        super.onStop();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        guard.result(request, result);
    }

    @Override
    public void onBackPressed() {
        if (search.getVisibility() == View.VISIBLE) toggleSearch();
        else super.onBackPressed();
    }

    @Override
    public void onMessagesChanged() {
        Messages.markRead();
        draw();
    }

    @Override
    public void onLinkState() {
        drawState();
        String latest = String.valueOf(new Prefs(this).config());
        if (!latest.equals(config)) draw();
    }

    @Override
    public void onCallsChanged() {
        draw();
    }

    // En-tête --------------------------------------------------------------

    private View header() {
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), dp(12), dp(4), dp(4));
        TextView title = text("Messages", 28, look.title);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        bar.addView(title, new LinearLayout.LayoutParams(0, WRAP, 1));

        bar.addView(
                symbol(
                        "mdi:magnify",
                        "Chercher",
                        new Runnable() {
                            @Override
                            public void run() {
                                toggleSearch();
                            }
                        }),
                new LinearLayout.LayoutParams(dp(48), dp(48)));

        dot = new ImageView(this);
        dot.setScaleType(ImageView.ScaleType.FIT_CENTER);
        dot.setPadding(dp(17), dp(17), dp(17), dp(17));
        dot.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View view) {
                        // Toucher la pastille dit ce qu'elle signifie, et réessaie.
                        Link link = Link.get(MainActivity.this);
                        Calls.toast(LinkService.describe(MainActivity.this));
                        if (link.state() == Link.OFFLINE) link.ensure();
                    }
                });
        bar.addView(dot, new LinearLayout.LayoutParams(dp(48), dp(48)));

        bar.addView(
                symbol(
                        "mdi:cog",
                        "Réglages",
                        new Runnable() {
                            @Override
                            public void run() {
                                settings();
                            }
                        }),
                new LinearLayout.LayoutParams(dp(48), dp(48)));
        return bar;
    }

    private TextView symbol(String icon, String description, final Runnable action) {
        TextView view = text(Mdi.glyph(this, icon), 26, look.muted);
        view.setTypeface(Mdi.font(this));
        view.setGravity(Gravity.CENTER);
        view.setContentDescription(description);
        view.setOnClickListener(click(action));
        return view;
    }

    private static View.OnClickListener click(final Runnable action) {
        return new View.OnClickListener() {
            @Override
            public void onClick(View view) {
                action.run();
            }
        };
    }

    private View searchField() {
        search = new EditText(this);
        search.setHint("Chercher dans les messages");
        search.setSingleLine(true);
        search.setTextSize(16);
        search.setSaveEnabled(false);
        search.setVisibility(View.GONE);
        search.setPadding(dp(20), dp(8), dp(20), dp(12));
        search.addTextChangedListener(
                new TextWatcher() {
                    @Override
                    public void beforeTextChanged(CharSequence text, int start, int count, int after) {}

                    @Override
                    public void onTextChanged(CharSequence text, int start, int before, int count) {}

                    @Override
                    public void afterTextChanged(Editable text) {
                        draw();
                    }
                });
        return search;
    }

    private void toggleSearch() {
        InputMethodManager keyboard = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (search.getVisibility() == View.VISIBLE) {
            keyboard.hideSoftInputFromWindow(search.getWindowToken(), 0);
            search.setVisibility(View.GONE);
            search.setText("");
        } else {
            search.setVisibility(View.VISIBLE);
            search.requestFocus();
            keyboard.showSoftInput(search, InputMethodManager.SHOW_IMPLICIT);
        }
    }

    /** Verte : connecté. Rouge : non. Orange, un instant : connexion en cours. */
    private void drawState() {
        int state = Link.get(this).state();
        boolean fine = state == Link.ONLINE || state == Link.IDLE;
        GradientDrawable shape = new GradientDrawable();
        shape.setShape(GradientDrawable.OVAL);
        shape.setSize(dp(14), dp(14));
        shape.setColor(fine ? look.good : state == Link.CONNECTING ? look.waiting : look.bad);
        dot.setImageDrawable(shape);
        dot.setContentDescription(LinkService.describe(this));
    }

    private void settings() {
        startActivity(new Intent(this, SettingsActivity.class));
    }

    /** Bouton en tête de liste : un appel en cours, ou un réglage à terminer. */
    private void shortcut(String label, final Runnable action) {
        Button view = button(label);
        view.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        action.run();
                    }
                });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(8);
        page.addView(view, params);
    }

    // Liste ----------------------------------------------------------------

    private void draw() {
        page.removeAllViews();
        final Calls.Call call = Calls.front();
        if (call != null) {
            shortcut(
                    "Revenir à l'appel : " + call.name,
                    new Runnable() {
                        @Override
                        public void run() {
                            startActivity(new Intent(MainActivity.this, CallActivity.class).putExtra("call", call.id));
                        }
                    });
        }
        boolean paired = new Prefs(this).paired();
        if (!paired || SettingsActivity.incomplete(this)) {
            shortcut(
                    paired ? "⚠ Une autorisation manque : un appel pourrait ne pas s'afficher" : "Associer ce téléphone",
                    new Runnable() {
                        @Override
                        public void run() {
                            settings();
                        }
                    });
        }
        if (!paired) return;
        config = String.valueOf(new Prefs(this).config());
        House house = new House(this);
        shortcuts(house);
        talk(house);

        List<JSONObject> all = Messages.shown();
        if (all.isEmpty()) {
            note("Aucun message. Les automatisations en envoient avec l'action « Envoyer un message ».");
            return;
        }
        categories(all);
        String words = simple(search.getText().toString().trim());
        int found = 0;
        for (JSONObject message : all) {
            if (category != null && !category.equals(J.str(message, "category", ""))) continue;
            if (!words.isEmpty() && !matches(message, words)) continue;
            found++;
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
            params.topMargin = dp(12);
            page.addView(card(message), params);
        }
        if (found == 0) note("Aucun message trouvé.");
        // Filtrée, la liste ne montre pas tout ce qui serait effacé.
        if (category != null || !words.isEmpty()) return;
        Button clear = button("Tout effacer sur ce téléphone");
        clear.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View view) {
                        confirmClear();
                    }
                });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(24);
        page.addView(clear, params);
    }

    private void note(String value) {
        TextView view = text(value, 16, look.text);
        view.setPadding(0, dp(16), 0, 0);
        page.addView(view);
    }

    /** Sans accents ni majuscules : « cloe » trouve « Cloé ». */
    private static String simple(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
    }

    private static boolean matches(JSONObject message, String words) {
        String text =
                simple(J.str(message, "title", "") + " " + J.str(message, "message", "") + " " + J.str(message, "category", ""));
        for (String word : words.split("\\s+")) if (!text.contains(word)) return false;
        return true;
    }

    /** Une pastille par catégorie présente. */
    private void categories(List<JSONObject> all) {
        Set<String> names = new LinkedHashSet<>();
        for (JSONObject message : all) names.add(J.str(message, "category", ""));
        boolean others = names.remove("");
        if (category != null && !names.contains(category) && !(category.isEmpty() && others && !names.isEmpty())) category = null;
        if (names.isEmpty()) return;
        LinearLayout row = new LinearLayout(this);
        chip(row, "Tout", null);
        for (String name : names) chip(row, name, name);
        if (others) chip(row, "Autres", "");
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.addView(row);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(8);
        page.addView(scroll, params);
    }

    private void chip(LinearLayout row, String label, final String value) {
        boolean chosen = value == null ? category == null : value.equals(category);
        TextView view = text(label, 15, chosen ? look.title : look.muted);
        if (chosen) view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setGravity(Gravity.CENTER);
        view.setMinHeight(dp(44));
        view.setPadding(dp(16), 0, dp(16), 0);
        view.setBackground(round(chosen ? look.fresh : look.card, 22));
        view.setContentDescription(label + (chosen ? ", affiché" : ""));
        view.setOnClickListener(
                click(
                        new Runnable() {
                            @Override
                            public void run() {
                                category = value;
                                draw();
                            }
                        }));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(WRAP, WRAP);
        params.rightMargin = dp(8);
        row.addView(view, params);
    }

    private GradientDrawable round(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    // Boutons rapides et messages à la maison ---------------------------------

    private void shortcuts(House house) {
        LinearLayout row = null;
        for (int i = 0; i < house.shortcuts.size(); i++) {
            if (i % 2 == 0) row = row();
            final JSONObject spec = house.shortcuts.get(i);
            tile(
                    row,
                    J.str(spec, "icon", ""),
                    J.str(spec, "label", "?"),
                    new Runnable() {
                        @Override
                        public void run() {
                            runShortcut(spec);
                        }
                    });
        }
        if (house.shortcuts.size() % 2 == 1) row.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
    }

    private void talk(House house) {
        if (!house.voice && !house.text) return;
        LinearLayout row = row();
        if (house.voice) {
            tile(
                    row,
                    "mdi:microphone",
                    "Parler à la maison",
                    new Runnable() {
                        @Override
                        public void run() {
                            Voice.open(MainActivity.this, null);
                        }
                    });
        }
        if (house.text) {
            tile(
                    row,
                    "mdi:message-text",
                    "Écrire à la maison",
                    new Runnable() {
                        @Override
                        public void run() {
                            answer(null);
                        }
                    });
        }
    }

    private LinearLayout row() {
        LinearLayout row = new LinearLayout(this);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(8);
        page.addView(row, params);
        return row;
    }

    private void tile(LinearLayout row, String icon, String label, Runnable action) {
        LinearLayout tile = new LinearLayout(this);
        tile.setGravity(Gravity.CENTER_VERTICAL);
        tile.setMinimumHeight(dp(56));
        tile.setPadding(dp(12), dp(8), dp(12), dp(8));
        tile.setBackground(round(look.card, 14));
        String glyph = Mdi.glyph(this, icon);
        if (glyph != null) {
            TextView view = text(glyph, 24, look.heading);
            view.setTypeface(Mdi.font(this));
            view.setPadding(0, 0, dp(10), 0);
            tile.addView(view);
        }
        TextView name = text(label, 15, look.text);
        name.setMaxLines(2);
        tile.addView(name, new LinearLayout.LayoutParams(0, WRAP, 1));
        tile.setContentDescription(label);
        tile.setAlpha(busy ? 0.5f : 1f);
        tile.setOnClickListener(click(action));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, MATCH, 1);
        if (row.getChildCount() > 0) params.leftMargin = dp(8);
        row.addView(tile, params);
    }

    private void runShortcut(final JSONObject spec) {
        if (busy) return;
        guard.ask(
                spec,
                new Guard.Allowed() {
                    @Override
                    public void go(String code) {
                        busy = true;
                        draw();
                        House.shortcut(getApplicationContext(), spec.optString("id"), code, finished("C'est fait"));
                    }
                });
    }

    private House.Done finished(final String success) {
        return new House.Done() {
            @Override
            public void done(String problem) {
                busy = false;
                Calls.toast(problem == null ? success : problem);
                if (!isDestroyed()) draw();
            }
        };
    }

    /** Phrase toute prête, texte libre ou voix ; message : celui auquel on répond, ou null. */
    private void answer(final String message) {
        final House house = new House(this);
        final List<String> choices = new ArrayList<>(house.replies);
        final int write = choices.size();
        choices.add("✏️ Écrire…");
        if (house.voice && message != null) choices.add("🎤 Parler");
        new AlertDialog.Builder(this)
                .setTitle(message == null ? "Message à la maison" : "Répondre")
                .setItems(
                        choices.toArray(new String[0]),
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                if (which < write) say(choices.get(which), message);
                                else if (which == write) write(message);
                                else Voice.open(MainActivity.this, message);
                            }
                        })
                .show();
    }

    private void write(final String message) {
        final EditText field = new EditText(this);
        field.setInputType(
                InputType.TYPE_CLASS_TEXT
                        | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                        | InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
                        | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        field.setHint("Lu et affiché à la maison");
        AlertDialog dialog =
                new AlertDialog.Builder(this)
                        .setTitle(message == null ? "Message à la maison" : "Répondre")
                        .setView(field)
                        .setNegativeButton("Annuler", null)
                        .setPositiveButton(
                                "Envoyer",
                                new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface box, int which) {
                                        say(field.getText().toString().trim(), message);
                                    }
                                })
                        .create();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        }
        dialog.show();
    }

    private void say(String text, String message) {
        if (text.isEmpty() || busy) return;
        busy = true;
        draw();
        House.say(getApplicationContext(), text, message, finished("Diffusé à la maison"));
    }

    private void delete(final String id) {
        Messages.delete(id, true);
        undo.setText("Message supprimé · Annuler");
        undo.setVisibility(View.VISIBLE);
        undo.setOnClickListener(
                click(
                        new Runnable() {
                            @Override
                            public void run() {
                                hideUndo.run();
                                Messages.delete(id, false);
                            }
                        }));
        undo.removeCallbacks(hideUndo);
        undo.postDelayed(hideUndo, 6000);
    }

    // Message ----------------------------------------------------------------

    private View card(final JSONObject message) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setBackground(round(message.optLong("at") > readBefore ? look.fresh : look.card, 14));
        final String id = message.optString("id");

        final long at = message.optLong("at");
        String when =
                DateUtils.formatDateTime(
                        this,
                        at,
                        DateUtils.FORMAT_SHOW_DATE
                                | DateUtils.FORMAT_SHOW_TIME
                                | DateUtils.FORMAT_SHOW_WEEKDAY
                                | DateUtils.FORMAT_ABBREV_ALL);
        String kind = J.str(message, "category", "");
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.addView(
                text(kind.isEmpty() ? when : when + " · " + kind, 13, look.muted),
                new LinearLayout.LayoutParams(0, WRAP, 1));
        TextView close =
                symbol(
                        "mdi:close",
                        "Supprimer ce message",
                        new Runnable() {
                            @Override
                            public void run() {
                                delete(id);
                            }
                        });
        close.setTextSize(20);
        top.addView(close, new LinearLayout.LayoutParams(dp(44), dp(40)));
        card.addView(top);
        String title = J.str(message, "title");
        if (title != null && !title.isEmpty()) {
            TextView view = text(title, 18, look.text);
            view.setTypeface(Typeface.DEFAULT_BOLD);
            card.addView(view);
        }
        TextView body = text(message.optString("message"), 16, look.text);
        body.setTextIsSelectable(true);
        card.addView(body);
        if (Messages.imagePath(message) != null) card.addView(picture(Messages.imagePath(message), at), pictureSize());
        String video = J.str(message, "video", "");
        if (video.equals("ready")) {
            cardButton(
                    card,
                    "▶ Voir la vidéo",
                    new Runnable() {
                        @Override
                        public void run() {
                            play(id, at);
                        }
                    });
        } else if (video.equals("recording") && System.currentTimeMillis() - at < 120000) {
            card.addView(text("Vidéo en préparation…", 14, look.muted));
        }

        JSONArray replies = message.optJSONArray("replies");
        for (int i = 0; replies != null && i < replies.length(); i++) {
            JSONObject reply = replies.optJSONObject(i);
            TextView view =
                    text(
                            "↩ " + J.str(reply, "by", "") + " : "
                                    + (reply.optBoolean("voice") ? "🎤 message vocal" : J.str(reply, "text", "")),
                            15,
                            look.good);
            view.setPadding(0, dp(6), 0, 0);
            card.addView(view);
        }

        JSONObject done = message.optJSONObject("done");
        if (done != null) {
            TextView view = text("✓ " + J.str(done, "label", "") + " · " + J.str(done, "by", ""), 14, look.good);
            view.setPadding(0, dp(8), 0, 0);
            card.addView(view);
        }
        boolean expired = System.currentTimeMillis() - at > BUTTONS_MS;
        JSONArray buttons = message.optJSONArray("buttons");
        for (int i = 0; buttons != null && i < buttons.length(); i++) {
            final int index = i;
            JSONObject spec = buttons.optJSONObject(i);
            // Un lien reste utile ; une action, non.
            if (expired && J.str(spec, "url") == null) continue;
            Button view = button(J.str(spec, "label", "?"));
            view.setEnabled(!busy);
            view.setOnClickListener(
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View clicked) {
                            press(message, index);
                        }
                    });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
            params.topMargin = dp(6);
            card.addView(view, params);
        }
        if (message.optBoolean("reply")) {
            cardButton(
                    card,
                    "Répondre",
                    new Runnable() {
                        @Override
                        public void run() {
                            answer(id);
                        }
                    });
        }
        return card;
    }

    private void cardButton(LinearLayout card, String label, Runnable action) {
        Button view = button(label);
        view.setEnabled(!busy);
        view.setOnClickListener(click(action));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(6);
        card.addView(view, params);
    }

    private void play(String id, final long at) {
        final Dialog dialog = new Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
        final VideoView view = new VideoView(this);
        final TextView state = new TextView(this);
        state.setText("Chargement de la vidéo…");
        state.setTextColor(0xFFFFFFFF);
        state.setTextSize(16);
        state.setGravity(Gravity.CENTER);
        FrameLayout screen = new FrameLayout(this);
        screen.addView(view, new FrameLayout.LayoutParams(MATCH, MATCH, Gravity.CENTER));
        screen.addView(state, new FrameLayout.LayoutParams(MATCH, MATCH));
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setFitsSystemWindows(true);
        box.addView(screen, new LinearLayout.LayoutParams(MATCH, 0, 1));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.setMargins(dp(16), dp(8), dp(16), 0);
        box.addView(saveButton(Images.VIDEO + id, at), params);
        Button close = button("Fermer");
        close.setOnClickListener(
                click(
                        new Runnable() {
                            @Override
                            public void run() {
                                dialog.dismiss();
                            }
                        }));
        LinearLayout.LayoutParams last = new LinearLayout.LayoutParams(MATCH, WRAP);
        last.setMargins(dp(16), dp(4), dp(16), dp(24));
        box.addView(close, last);
        dialog.setContentView(box);
        dialog.show();
        view.setOnPreparedListener(
                new MediaPlayer.OnPreparedListener() {
                    @Override
                    public void onPrepared(MediaPlayer player) {
                        state.setVisibility(View.GONE);
                        player.setLooping(true);
                    }
                });
        view.setOnErrorListener(
                new MediaPlayer.OnErrorListener() {
                    @Override
                    public boolean onError(MediaPlayer player, int what, int extra) {
                        state.setVisibility(View.VISIBLE);
                        state.setText("Ce téléphone ne sait pas lire cette vidéo");
                        return true;
                    }
                });
        Images.video(
                this,
                id,
                new Images.VideoCallback() {
                    @Override
                    public void done(File file) {
                        if (!dialog.isShowing()) return;
                        if (file == null) {
                            state.setText("Vidéo introuvable ou maison injoignable");
                            return;
                        }
                        view.setVideoPath(file.getPath());
                        view.start();
                    }
                });
    }

    private LinearLayout.LayoutParams pictureSize() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.topMargin = dp(10);
        return params;
    }

    private View picture(final String path, final long at) {
        final ImageView view = new ImageView(this);
        view.setAdjustViewBounds(true);
        view.setMaxHeight(dp(420));
        view.setMinimumHeight(dp(60));
        view.setContentDescription("Photo du message, toucher pour agrandir et enregistrer");
        view.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        if (PICTURES.get(path) != null) enlarge(PICTURES.get(path), path, at);
                    }
                });
        if (PICTURES.get(path) != null) {
            view.setImageBitmap(PICTURES.get(path));
            return view;
        }
        Images.load(
                this,
                path,
                new Images.Callback() {
                    @Override
                    public void done(Bitmap bitmap) {
                        if (bitmap == null) return;
                        PICTURES.put(path, bitmap);
                        view.setImageBitmap(bitmap);
                    }
                });
        return view;
    }

    private void enlarge(Bitmap bitmap, final String path, final long at) {
        final Dialog dialog = new Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
        ImageView view = new ImageView(this);
        view.setImageBitmap(bitmap);
        view.setContentDescription("Photo du message, toucher pour fermer");
        view.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        dialog.dismiss();
                    }
                });
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setFitsSystemWindows(true);
        box.addView(view, new LinearLayout.LayoutParams(MATCH, 0, 1));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        params.setMargins(dp(16), dp(8), dp(16), dp(24));
        box.addView(saveButton(path, at), params);
        dialog.setContentView(box);
        dialog.show();
    }

    private Button saveButton(final String path, final long at) {
        final Button save = button("Enregistrer dans la galerie");
        save.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        if (Build.VERSION.SDK_INT < 29) {
                            Calls.toast("Il faut Android 10 ou plus récent");
                            return;
                        }
                        save.setEnabled(false);
                        save.setText("Enregistrement…");
                        Images.save(
                                getApplicationContext(),
                                path,
                                at,
                                new Images.Saved() {
                                    @Override
                                    public void done(String problem) {
                                        save.setEnabled(problem != null);
                                        save.setText(problem == null ? "✓ Dans la galerie, album Appel Maison" : "Réessayer l'enregistrement");
                                        if (problem != null) Calls.toast(problem);
                                    }
                                });
                    }
                });
        return save;
    }

    // Gestes ---------------------------------------------------------------

    private void press(JSONObject message, int index) {
        JSONArray buttons = message.optJSONArray("buttons");
        JSONObject spec = buttons == null ? null : buttons.optJSONObject(index);
        if (spec == null || busy) return;
        String url = J.str(spec, "url");
        if (url != null) {
            if (!url.startsWith("https://") && !url.startsWith("http://")) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (ActivityNotFoundException err) {
                Calls.toast("Aucune application pour cela");
            }
            return;
        }
        busy = true;
        draw();
        Messages.press(
                message.optString("id"),
                index,
                new Runnable() {
                    @Override
                    public void run() {
                        busy = false;
                        if (!isDestroyed()) draw();
                    }
                });
    }

    private void confirmClear() {
        new AlertDialog.Builder(this)
                .setMessage("Effacer tous les messages de ce téléphone ?")
                .setNegativeButton("Annuler", null)
                .setPositiveButton(
                        "Effacer",
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                Messages.clear();
                            }
                        })
                .show();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    private Button button(String label) {
        Button view = new Button(this);
        view.setText(label);
        view.setAllCaps(false);
        view.setTextSize(16);
        return view;
    }
}

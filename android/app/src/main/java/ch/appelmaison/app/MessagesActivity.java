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
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.format.DateUtils;
import android.util.LruCache;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/** Les messages de la maison, du plus récent au plus ancien. */
public final class MessagesActivity extends Activity implements Messages.Listener {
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
    private boolean busy;
    /** Limite des messages signalés comme nouveaux sur cet écran. */
    private long readBefore;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(16), dp(24), dp(16), dp(24));
        scroll.addView(page);
        setContentView(scroll);
        readBefore = new Prefs(this).messagesRead();
        // Écran recréé (rotation) : ne pas appuyer une seconde fois sur le bouton.
        if (saved == null) press(getIntent());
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
        Messages.addListener(this);
        Power.screen(this, true);
        if (Link.get(this).state() == Link.ONLINE) Messages.sync();
        Messages.visible(true);
        draw();
    }

    @Override
    protected void onStop() {
        Messages.visible(false);
        Messages.removeListener(this);
        Power.screen(this, false);
        super.onStop();
    }

    @Override
    public void onMessagesChanged() {
        Messages.markRead();
        draw();
    }

    // Écran ----------------------------------------------------------------

    private void draw() {
        page.removeAllViews();
        TextView title = text("Messages", 28, 0xFF0D47A1);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        page.addView(title);
        if (Messages.all().isEmpty()) {
            TextView empty = text("Aucun message. Les automatisations en envoient avec l'action « Envoyer un message ».", 16, 0xFF202124);
            empty.setPadding(0, dp(16), 0, 0);
            page.addView(empty);
            return;
        }
        for (JSONObject message : Messages.all()) {
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
            params.topMargin = dp(12);
            page.addView(card(message), params);
        }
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

    private View card(final JSONObject message) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(message.optLong("at") > readBefore ? 0xFFE3F2FD : 0xFFF3F4F6);
        shape.setCornerRadius(dp(14));
        card.setBackground(shape);

        long at = message.optLong("at");
        card.addView(
                text(
                        DateUtils.formatDateTime(
                                this,
                                at,
                                DateUtils.FORMAT_SHOW_DATE
                                        | DateUtils.FORMAT_SHOW_TIME
                                        | DateUtils.FORMAT_SHOW_WEEKDAY
                                        | DateUtils.FORMAT_ABBREV_ALL),
                        13,
                        0xFF5F6368));
        String title = J.str(message, "title");
        if (title != null && !title.isEmpty()) {
            TextView view = text(title, 18, 0xFF202124);
            view.setTypeface(Typeface.DEFAULT_BOLD);
            card.addView(view);
        }
        TextView body = text(message.optString("message"), 16, 0xFF202124);
        body.setTextIsSelectable(true);
        card.addView(body);
        if (Messages.imagePath(message) != null) card.addView(picture(Messages.imagePath(message), at), pictureSize());

        JSONObject done = message.optJSONObject("done");
        if (done != null) {
            TextView view = text("✓ " + J.str(done, "label", "") + " · " + J.str(done, "by", ""), 14, 0xFF2E7D32);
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
        return card;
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

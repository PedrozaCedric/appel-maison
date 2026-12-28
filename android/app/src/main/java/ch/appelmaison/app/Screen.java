package ch.appelmaison.app;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Dessine un écran d'appel conçu dans le panneau : fond, trois zones, boutons.
 * Mêmes tailles que l'aperçu du panneau (frontend/src/designer/preview.ts).
 */
final class Screen {
    interface Actions {
        void onAction(JSONObject action);

        void onAnswer();

        void onDecline();

        void onHangup();
    }

    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;
    private static final int WHITE = Color.WHITE;

    final FrameLayout root;
    /** Messages parlés de cet écran, lus quand leur texte est connu. */
    final List<String> speeches = new ArrayList<>();

    private final Activity activity;
    private final Calls.Call call;
    private final Actions actions;
    private final boolean landscape;
    private final List<Runnable> bindings = new ArrayList<>();
    private final List<StreamView> streams = new ArrayList<>();
    private final Set<String> entityIds = new LinkedHashSet<>();
    private final Map<String, JSONObject> states = new HashMap<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final View content;
    private Link.Subscription entities;
    private boolean released;

    Screen(Activity activity, Calls.Call call, boolean landscape, Actions actions) {
        this.activity = activity;
        this.call = call;
        this.landscape = landscape;
        this.actions = actions;
        root = new FrameLayout(activity);
        root.setBackgroundColor(0xFF101418);

        JSONObject page = page();
        JSONObject custom = landscape ? J.obj(page, "landscape") : null;
        JSONObject layout = custom != null ? custom : J.obj(page, "portrait");
        background(J.obj(layout, "background"));
        content = landscape ? landscape(layout, custom != null) : portrait(layout);
        root.addView(content, new FrameLayout.LayoutParams(MATCH, MATCH));
        watchEntities();
        refresh();
    }

    // Structure ------------------------------------------------------------

    private JSONObject page() {
        JSONObject screen = J.obj(J.obj(call.definition, "screens"), call.screen());
        JSONArray pages = screen == null ? null : screen.optJSONArray("pages");
        if (pages == null || pages.length() == 0) return null;
        for (int i = 0; i < pages.length(); i++) {
            JSONObject page = pages.optJSONObject(i);
            if (page != null && page.optString("id").equals(screen.optString("main"))) return page;
        }
        return pages.optJSONObject(0);
    }

    private LinearLayout column() {
        LinearLayout view = new LinearLayout(activity);
        view.setOrientation(LinearLayout.VERTICAL);
        return view;
    }

    private View portrait(JSONObject layout) {
        LinearLayout column = column();
        column.addView(header());
        zones(column, layout);
        column.addView(controls(false));
        return column;
    }

    /** Paysage : les boutons à droite ; en automatique, le fond reste visible à gauche. */
    private View landscape(JSONObject layout, boolean custom) {
        LinearLayout line = new LinearLayout(activity);
        if (!custom) line.addView(new View(activity), new LinearLayout.LayoutParams(0, MATCH, 0.42f));
        LinearLayout side = column();
        side.addView(header());
        zones(side, layout);
        LinearLayout shade = new LinearLayout(activity);
        if (!custom) shade.setBackgroundColor(0x99000000);
        shade.addView(side, new LinearLayout.LayoutParams(0, MATCH, 1));
        shade.addView(controls(true), new LinearLayout.LayoutParams(WRAP, MATCH));
        line.addView(shade, new LinearLayout.LayoutParams(0, MATCH, custom ? 1 : 0.58f));
        return line;
    }

    private View header() {
        LinearLayout head = column();
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        head.setPadding(dp(16), dp(landscape ? 12 : 24), dp(16), dp(8));
        final TextView name = text(call.name, 24, WHITE, 700);
        name.setGravity(Gravity.CENTER);
        head.addView(name, new LinearLayout.LayoutParams(MATCH, WRAP));
        final TextView status = text("", 14, 0xCCFFFFFF, 400);
        status.setGravity(Gravity.CENTER);
        head.addView(status, new LinearLayout.LayoutParams(MATCH, WRAP));
        bindings.add(
                new Runnable() {
                    @Override
                    public void run() {
                        name.setText(call.name);
                        if (call.mine) status.setText("Appel en cours");
                        else status.setText(call.answeredBy == null ? "Appel entrant" : call.answeredBy + " a répondu");
                    }
                });
        return head;
    }

    private void zones(LinearLayout column, JSONObject layout) {
        JSONObject zones = J.obj(layout, "zones");
        column.addView(zone(zones, "top"));
        ScrollView scroll = new ScrollView(activity);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout middle = zone(zones, "middle");
        middle.setGravity(Gravity.CENTER_VERTICAL);
        if (call.definition == null) plainTexts(middle);
        scroll.addView(middle, new ViewGroup.LayoutParams(MATCH, WRAP));
        column.addView(scroll, new LinearLayout.LayoutParams(MATCH, 0, 1));
        column.addView(zone(zones, "bottom"));
    }

    /** Écran pas encore reçu : au moins les textes du message. */
    private void plainTexts(LinearLayout into) {
        for (java.util.Iterator<String> it = call.data.keys(); it.hasNext(); ) {
            Object value = call.data.opt(it.next());
            if (!(value instanceof String)) continue;
            TextView view = text((String) value, 20, WHITE, 500);
            view.setGravity(Gravity.CENTER);
            into.addView(view, new LinearLayout.LayoutParams(MATCH, WRAP));
        }
    }

    private LinearLayout zone(JSONObject zones, String name) {
        LinearLayout zone = column();
        zone.setPadding(dp(16), dp(4), dp(16), dp(4));
        JSONArray rows = zones == null ? null : zones.optJSONArray(name);
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null) zone.addView(row(row), new LinearLayout.LayoutParams(MATCH, WRAP));
        }
        return zone;
    }

    private View row(JSONObject row) {
        LinearLayout line = new LinearLayout(activity);
        line.setBaselineAligned(false);
        line.setPadding(0, dp(4), 0, dp(4));
        String align = J.str(row, "valign", "center");
        int gravity = align.equals("top") ? Gravity.TOP : align.equals("bottom") ? Gravity.BOTTOM : Gravity.CENTER_VERTICAL;
        JSONArray columns = row.optJSONArray("columns");
        for (int i = 0; columns != null && i < columns.length(); i++) {
            JSONObject element = columns.optJSONObject(i);
            View view = element == null ? gap(1) : element(element);
            LinearLayout.LayoutParams params =
                    new LinearLayout.LayoutParams(0, element == null ? 1 : WRAP, element == null ? 1 : element.optInt("span", 1));
            params.gravity = gravity;
            if (i > 0) params.leftMargin = dp(8);
            line.addView(view, params);
        }
        return line;
    }

    private View controls(boolean vertical) {
        LinearLayout bar = new LinearLayout(activity);
        bar.setOrientation(vertical ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER);
        bar.setPadding(dp(16), dp(12), dp(16), dp(20));
        if (call.mine) {
            control(bar, vertical, "Raccrocher", "mdi:phone-hangup", 0xFFD32F2F, new Runnable() {
                @Override
                public void run() {
                    actions.onHangup();
                }
            });
        } else {
            control(bar, vertical, "Refuser", "mdi:phone-hangup", 0xFFD32F2F, new Runnable() {
                @Override
                public void run() {
                    actions.onDecline();
                }
            });
            control(bar, vertical, "Répondre", "mdi:phone", 0xFF2E7D32, new Runnable() {
                @Override
                public void run() {
                    actions.onAnswer();
                }
            });
        }
        return bar;
    }

    private void control(LinearLayout bar, boolean vertical, String label, String icon, int color, final Runnable action) {
        LinearLayout box = column();
        box.setGravity(Gravity.CENTER);
        TextView round = icon(icon, 34, WHITE);
        round.setGravity(Gravity.CENTER);
        round.setBackground(pressable(color, dp(36)));
        round.setContentDescription(label);
        round.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View view) {
                        action.run();
                    }
                });
        box.addView(round, new LinearLayout.LayoutParams(dp(72), dp(72)));
        TextView caption = text(label, 13, WHITE, 400);
        caption.setGravity(Gravity.CENTER);
        caption.setPadding(0, dp(6), 0, 0);
        box.addView(caption);
        bar.addView(
                box,
                vertical ? new LinearLayout.LayoutParams(WRAP, 0, 1) : new LinearLayout.LayoutParams(0, WRAP, 1));
    }

    // Blocs ---------------------------------------------------------------

    private View element(final JSONObject e) {
        switch (e.optString("type")) {
            case "stream":
                return media(stream(e, J.str(e, "fit", "contain").equals("cover")), e);
            case "snapshot":
                return media(picture(e, ImageView.ScaleType.FIT_CENTER), e);
            case "image":
                return media(picture(e, ImageView.ScaleType.FIT_CENTER), e);
            case "text":
                return boundText(e);
            case "tts":
                return speech(e);
            case "entity":
                return entityRow(J.str(e, "entity_id", ""), e.optBoolean("show_icon", true));
            case "entity_list":
                return entityList(e);
            case "countdown":
                return countdown(e);
            case "spacer":
                return gap(dp(e.optInt("size", 24)));
            case "divider":
                View line = gap(dp(e.optInt("thickness", 1)));
                line.setBackgroundColor(color(e, "color", WHITE));
                line.setAlpha(e.optInt("opacity", 25) / 100f);
                return line;
            case "button":
                return button(e);
            default:
                return gap(0);
        }
    }

    /** Vue vide de hauteur fixe (une View ordinaire prendrait toute la place). */
    private View gap(final int height) {
        return new View(activity) {
            @Override
            protected void onMeasure(int width, int ignored) {
                setMeasuredDimension(View.MeasureSpec.getSize(width), height);
            }
        };
    }

    /** Cadre 16:9 aux coins arrondis. */
    private View media(View inner, JSONObject e) {
        FrameLayout frame =
                new FrameLayout(activity) {
                    @Override
                    protected void onMeasure(int width, int height) {
                        int w = View.MeasureSpec.getSize(width);
                        super.onMeasure(
                                View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
                                View.MeasureSpec.makeMeasureSpec(w * 9 / 16, View.MeasureSpec.EXACTLY));
                    }
                };
        final int radius = dp(e.optInt("radius", 12));
        frame.setBackgroundColor(0x33000000);
        frame.setOutlineProvider(
                new ViewOutlineProvider() {
                    @Override
                    public void getOutline(View view, Outline outline) {
                        outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
                    }
                });
        frame.setClipToOutline(true);
        frame.addView(inner, new FrameLayout.LayoutParams(MATCH, MATCH));
        return frame;
    }

    private View stream(JSONObject e, boolean cover) {
        String camera = J.str(call.overrides, "camera_entity", J.str(e, "camera_entity"));
        StreamView view = new StreamView(activity, camera, e.optBoolean("muted", true), cover);
        streams.add(view);
        return view;
    }

    /** Photo de l'appel, entité image ou adresse ; chargée dès qu'elle est connue. */
    private ImageView picture(final JSONObject e, ImageView.ScaleType scale) {
        final ImageView view = new ImageView(activity);
        view.setScaleType(scale);
        final String entity = J.str(e, "image_entity");
        if (entity != null && !entity.isEmpty()) entityIds.add(entity);
        bindings.add(
                new Runnable() {
                    private String loaded;

                    @Override
                    public void run() {
                        String url;
                        if (e.optString("type").equals("snapshot")) {
                            url = J.str(J.obj(call.data, e.optString("source")), "url");
                        } else if (entity != null && !entity.isEmpty()) {
                            url = J.str(J.obj(states.get(entity), "attributes"), "entity_picture");
                        } else {
                            url = J.str(e, "url");
                        }
                        if (url == null || url.isEmpty() || url.equals(loaded)) return;
                        loaded = url;
                        Images.load(
                                activity,
                                url,
                                new Images.Callback() {
                                    @Override
                                    public void done(Bitmap bitmap) {
                                        if (bitmap != null && !released) view.setImageBitmap(bitmap);
                                    }
                                });
                    }
                });
        return view;
    }

    /** Texte fixe, ou résultat du modèle calculé par Home Assistant. */
    private String content(JSONObject e) {
        String source = J.str(e, "source");
        return source != null && !source.isEmpty() ? J.str(call.data, source) : J.str(e, "text", "");
    }

    private View boundText(final JSONObject e) {
        final TextView view = text("", size(e), color(e, "color", WHITE), e.optInt("weight", 400));
        view.setGravity(align(e));
        bindings.add(
                new Runnable() {
                    @Override
                    public void run() {
                        String value = content(e);
                        view.setText(value == null ? "" : value);
                    }
                });
        return view;
    }

    /** Message parlé : aussi écrit, avec la même allure que dans le panneau. */
    private View speech(final JSONObject e) {
        final LinearLayout row = new LinearLayout(activity);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(12), dp(10), dp(12), dp(10));
        row.setBackground(shape(0x33FFFFFF, dp(12)));
        TextView icon = icon("mdi:account-voice", 22, WHITE);
        icon.setPadding(0, 0, dp(10), 0);
        row.addView(icon);
        final TextView caption = text("", 16, WHITE, 400);
        row.addView(caption, new LinearLayout.LayoutParams(0, WRAP, 1));
        bindings.add(
                new Runnable() {
                    private boolean done;

                    @Override
                    public void run() {
                        String value = content(e);
                        boolean empty = value == null || value.trim().isEmpty();
                        row.setVisibility(empty ? View.GONE : View.VISIBLE);
                        if (empty) return;
                        caption.setText(value.trim());
                        if (done) return;
                        done = true;
                        speeches.add(value.trim());
                    }
                });
        return row;
    }

    private View entityRow(final String id, boolean showIcon) {
        entityIds.add(id);
        LinearLayout row = new LinearLayout(activity);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(12), dp(10), dp(12), dp(10));
        row.setBackground(shape(0x33FFFFFF, dp(12)));
        final TextView icon = icon("mdi:eye", 22, WHITE);
        if (showIcon) {
            icon.setPadding(0, 0, dp(10), 0);
            row.addView(icon);
        }
        final TextView name = text(id, 15, WHITE, 400);
        row.addView(name, new LinearLayout.LayoutParams(0, WRAP, 1));
        final TextView value = text("", 15, 0xCCFFFFFF, 500);
        row.addView(value);
        bindings.add(
                new Runnable() {
                    @Override
                    public void run() {
                        JSONObject state = states.get(id);
                        name.setText(Entities.name(id, state));
                        value.setText(Entities.text(id, state));
                        String glyph = Mdi.glyph(activity, Entities.icon(id, state));
                        if (glyph != null) icon.setText(glyph);
                    }
                });
        return row;
    }

    private View entityList(final JSONObject e) {
        final LinearLayout list = column();
        final String source = J.str(e, "source");
        if (source == null || source.isEmpty()) {
            JSONArray ids = e.optJSONArray("entity_ids");
            for (int i = 0; ids != null && i < ids.length(); i++) listed(list, entityRow(ids.optString(i), true));
            return list;
        }
        // Seulement les entités dans l'état demandé au début de l'appel.
        bindings.add(
                new Runnable() {
                    private String drawn;

                    @Override
                    public void run() {
                        JSONArray active = call.data.optJSONArray(source);
                        String now = String.valueOf(active);
                        if (active == null || now.equals(drawn)) return;
                        drawn = now;
                        list.removeAllViews();
                        if (active.length() == 0) listed(list, text("Rien à signaler", 15, 0xCCFFFFFF, 400));
                        for (int i = 0; i < active.length(); i++) {
                            TextView line = text("•  " + J.str(active.optJSONObject(i), "name", ""), 17, WHITE, 500);
                            line.setPadding(dp(12), dp(10), dp(12), dp(10));
                            line.setBackground(shape(0x33FFFFFF, dp(12)));
                            listed(list, line);
                        }
                    }
                });
        return list;
    }

    private void listed(LinearLayout list, View view) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(MATCH, WRAP);
        if (list.getChildCount() > 0) params.topMargin = dp(6);
        list.addView(view, params);
    }

    private View countdown(JSONObject e) {
        final TextView view = text("", size(e), color(e, "color", WHITE), 500);
        view.setGravity(align(e));
        final long end = call.startedAt + e.optInt("seconds", 30) * 1000L;
        main.post(
                new Runnable() {
                    @Override
                    public void run() {
                        if (released) return;
                        long left = Math.max(0, (end - SystemClock.elapsedRealtime() + 999) / 1000);
                        view.setText(String.format(java.util.Locale.ROOT, "%02d:%02d", left / 60, left % 60));
                        if (left > 0) main.postDelayed(this, 500);
                    }
                });
        return view;
    }

    private View button(JSONObject e) {
        final JSONObject action = action(e.optString("action_id"));
        LinearLayout view = new LinearLayout(activity);
        view.setGravity(Gravity.CENTER);
        view.setMinimumHeight(dp(52));
        view.setPadding(dp(12), dp(8), dp(12), dp(8));
        view.setBackground(pressable(color(e, "color", 0xFF2E7D32), dp(26)));
        int foreground = color(e, "text_color", WHITE);
        String label = J.str(action, "label", "");
        if (Mdi.glyph(activity, J.str(e, "icon")) != null) {
            TextView icon = icon(J.str(e, "icon"), 24, foreground);
            icon.setPadding(0, 0, label.isEmpty() ? 0 : dp(8), 0);
            view.addView(icon);
        }
        TextView caption = text(label, 16, foreground, 500);
        caption.setGravity(Gravity.CENTER);
        view.addView(caption);
        view.setContentDescription(label);
        view.setOnClickListener(
                new View.OnClickListener() {
                    @Override
                    public void onClick(View clicked) {
                        if (action != null) actions.onAction(action);
                    }
                });
        return view;
    }

    private JSONObject action(String id) {
        JSONArray list = call.definition == null ? null : call.definition.optJSONArray("actions");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject action = list.optJSONObject(i);
            if (action != null && action.optString("id").equals(id)) return action;
        }
        return null;
    }

    private void background(JSONObject background) {
        if (background == null) return;
        String type = background.optString("type");
        View view =
                type.equals("stream")
                        ? stream(background, false)
                        : picture(background, ImageView.ScaleType.FIT_CENTER);
        root.addView(view, new FrameLayout.LayoutParams(MATCH, MATCH));
        View dim = new View(activity);
        dim.setBackgroundColor(Color.argb(background.optInt("dim", 0) * 255 / 100, 0, 0, 0));
        root.addView(dim, new FrameLayout.LayoutParams(MATCH, MATCH));
    }

    // Données vivantes ------------------------------------------------------

    private void watchEntities() {
        entityIds.remove("");
        if (entityIds.isEmpty()) return;
        entities =
                Entities.watch(
                        activity,
                        entityIds,
                        new Entities.Listener() {
                            @Override
                            public void onStates(Map<String, JSONObject> latest) {
                                states.clear();
                                states.putAll(latest);
                                refresh();
                            }
                        });
    }

    void refresh() {
        if (released) return;
        for (Runnable binding : bindings) binding.run();
    }

    void insets(int left, int top, int right, int bottom) {
        content.setPadding(left, top, right, bottom);
    }

    void release() {
        released = true;
        if (entities != null) entities.cancel();
        for (StreamView stream : streams) stream.release();
        streams.clear();
    }

    // Dessin ----------------------------------------------------------------

    private int dp(float value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }

    private TextView text(String value, int size, int color, int weight) {
        TextView view = new TextView(activity);
        view.setText(value);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, size);
        view.setTextColor(color);
        if (weight >= 700) view.setTypeface(Typeface.DEFAULT_BOLD);
        else if (weight >= 500) view.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return view;
    }

    private TextView icon(String name, int size, int color) {
        TextView view = new TextView(activity);
        view.setTypeface(Mdi.font(activity));
        view.setTextSize(TypedValue.COMPLEX_UNIT_DIP, size);
        view.setTextColor(color);
        view.setIncludeFontPadding(false);
        view.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        String glyph = Mdi.glyph(activity, name);
        view.setText(glyph == null ? "" : glyph);
        return view;
    }

    private static GradientDrawable shape(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(radius);
        return shape;
    }

    private static RippleDrawable pressable(int color, int radius) {
        return new RippleDrawable(ColorStateList.valueOf(0x55FFFFFF), shape(color, radius), null);
    }

    private static int size(JSONObject e) {
        switch (J.str(e, "size", "m")) {
            case "s":
                return 14;
            case "l":
                return 22;
            case "xl":
                return 30;
            default:
                return 17;
        }
    }

    private static int align(JSONObject e) {
        String align = J.str(e, "align", "center");
        return align.equals("left") ? Gravity.START : align.equals("right") ? Gravity.END : Gravity.CENTER_HORIZONTAL;
    }

    private static int color(JSONObject e, String key, int fallback) {
        try {
            String value = J.str(e, key);
            return value == null ? fallback : Color.parseColor(value);
        } catch (IllegalArgumentException err) {
            return fallback;
        }
    }
}

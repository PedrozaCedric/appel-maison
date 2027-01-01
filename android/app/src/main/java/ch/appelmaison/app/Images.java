package ch.appelmaison.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Téléchargement des photos de l'appel. */
final class Images {
    static final String MESSAGE = "/api/appel_maison/message_image/";

    interface Callback {
        void done(Bitmap bitmap);
    }

    private static final ExecutorService POOL = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private Images() {}

    static String absolute(Context context, String url) {
        return url.startsWith("/") ? new Prefs(context).url() + url : url;
    }

    static void load(final Context context, final String path, final Callback callback) {
        POOL.execute(
                new Runnable() {
                    @Override
                    public void run() {
                        final Bitmap bitmap = fetch(context, path);
                        MAIN.post(
                                new Runnable() {
                                    @Override
                                    public void run() {
                                        callback.done(bitmap);
                                    }
                                });
                    }
                });
    }

    private static Bitmap fetch(Context context, String path) {
        try {
            byte[] data = bytes(context, path);
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, options);
            options.inSampleSize = 1;
            while (Math.max(options.outWidth, options.outHeight) / options.inSampleSize > 2560) options.inSampleSize *= 2;
            options.inJustDecodeBounds = false;
            return BitmapFactory.decodeByteArray(data, 0, data.length, options);
        } catch (IOException | RuntimeException err) {
            Log.i(Api.TAG, "image : " + err);
            return null;
        }
    }

    /** Le fichier d'origine. Les photos des messages sont gardées dans le cache de l'app. */
    private static byte[] bytes(Context context, String path) throws IOException {
        File file = null;
        if (path.startsWith(MESSAGE)) {
            file = new File(folder(context), path.substring(MESSAGE.length()));
            if (file.exists()) return Pairing.readBytes(new FileInputStream(file));
        }
        byte[] data = download(context, path);
        if (file != null && (folder(context).exists() || folder(context).mkdirs())) {
            File temporary = File.createTempFile("photo", null, context.getCacheDir());
            write(new FileOutputStream(temporary), data);
            if (!temporary.renameTo(file)) Log.i(Api.TAG, "photo non gardée");
        }
        return data;
    }

    private static void write(OutputStream out, byte[] data) throws IOException {
        try {
            out.write(data);
        } finally {
            out.close();
        }
    }

    private static File folder(Context context) {
        return new File(context.getCacheDir(), "messages");
    }

    /** Supprime les photos des messages qui ne sont plus dans la liste. */
    static void keepOnly(final Context context, final Set<String> ids) {
        POOL.execute(
                new Runnable() {
                    @Override
                    public void run() {
                        File[] files = folder(context).listFiles();
                        for (int i = 0; files != null && i < files.length; i++) {
                            if (!ids.contains(files[i].getName()) && !files[i].delete()) Log.i(Api.TAG, "photo gardée");
                        }
                    }
                });
    }

    private static byte[] download(Context context, String path) throws IOException {
        Prefs prefs = new Prefs(context);
        HttpURLConnection http = (HttpURLConnection) new URL(absolute(context, path)).openConnection();
        try {
            http.setConnectTimeout(8000);
            http.setReadTimeout(15000);
            // Le jeton ne part que vers Home Assistant.
            if (path.startsWith("/")) {
                http.setInstanceFollowRedirects(false);
                http.setRequestProperty("Authorization", "Bearer " + prefs.token());
            }
            if (http.getResponseCode() != 200) throw new IOException("réponse " + http.getResponseCode());
            return Pairing.readBytes(http.getInputStream());
        } finally {
            http.disconnect();
        }
    }

    // Enregistrement ---------------------------------------------------------

    interface Saved {
        /** Null si la photo est dans la galerie, sinon la raison. */
        void done(String problem);
    }

    /** Copie la photo d'origine dans la galerie (album « Appel Maison »). */
    static void save(final Context context, final String path, final long at, final Saved result) {
        POOL.execute(
                new Runnable() {
                    @Override
                    public void run() {
                        String problem = null;
                        try {
                            store(context, bytes(context, path), at);
                        } catch (IOException | RuntimeException err) {
                            Log.w(Api.TAG, "enregistrement", err);
                            problem = "Photo introuvable ou maison injoignable";
                        }
                        final String answer = problem;
                        MAIN.post(
                                new Runnable() {
                                    @Override
                                    public void run() {
                                        result.done(answer);
                                    }
                                });
                    }
                });
    }

    /** Android 10 et plus : aucune autorisation nécessaire pour ses propres photos. */
    private static void store(Context context, byte[] data, long at) throws IOException {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(data, 0, data.length, options);
        if (options.outMimeType == null) throw new IOException("format inconnu");
        String name = new SimpleDateFormat("yyyy-MM-dd_HH-mm-ss", Locale.ROOT).format(new Date(at));
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put("_display_name", "Maison_" + name + "." + options.outMimeType.replace("image/", "").replace("jpeg", "jpg"));
        values.put("mime_type", options.outMimeType);
        values.put("datetaken", at);
        values.put("relative_path", "Pictures/Appel Maison");
        values.put("is_pending", 1);
        Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("galerie indisponible");
        try {
            OutputStream out = resolver.openOutputStream(uri);
            if (out == null) throw new IOException("galerie indisponible");
            write(out, data);
            ContentValues ready = new ContentValues();
            ready.put("is_pending", 0);
            resolver.update(uri, ready, null, null);
        } catch (IOException | RuntimeException err) {
            resolver.delete(uri, null, null);
            throw err;
        }
    }
}

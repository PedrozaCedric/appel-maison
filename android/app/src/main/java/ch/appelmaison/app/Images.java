package ch.appelmaison.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Téléchargement des photos de l'appel. */
final class Images {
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
        Prefs prefs = new Prefs(context);
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(absolute(context, path)).openConnection();
            http.setConnectTimeout(8000);
            http.setReadTimeout(15000);
            // Le jeton ne part que vers Home Assistant.
            if (path.startsWith("/")) {
                http.setInstanceFollowRedirects(false);
                http.setRequestProperty("Authorization", "Bearer " + prefs.token());
            }
            if (http.getResponseCode() != 200) return null;
            byte[] data = Pairing.readBytes(http.getInputStream());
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
        } finally {
            if (http != null) http.disconnect();
        }
    }
}

package ch.appelmaison.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Camera;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Log;
import android.view.Gravity;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.widget.FrameLayout;
import android.widget.TextView;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.io.IOException;
import java.util.Collections;
import java.util.List;

/** Lecture du QR code d'association. */
@SuppressWarnings("deprecation")
public final class ScanActivity extends Activity implements SurfaceHolder.Callback, Camera.PreviewCallback {
    private SurfaceView preview;
    private TextView hint;
    private Camera camera;
    private HandlerThread thread;
    private Handler decoder;
    private volatile boolean busy;
    private boolean surfaceReady;
    private boolean resumed;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        preview = new SurfaceView(this);
        preview.getHolder().addCallback(this);
        root.addView(preview, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        hint = new TextView(this);
        hint.setText("Vise le QR code du panneau Appel Maison");
        hint.setTextColor(Color.WHITE);
        hint.setTextSize(17);
        hint.setGravity(Gravity.CENTER);
        hint.setBackgroundColor(0x99000000);
        int pad = Math.round(20 * getResources().getDisplayMetrics().density);
        hint.setPadding(pad, pad, pad, pad * 3);
        root.addView(hint, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(root);
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.CAMERA}, 1);
        }
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) start();
        else hint.setText("Sans l'appareil photo : copier le lien du panneau, puis « Coller le lien »");
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        start();
    }

    @Override
    protected void onPause() {
        resumed = false;
        stop();
        super.onPause();
    }

    @Override
    public void surfaceCreated(SurfaceHolder holder) {
        surfaceReady = true;
        start();
    }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {}

    @Override
    public void surfaceDestroyed(SurfaceHolder holder) {
        surfaceReady = false;
        stop();
    }

    private void start() {
        if (camera != null || !surfaceReady || !resumed) return;
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return;
        try {
            camera = Camera.open();
            if (camera == null) camera = Camera.open(0);
            Camera.CameraInfo info = new Camera.CameraInfo();
            Camera.getCameraInfo(0, info);
            // Sur tablette, Android 16 ignore l'orientation demandée par l'app.
            int turned = getWindowManager().getDefaultDisplay().getRotation() * 90;
            int shown =
                    info.facing == Camera.CameraInfo.CAMERA_FACING_FRONT
                            ? (720 - info.orientation - turned) % 360
                            : (info.orientation - turned + 360) % 360;
            camera.setDisplayOrientation(shown);
            Camera.Parameters settings = camera.getParameters();
            Camera.Size best = null;
            for (Camera.Size size : settings.getSupportedPreviewSizes()) {
                if (size.width > 1920) continue;
                if (best == null || size.width * size.height > best.width * best.height) best = size;
            }
            if (best != null) {
                settings.setPreviewSize(best.width, best.height);
                fit(best, shown % 180 != 0);
            }
            List<String> focus = settings.getSupportedFocusModes();
            if (focus.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE)) {
                settings.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            }
            camera.setParameters(settings);
            camera.setPreviewDisplay(preview.getHolder());
            thread = new HandlerThread("qr");
            thread.start();
            decoder = new Handler(thread.getLooper());
            busy = false;
            camera.setPreviewCallback(this);
            camera.startPreview();
        } catch (IOException | RuntimeException err) {
            Log.w(Api.TAG, "caméra", err);
            stop();
            hint.setText("Appareil photo indisponible : utiliser « Coller le lien »");
        }
    }

    /** L'image garde ses proportions même quand le capteur est tourné. */
    private void fit(final Camera.Size size, final boolean upright) {
        final FrameLayout parent = (FrameLayout) preview.getParent();
        parent.post(
                new Runnable() {
                    @Override
                    public void run() {
                        int width = parent.getWidth();
                        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) preview.getLayoutParams();
                        params.width = width;
                        params.height = upright ? width * size.width / size.height : width * size.height / size.width;
                        preview.setLayoutParams(params);
                    }
                });
    }

    private void stop() {
        if (camera != null) {
            camera.setPreviewCallback(null);
            camera.release();
            camera = null;
        }
        if (thread != null) {
            thread.quit();
            thread = null;
        }
    }

    @Override
    public void onPreviewFrame(final byte[] data, Camera source) {
        if (busy || source != camera) return;
        busy = true;
        Camera.Size size = source.getParameters().getPreviewSize();
        final int width = size.width, height = size.height;
        decoder.post(
                new Runnable() {
                    @Override
                    public void run() {
                        final String text = decode(data, width, height);
                        if (text == null) {
                            busy = false;
                            return;
                        }
                        runOnUiThread(
                                new Runnable() {
                                    @Override
                                    public void run() {
                                        found(text);
                                    }
                                });
                    }
                });
    }

    /** Null si l'image ne contient pas de QR code lisible. */
    static String decode(byte[] luminance, int width, int height) {
        BinaryBitmap image =
                new BinaryBitmap(
                        new HybridBinarizer(
                                new PlanarYUVLuminanceSource(luminance, width, height, 0, 0, width, height, false)));
        try {
            return new QRCodeReader()
                    .decode(image, Collections.singletonMap(DecodeHintType.TRY_HARDER, Boolean.TRUE))
                    .getText();
        } catch (ReaderException err) {
            return null;
        }
    }

    private void found(String text) {
        if (isFinishing()) return;
        if (Pairing.parse(text) == null) {
            hint.setText("Ce QR code n'est pas celui d'Appel Maison");
            busy = false;
            return;
        }
        setResult(RESULT_OK, new Intent().putExtra("text", text));
        finish();
    }
}

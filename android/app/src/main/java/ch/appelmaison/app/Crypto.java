package ch.appelmaison.app;

import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

/** Messages chiffrés par l'intégration : base64(nonce[12] || AES-256-GCM). */
final class Crypto {
    private static final String HEX = "0123456789abcdef";

    private Crypto() {}

    static String newKey() {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        return B64.encode(key);
    }

    static String newId() {
        byte[] raw = new byte[16];
        new SecureRandom().nextBytes(raw);
        StringBuilder out = new StringBuilder();
        for (byte b : raw) out.append(HEX.charAt(b >> 4 & 15)).append(HEX.charAt(b & 15));
        return out.toString();
    }

    /** Lève une exception si le message n'a pas été chiffré avec notre clé. */
    static JSONObject decrypt(String key, String kind, String blob) throws Exception {
        byte[] raw = B64.decode(blob);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(
                Cipher.DECRYPT_MODE,
                new SecretKeySpec(B64.decode(key), "AES"),
                new GCMParameterSpec(128, raw, 0, 12));
        cipher.updateAAD(("appel_maison:v1:" + kind).getBytes("UTF-8"));
        return new JSONObject(new String(cipher.doFinal(raw, 12, raw.length - 12), "UTF-8"));
    }
}

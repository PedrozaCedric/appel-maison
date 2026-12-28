package ch.appelmaison.app;

/** Base64 standard (java.util.Base64 n'existe pas dans le SDK de compilation). */
final class B64 {
    private static final String ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    private B64() {}

    static String encode(byte[] in) {
        StringBuilder out = new StringBuilder((in.length + 2) / 3 * 4);
        for (int i = 0; i < in.length; i += 3) {
            int n = (in[i] & 255) << 16;
            if (i + 1 < in.length) n |= (in[i + 1] & 255) << 8;
            if (i + 2 < in.length) n |= in[i + 2] & 255;
            out.append(ABC.charAt(n >> 18)).append(ABC.charAt(n >> 12 & 63));
            out.append(i + 1 < in.length ? ABC.charAt(n >> 6 & 63) : '=');
            out.append(i + 2 < in.length ? ABC.charAt(n & 63) : '=');
        }
        return out.toString();
    }

    static byte[] decode(String text) {
        int len = text.length();
        while (len > 0 && text.charAt(len - 1) == '=') len--;
        byte[] out = new byte[len * 6 / 8];
        int bits = 0, count = 0, pos = 0;
        for (int i = 0; i < len; i++) {
            int v = ABC.indexOf(text.charAt(i));
            if (v < 0) throw new IllegalArgumentException("base64");
            bits = bits << 6 | v;
            count += 6;
            if (count >= 8) {
                count -= 8;
                out[pos++] = (byte) (bits >> count);
            }
        }
        return out;
    }
}

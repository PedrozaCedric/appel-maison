package ch.appelmaison.app;

/** Fichier WAV mono 16 bits : le seul format que toutes les enceintes lisent sans conversion. */
final class Wav {
    private static final int HEADER = 44;
    /** Une voix trop faible est amplifiée, sans excès pour ne pas monter le bruit. */
    private static final float MAX_GAIN = 6f;

    private Wav() {}

    static byte[] file(byte[] pcm, int length, int rate) {
        int size = length & ~1;
        byte[] out = new byte[HEADER + size];
        text(out, 0, "RIFF");
        number(out, 4, 36 + size, 4);
        text(out, 8, "WAVEfmt ");
        number(out, 16, 16, 4);
        number(out, 20, 1, 2);
        number(out, 22, 1, 2);
        number(out, 24, rate, 4);
        number(out, 28, rate * 2, 4);
        number(out, 32, 2, 2);
        number(out, 34, 16, 2);
        text(out, 36, "data");
        number(out, 40, size, 4);
        int peak = 1;
        for (int i = 0; i < size; i += 2) peak = Math.max(peak, Math.abs(sample(pcm, i)));
        float gain = Math.max(1f, Math.min(MAX_GAIN, 29000f / peak));
        for (int i = 0; i < size; i += 2) number(out, HEADER + i, Math.round(sample(pcm, i) * gain), 2);
        return out;
    }

    private static int sample(byte[] pcm, int at) {
        return (short) ((pcm[at] & 255) | (pcm[at + 1] << 8));
    }

    private static void text(byte[] out, int at, String value) {
        for (int i = 0; i < value.length(); i++) out[at + i] = (byte) value.charAt(i);
    }

    private static void number(byte[] out, int at, int value, int bytes) {
        for (int i = 0; i < bytes; i++) out[at + i] = (byte) (value >> (8 * i));
    }
}

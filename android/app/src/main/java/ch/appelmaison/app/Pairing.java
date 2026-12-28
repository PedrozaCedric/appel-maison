package ch.appelmaison.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import org.json.JSONObject;

/** Lien du QR code : appelmaison://pair?url=...&code=... */
final class Pairing {
    final String url;
    final String code;

    private Pairing(String url, String code) {
        this.url = url;
        this.code = code;
    }

    /** Null si le texte n'est pas un lien d'association. */
    static Pairing parse(String link) {
        if (link == null || !link.trim().startsWith("appelmaison://pair?")) return null;
        String url = null, code = null;
        try {
            for (String part : link.trim().substring("appelmaison://pair?".length()).split("&")) {
                int eq = part.indexOf('=');
                if (eq < 0) continue;
                String value = URLDecoder.decode(part.substring(eq + 1), "UTF-8");
                if (part.startsWith("url=")) url = value;
                if (part.startsWith("code=")) code = value;
            }
            if (url == null || code == null) return null;
            String protocol = new URL(url).getProtocol();
            if (!"https".equals(protocol) && !"http".equals(protocol)) return null;
        } catch (IOException | IllegalArgumentException err) {
            return null;
        }
        while (url.endsWith("/")) url = url.substring(0, url.length() - 1);
        return new Pairing(url, code);
    }

    /** Échange le code contre un jeton d'accès. */
    String exchange(String phoneName) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(url + "/api/appel_maison/pair").openConnection();
        try {
            http.setConnectTimeout(10000);
            http.setReadTimeout(15000);
            http.setInstanceFollowRedirects(false);
            http.setRequestMethod("POST");
            http.setRequestProperty("Content-Type", "application/json");
            http.setDoOutput(true);
            http.getOutputStream()
                    .write(new JSONObject().put("code", code).put("name", phoneName).toString().getBytes("UTF-8"));
            int status = http.getResponseCode();
            if (status == 401) throw new IOException("Code expiré ou déjà utilisé : en créer un nouveau");
            if (status == 404) throw new IOException("L'intégration Appel Maison n'est pas installée");
            if (status != 200) throw new IOException("Réponse du serveur : " + status);
            return new JSONObject(readAll(http.getInputStream())).getString("access_token");
        } catch (org.json.JSONException err) {
            throw new IOException("Réponse inattendue du serveur", err);
        } finally {
            http.disconnect();
        }
    }

    static String readAll(InputStream in) throws IOException {
        return new String(readBytes(in), "UTF-8");
    }

    static byte[] readBytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int n;
        while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
        in.close();
        return out.toByteArray();
    }
}

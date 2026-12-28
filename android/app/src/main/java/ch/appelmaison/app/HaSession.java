package ch.appelmaison.app;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Une connexion WebSocket à Home Assistant (RFC 6455, sans dépendance).
 * Java pur : testée sur ordinateur contre un vrai Home Assistant.
 */
class HaSession {
    interface Reply {
        void ok(Object result);

        void error(String code, String message);
    }

    interface Events {
        void event(JSONObject event);
    }

    /** Le jeton est refusé : inutile de réessayer. */
    static final class AuthException extends IOException {
        AuthException(String message) {
            super(message);
        }
    }

    private static final int CONNECT_TIMEOUT = 8000;
    /** Home Assistant envoie un ping toutes les 55 s : au-delà, la ligne est morte. */
    private static final int READ_TIMEOUT = 130000;
    private static final int MAX_MESSAGE = 32 * 1024 * 1024;

    private final String baseUrl;
    private final String token;
    private final SecureRandom random = new SecureRandom();
    private final Map<Integer, Reply> replies = new HashMap<>();
    private final Map<Integer, Events> events = new HashMap<>();
    private volatile Socket socket;
    /** La connexion TCP sous le chiffrement. */
    private volatile Socket raw;
    private volatile boolean closed;
    private DataInputStream in;
    private OutputStream out;
    private int lastId;

    HaSession(String baseUrl, String token) {
        this.baseUrl = baseUrl;
        this.token = token;
    }

    /** Appelée à chaque message reçu, avant son traitement. */
    protected void onFrame() {}

    // Connexion -----------------------------------------------------------

    void open() throws IOException {
        URL url = new URL(baseUrl);
        boolean tls = "https".equalsIgnoreCase(url.getProtocol());
        int port = url.getPort() > 0 ? url.getPort() : tls ? 443 : 80;
        Socket plain = connect(url.getHost(), port);
        raw = plain;
        socket = plain;
        if (closed) throw new IOException("fermé");
        plain.setTcpNoDelay(true);
        plain.setKeepAlive(true);
        plain.setSoTimeout(15000);
        if (tls) {
            SSLSocket ssl =
                    (SSLSocket)
                            ((SSLSocketFactory) SSLSocketFactory.getDefault())
                                    .createSocket(plain, url.getHost(), port, true);
            verifyHost(ssl);
            ssl.startHandshake();
            socket = ssl;
        }
        in = new DataInputStream(new BufferedInputStream(socket.getInputStream(), 16384));
        out = socket.getOutputStream();
        upgrade(url, port, tls);
        try {
            authenticate();
        } catch (JSONException err) {
            throw new IOException("Réponse inattendue du serveur", err);
        }
        socket.setSoTimeout(READ_TIMEOUT);
    }

    private static Socket connect(String host, int port) throws IOException {
        IOException last = null;
        for (InetAddress address : InetAddress.getAllByName(host)) {
            Socket candidate = new Socket();
            try {
                candidate.connect(new InetSocketAddress(address, port), CONNECT_TIMEOUT);
                return candidate;
            } catch (IOException err) {
                last = err;
                candidate.close();
            }
        }
        throw last != null ? last : new IOException("Adresse introuvable");
    }

    /** Vérifie le nom du certificat (méthode publique depuis Android 7). */
    private static void verifyHost(SSLSocket ssl) throws IOException {
        SSLParameters params = ssl.getSSLParameters();
        try {
            SSLParameters.class
                    .getMethod("setEndpointIdentificationAlgorithm", String.class)
                    .invoke(params, "HTTPS");
        } catch (ReflectiveOperationException err) {
            throw new IOException("Vérification du certificat impossible", err);
        }
        ssl.setSSLParameters(params);
    }

    private void upgrade(URL url, int port, boolean tls) throws IOException {
        byte[] nonce = new byte[16];
        random.nextBytes(nonce);
        String host = url.getHost() + (port == (tls ? 443 : 80) ? "" : ":" + port);
        out.write(
                ("GET /api/websocket HTTP/1.1\r\nHost: " + host
                                + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: "
                                + B64.encode(nonce)
                                + "\r\nSec-WebSocket-Version: 13\r\nUser-Agent: AppelMaison\r\n\r\n")
                        .getBytes("UTF-8"));
        out.flush();
        String status = readLine();
        String line;
        while (!(line = readLine()).isEmpty()) {
            // Les en-têtes n'apportent rien de plus.
        }
        if (!status.contains(" 101")) throw new IOException("Réponse du serveur : " + status);
    }

    private String readLine() throws IOException {
        StringBuilder line = new StringBuilder();
        int c;
        while ((c = in.read()) != '\n') {
            if (c < 0) throw new EOFException("Connexion coupée");
            if (line.length() > 8192) throw new IOException("Réponse trop longue");
            if (c != '\r') line.append((char) c);
        }
        return line.toString();
    }

    private void authenticate() throws IOException, JSONException {
        JSONObject hello = new JSONObject(readMessage());
        if (!"auth_required".equals(hello.optString("type"))) throw new IOException("Ce serveur n'est pas Home Assistant");
        write(1, new JSONObject().put("type", "auth").put("access_token", token).toString().getBytes("UTF-8"));
        JSONObject answer = new JSONObject(readMessage());
        if ("auth_invalid".equals(answer.optString("type"))) throw new AuthException("Accès refusé");
        if (!"auth_ok".equals(answer.optString("type"))) throw new IOException("Authentification impossible");
    }

    // Commandes -----------------------------------------------------------

    /** Envoie une commande ; rend son numéro (utile pour se désabonner). */
    int send(JSONObject command, Reply reply, Events listener) throws IOException {
        synchronized (this) {
            int id = ++lastId;
            try {
                JSONObject numbered = new JSONObject(command.toString()).put("id", id);
                if (reply != null) replies.put(id, reply);
                if (listener != null) events.put(id, listener);
                write(1, numbered.toString().getBytes("UTF-8"));
            } catch (JSONException err) {
                throw new IOException(err);
            } catch (IOException err) {
                replies.remove(id);
                events.remove(id);
                throw err;
            }
            return id;
        }
    }

    void unsubscribe(int id) {
        synchronized (this) {
            if (events.remove(id) == null) return;
        }
        try {
            send(new JSONObject().put("type", "unsubscribe_events").put("subscription", id), null, null);
        } catch (IOException | JSONException ignored) {
            // La connexion est morte : l'abonnement aussi.
        }
    }

    /** Lit les messages jusqu'à la fin de la connexion. */
    void readLoop() throws IOException {
        try {
            while (!closed) {
                String text = readMessage();
                onFrame();
                handle(text);
            }
        } finally {
            close();
            Map<Integer, Reply> pending;
            synchronized (this) {
                pending = new HashMap<>(replies);
                replies.clear();
                events.clear();
            }
            for (Reply reply : pending.values()) reply.error("disconnected", "Connexion perdue");
        }
    }

    private void handle(String text) {
        JSONObject message;
        try {
            message = new JSONObject(text);
        } catch (JSONException err) {
            return;
        }
        int id = message.optInt("id");
        if ("event".equals(message.optString("type"))) {
            Events listener;
            synchronized (this) {
                listener = events.get(id);
            }
            JSONObject event = message.optJSONObject("event");
            if (listener != null && event != null) listener.event(event);
        } else if ("result".equals(message.optString("type"))) {
            Reply reply;
            boolean ok = message.optBoolean("success");
            synchronized (this) {
                reply = replies.remove(id);
                if (!ok) events.remove(id);
            }
            if (reply == null) return;
            if (ok) {
                reply.ok(message.isNull("result") ? null : message.opt("result"));
            } else {
                JSONObject error = message.optJSONObject("error");
                if (error == null) error = new JSONObject();
                reply.error(error.optString("code"), error.optString("message"));
            }
        }
    }

    void close() {
        closed = true;
        // D'abord la ligne : fermer une session chiffrée attendrait l'autre bout,
        // peut-être injoignable. Cela réveille aussi la lecture en cours.
        Socket line = raw;
        if (line != null) {
            try {
                line.shutdownInput();
                line.shutdownOutput();
            } catch (IOException ignored) {
                // Déjà coupée.
            }
        }
        Socket current = socket;
        if (current != null) {
            try {
                current.close();
            } catch (IOException ignored) {
                // Déjà fermé.
            }
        }
    }

    // Trames --------------------------------------------------------------

    private String readMessage() throws IOException {
        ByteArrayOutputStream message = new ByteArrayOutputStream();
        while (true) {
            int first = in.readUnsignedByte();
            int second = in.readUnsignedByte();
            long length = second & 127;
            if (length == 126) length = in.readUnsignedShort();
            else if (length == 127) length = in.readLong();
            if (length < 0 || length + message.size() > MAX_MESSAGE) throw new IOException("Message trop grand");
            byte[] mask = null;
            if ((second & 128) != 0) {
                mask = new byte[4];
                in.readFully(mask);
            }
            byte[] data = new byte[(int) length];
            in.readFully(data);
            if (mask != null) for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
            int opcode = first & 15;
            if (opcode == 8) throw new EOFException("Fermé par Home Assistant");
            if (opcode == 9) {
                onFrame();
                write(10, data);
            } else if (opcode <= 2) {
                message.write(data);
                if ((first & 128) != 0) return message.toString("UTF-8");
            }
        }
    }

    private synchronized void write(int opcode, byte[] data) throws IOException {
        if (closed) throw new IOException("Connexion fermée");
        ByteArrayOutputStream frame = new ByteArrayOutputStream(data.length + 14);
        frame.write(128 | opcode);
        if (data.length < 126) {
            frame.write(128 | data.length);
        } else if (data.length < 65536) {
            frame.write(128 | 126);
            frame.write(data.length >> 8);
            frame.write(data.length);
        } else {
            frame.write(128 | 127);
            for (int shift = 56; shift >= 0; shift -= 8) frame.write((int) ((long) data.length >> shift));
        }
        byte[] mask = new byte[4];
        random.nextBytes(mask);
        frame.write(mask, 0, 4);
        for (int i = 0; i < data.length; i++) frame.write(data[i] ^ mask[i & 3]);
        out.write(frame.toByteArray());
        out.flush();
    }
}

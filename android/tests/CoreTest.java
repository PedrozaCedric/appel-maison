package ch.appelmaison.app;

import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/** Un téléphone simulé : association, inscription, sonnerie, réponse, bouton. */
public final class CoreTest {
    private static final LinkedBlockingQueue<Object[]> QUEUE = new LinkedBlockingQueue<>();

    private static HaSession.Reply reply(final String name) {
        return new HaSession.Reply() {
            @Override
            public void ok(Object result) {
                QUEUE.add(new Object[] {name, result});
            }

            @Override
            public void error(String code, String message) {
                QUEUE.add(new Object[] {name, new RuntimeException(code + ": " + message)});
            }
        };
    }

    private static Object wait(String name) throws Exception {
        while (true) {
            Object[] item = QUEUE.poll(10, TimeUnit.SECONDS);
            if (item == null) throw new Exception("rien reçu pour " + name);
            if (!item[0].equals(name)) continue;
            if (item[1] instanceof Exception) throw (Exception) item[1];
            return item[1];
        }
    }

    public static void main(String[] args) throws Exception {
        for (int n = 0; n < 200; n++) {
            byte[] data = new byte[n];
            new java.util.Random(n).nextBytes(data);
            String text = B64.encode(data);
            if (!text.equals(java.util.Base64.getEncoder().encodeToString(data))) throw new Exception("encode");
            if (!java.util.Arrays.equals(data, B64.decode(text))) throw new Exception("decode");
        }
        Pairing pairing = Pairing.parse(args[0]);
        final String token = pairing.exchange("Téléphone de test");
        final String key = Crypto.newKey();
        String device = Crypto.newId();
        final HaSession session = new HaSession(pairing.url, token);
        session.open();
        Thread reader =
                new Thread() {
                    @Override
                    public void run() {
                        try {
                            session.readLoop();
                        } catch (Exception err) {
                            QUEUE.add(new Object[] {"closed", String.valueOf(err)});
                        }
                    }
                };
        reader.setDaemon(true);
        reader.start();
        session.send(
                new JSONObject()
                        .put("type", "appel_maison/register_device")
                        .put("device_id", device)
                        .put("name", "Téléphone")
                        .put("platform", "android")
                        .put("app_version", "1.0.0")
                        .put("encryption_key", key),
                reply("register"),
                null);
        wait("register");
        session.send(
                new JSONObject().put("type", "appel_maison/subscribe_pushes").put("device_id", device),
                reply("subscribe"),
                new HaSession.Events() {
                    @Override
                    public void event(JSONObject event) {
                        QUEUE.add(new Object[] {"push", event});
                    }
                });
        wait("subscribe");
        System.out.println("READY");
        System.out.flush();
        JSONObject push = (JSONObject) wait("push");
        JSONObject incoming = Crypto.decrypt(key, push.getString("kind"), push.getString("payload"));
        String callId = incoming.getString("call_id");
        for (String command : new String[] {"get_call", "answer"}) {
            session.send(
                    new JSONObject()
                            .put("type", "appel_maison/" + command)
                            .put("device_id", device)
                            .put("call_id", callId),
                    reply(command),
                    null);
            JSONObject call = (JSONObject) wait(command);
            System.out.println(command + " " + call.getString("state"));
        }
        session.send(
                new JSONObject()
                        .put("type", "appel_maison/run_action")
                        .put("device_id", device)
                        .put("call_id", callId)
                        .put("action_id", args[1]),
                reply("run_action"),
                null);
        wait("run_action");
        System.out.println("ACTION");
        System.out.flush();
        // L'intégration est rechargée : l'app doit l'apprendre.
        while (true) {
            push = (JSONObject) wait("push");
            if (push.getString("kind").equals("channel_closed")) break;
        }
        System.out.println("CLOSED");
        session.close();
    }
}

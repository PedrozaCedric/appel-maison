import com.android.aapt.Resources.XmlAttribute;
import com.android.aapt.Resources.XmlElement;
import com.android.aapt.Resources.XmlNode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * aapt2 d'Ubuntu ne connaît pas encore le type de service « specialUse »
 * (Android 14) : build.sh écrit « dataSync », remplacé ici par la vraie valeur.
 */
public final class PatchManifest {
    private static final int FOREGROUND_SERVICE_TYPE = 0x01010599;
    private static final int SPECIAL_USE = 0x40000000;
    private static int changed;

    public static void main(String[] args) throws Exception {
        Path file = Paths.get(args[0]);
        XmlNode root = patch(XmlNode.parseFrom(Files.readAllBytes(file)));
        if (changed != 1) throw new IllegalStateException("services modifiés : " + changed);
        Files.write(file, root.toByteArray());
    }

    private static XmlNode patch(XmlNode node) {
        if (!node.hasElement()) return node;
        XmlElement.Builder element = node.getElement().toBuilder();
        for (XmlAttribute.Builder attribute : element.getAttributeBuilderList()) {
            if (attribute.getResourceId() != FOREGROUND_SERVICE_TYPE) continue;
            attribute.setValue("specialUse");
            attribute.getCompiledItemBuilder().getPrimBuilder().setIntHexadecimalValue(SPECIAL_USE);
            changed++;
        }
        for (int i = 0; i < element.getChildCount(); i++) element.setChild(i, patch(element.getChild(i)));
        return node.toBuilder().setElement(element).build();
    }
}

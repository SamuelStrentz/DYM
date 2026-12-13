package fr.dym.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Ouvre un dossier du stockage interne (ex. « Documents/DYM ») dans le gestionnaire de fichiers d'Android.
 */
@CapacitorPlugin(name = "FolderOpener")
public class FolderOpenerPlugin extends Plugin {

    private static final String AUTHORITY = "com.android.externalstorage.documents";

    @PluginMethod
    public void open(PluginCall call) {
        String path = call.getString("path", "Documents");
        Uri folder = DocumentsContract.buildDocumentUri(AUTHORITY, "primary:" + path);

        // 1. Le dossier lui-même (application Fichiers d'Android et la plupart des gestionnaires).
        if (tryStart(viewIntent(folder, DocumentsContract.Document.MIME_TYPE_DIR))) {
            call.resolve();
            return;
        }
        // 2. Variante comprise par certains gestionnaires (Samsung, Xiaomi…).
        if (tryStart(viewIntent(folder, "resource/folder"))) {
            call.resolve();
            return;
        }
        // 3. À défaut, la racine du stockage interne.
        Uri root = DocumentsContract.buildRootUri(AUTHORITY, "primary");
        if (tryStart(viewIntent(root, DocumentsContract.Root.MIME_TYPE_ITEM))) {
            call.resolve();
            return;
        }
        call.reject("Aucun gestionnaire de fichiers trouvé");
    }

    private Intent viewIntent(Uri uri, String type) {
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, type);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        return intent;
    }

    private boolean tryStart(Intent intent) {
        try {
            getActivity().startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }
}

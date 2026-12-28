package pe.jcbconecta.jcb_conecta

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.PersistableBundle
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "jcb_conecta/portapapeles").setMethodCallHandler { llamada, respuesta ->
            if (llamada.method != "copiarPrivado") return@setMethodCallHandler respuesta.notImplemented()
            // Android 13 y posteriores ocultan el texto marcado como sensible; los anteriores ignoran la marca.
            val dato = ClipData.newPlainText("JCB CONECTA", llamada.arguments as String)
            dato.description.extras = PersistableBundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) }
            (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(dato)
            respuesta.success(null)
        }
    }
}

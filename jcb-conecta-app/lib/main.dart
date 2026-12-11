import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'core/config.dart';
import 'core/tema.dart';
import 'estado/auth.dart';
import 'estado/push.dart';
import 'rutas.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('es');
  runApp(const ProviderScope(child: AppJcb()));
}

class AppJcb extends ConsumerWidget {
  const AppJcb({super.key, this.fuenteArchivo = true});
  final bool fuenteArchivo;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    ref.watch(pushProvider); // APP-7: notificaciones push
    // Cualquier toque cuenta como actividad para el cierre de sesión por inactividad.
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) => ref.read(sesionProvider.notifier).marcarActividad(),
      child: MaterialApp.router(
        title: Config.nombreApp,
        debugShowCheckedModeBanner: false,
        scaffoldMessengerKey: ref.watch(mensajeroProvider),
        theme: temaJcb(fuenteArchivo: fuenteArchivo),
        routerConfig: router,
        locale: const Locale('es'),
        supportedLocales: const [Locale('es')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
      ),
    );
  }
}

import 'package:flutter/material.dart';

/// Paleta de la marca JCB (la misma de la web, src/index.css).
class Colores {
  static const noche = Color(0xFF1B2430); // primario y menú
  static const nocheClaro = Color(0xFF263344);
  static const nocheTexto = Color(0xFFCAD0D8); // texto sobre azul noche
  static const dorado = Color(0xFFB88F51); // acento
  static const doradoTexto = Color(0xFF916F3B); // dorado legible sobre blanco
  static const fondo = Color(0xFFF4F6F8);
  static const superficie = Colors.white;
  static const superficieAlt = Color(0xFFEDEFF3);
  static const borde = Color(0xFFD9DDE3);
  static const texto = Color(0xFF1B222D);
  static const textoSuave = Color(0xFF5C6570);
  static const exito = Color(0xFF1F7A4D);
  static const exitoFondo = Color(0xFFE3F4EA);
  static const aviso = Color(0xFF9A6700);
  static const avisoFondo = Color(0xFFFDF3D8);
  static const peligro = Color(0xFFB42318);
  static const peligroFondo = Color(0xFFFDE8E6);
  static const info = Color(0xFF1D4F91);
  static const infoFondo = Color(0xFFE3EDFA);
}

/// fuenteArchivo: la tipografía de la marca (Archivo), incluida en la app (assets/fuentes). Las pruebas la desactivan.
ThemeData temaJcb({bool fuenteArchivo = true}) {
  final base = ThemeData(useMaterial3: true, brightness: Brightness.light);
  final textos = base.textTheme.apply(fontFamily: fuenteArchivo ? 'Archivo' : null, bodyColor: Colores.texto, displayColor: Colores.texto);
  final esquema = ColorScheme.fromSeed(seedColor: Colores.noche, brightness: Brightness.light).copyWith(
    primary: Colores.noche,
    onPrimary: Colors.white,
    secondary: Colores.dorado,
    onSecondary: Colores.noche,
    surface: Colores.superficie,
    onSurface: Colores.texto,
    error: Colores.peligro,
    outline: Colores.borde,
  );
  // Aspecto de app (APP-9): barra superior del color del fondo con el título grande, superficies redondeadas sin borde,
  // campos rellenos, botones altos y hojas inferiores con esquinas amplias.
  final redondo = BorderRadius.circular(16);
  final campo = OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none);
  return base.copyWith(
    colorScheme: esquema,
    scaffoldBackgroundColor: Colores.fondo,
    textTheme: textos,
    appBarTheme: AppBarTheme(
      backgroundColor: Colores.fondo,
      foregroundColor: Colores.texto,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      // Título chico junto a la flecha atrás (formularios y pantallas internas). Las pestañas principales
      // usan el grande desde Pantalla.
      toolbarHeight: 64,
      titleTextStyle: textos.titleLarge?.copyWith(fontWeight: FontWeight.w700, fontSize: 18, letterSpacing: 0, color: Colores.texto),
    ),
    cardTheme: CardThemeData(
      color: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: redondo),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Colores.noche,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 52),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: textos.labelLarge?.copyWith(fontWeight: FontWeight.w600, fontSize: 15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Colores.texto,
        backgroundColor: Colores.superficie,
        minimumSize: const Size(48, 48),
        side: const BorderSide(color: Colores.borde),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(foregroundColor: Colores.doradoTexto, textStyle: textos.labelLarge?.copyWith(fontWeight: FontWeight.w600))),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: Colores.noche,
      foregroundColor: Colors.white,
      elevation: 3,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colores.superficieAlt,
      border: campo,
      enabledBorder: campo,
      focusedBorder: campo.copyWith(borderSide: const BorderSide(color: Colores.dorado, width: 2)),
      errorBorder: campo.copyWith(borderSide: const BorderSide(color: Colores.peligro)),
      focusedErrorBorder: campo.copyWith(borderSide: const BorderSide(color: Colores.peligro, width: 2)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      // E39: los errores y ayudas largos bajan de línea en vez de cortarse.
      errorMaxLines: 3,
      helperMaxLines: 3,
    ),
    // E43: un interruptor apagado pero disponible se distingue de uno deshabilitado (borde y botón gris firme).
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((e) => e.contains(WidgetState.selected)
          ? Colors.white
          : e.contains(WidgetState.disabled)
              ? Colores.borde
              : Colores.textoSuave),
      trackColor: WidgetStateProperty.resolveWith((e) => e.contains(WidgetState.selected)
          ? (e.contains(WidgetState.disabled) ? Colores.noche.withValues(alpha: 0.3) : Colores.noche)
          : e.contains(WidgetState.disabled)
              ? Colores.superficieAlt
              : Colores.superficie),
      trackOutlineColor: WidgetStateProperty.resolveWith((e) => e.contains(WidgetState.selected)
          ? Colors.transparent
          : e.contains(WidgetState.disabled)
              ? Colores.superficieAlt
              : Colores.textoSuave),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colores.superficie,
      selectedColor: Colores.noche,
      side: BorderSide.none,
      shape: const StadiumBorder(),
      labelStyle: textos.labelLarge?.copyWith(fontWeight: FontWeight.w500),
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
    ),
    listTileTheme: const ListTileThemeData(contentPadding: EdgeInsets.symmetric(horizontal: 16), minVerticalPadding: 10),
    tabBarTheme: TabBarThemeData(
      labelColor: Colores.noche,
      unselectedLabelColor: Colores.textoSuave,
      indicatorColor: Colores.dorado,
      indicatorSize: TabBarIndicatorSize.label,
      dividerColor: Colors.transparent,
      labelStyle: textos.titleSmall?.copyWith(fontWeight: FontWeight.w600),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      height: 70,
      elevation: 3,
      shadowColor: Colors.black26,
      indicatorColor: Colores.dorado.withValues(alpha: 0.22),
      labelTextStyle: WidgetStatePropertyAll(textos.labelSmall?.copyWith(fontWeight: FontWeight.w600)),
    ),
    dividerTheme: const DividerThemeData(color: Colores.borde, space: 1),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: Colores.noche,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Colores.dorado),
  );
}

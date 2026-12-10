import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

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

/// fuenteArchivo: la tipografía de la marca (Archivo). Las pruebas la desactivan porque no tienen red.
ThemeData temaJcb({bool fuenteArchivo = true}) {
  final base = ThemeData(useMaterial3: true, brightness: Brightness.light);
  final textos = (fuenteArchivo ? GoogleFonts.archivoTextTheme(base.textTheme) : base.textTheme)
      .apply(bodyColor: Colores.texto, displayColor: Colores.texto);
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
  return base.copyWith(
    colorScheme: esquema,
    scaffoldBackgroundColor: Colores.fondo,
    textTheme: textos,
    appBarTheme: AppBarTheme(
      backgroundColor: Colores.superficie,
      foregroundColor: Colores.texto,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      titleTextStyle: textos.titleMedium?.copyWith(fontWeight: FontWeight.w600),
    ),
    cardTheme: const CardThemeData(
      color: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(8)), side: BorderSide(color: Colores.borde)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Colores.noche,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
        textStyle: textos.labelLarge?.copyWith(fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Colores.texto,
        minimumSize: const Size(48, 44),
        side: const BorderSide(color: Colores.borde),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colores.superficie,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: Colores.borde)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: Colores.borde)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(6), borderSide: const BorderSide(color: Colores.dorado, width: 2)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colores.superficie,
      surfaceTintColor: Colors.transparent,
      indicatorColor: Colores.dorado.withValues(alpha: 0.22),
      labelTextStyle: WidgetStatePropertyAll(textos.labelSmall?.copyWith(fontWeight: FontWeight.w500)),
    ),
    dividerTheme: const DividerThemeData(color: Colores.borde, space: 1),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

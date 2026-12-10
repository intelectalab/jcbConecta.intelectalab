/// Direcciones de la app. Se fijan al compilar:
///   flutter build apk --dart-define=API_URL=https://.../api --dart-define=WEB_URL=https://...
/// Mientras no exista servidor de producción (P-66), apuntan al servidor de desarrollo.
class Config {
  static const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'https://conecta-peru.intelectalab.com/api');
  static const webUrl = String.fromEnvironment('WEB_URL', defaultValue: 'https://conecta-peru.intelectalab.com');
  static const nombreApp = 'JCB CONECTA';
}

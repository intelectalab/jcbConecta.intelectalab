import 'package:flutter/material.dart';

import '../core/config.dart';

/// Logo de JCB (blanco con el triángulo dorado): va sobre fondo azul noche.
class LogoJcb extends StatelessWidget {
  const LogoJcb({super.key, this.alto = 40});
  final double alto;

  @override
  Widget build(BuildContext context) => Image.asset('assets/marca/logo-jcb.png', height: alto, semanticLabel: Config.nombreApp);
}

<?php

use App\Http\Controllers\API\AlmacenController;
use App\Http\Controllers\API\AnticipoController;
use App\Http\Controllers\API\ArchivoController;
use App\Http\Controllers\API\AsistenteController;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\BitacoraController;
use App\Http\Controllers\API\BusquedaController;
use App\Http\Controllers\API\CarritoController;
use App\Http\Controllers\API\CasoController;
use App\Http\Controllers\API\CatalogoAdminController;
use App\Http\Controllers\API\CatalogoController;
use App\Http\Controllers\API\ChatController;
use App\Http\Controllers\API\ChatRevisionController;
use App\Http\Controllers\API\CobroController;
use App\Http\Controllers\API\CompradorController;
use App\Http\Controllers\API\ConfiguracionController;
use App\Http\Controllers\API\CotizacionController;
use App\Http\Controllers\API\CuentaComercialController;
use App\Http\Controllers\API\CuentaController;
use App\Http\Controllers\API\EmpresaController;
use App\Http\Controllers\API\EnlacePagoController;
use App\Http\Controllers\API\EnvioController;
use App\Http\Controllers\API\EquipoController;
use App\Http\Controllers\API\EvaluacionController;
use App\Http\Controllers\API\ExportacionController;
use App\Http\Controllers\API\FabricanteController;
use App\Http\Controllers\API\FeriadoController;
use App\Http\Controllers\API\MediaController;
use App\Http\Controllers\API\MembresiaController;
use App\Http\Controllers\API\MenuController;
use App\Http\Controllers\API\MiEmpresaController;
use App\Http\Controllers\API\MiPublicidadController;
use App\Http\Controllers\API\MisProductosController;
use App\Http\Controllers\API\MuestraController;
use App\Http\Controllers\API\NotificacionController;
use App\Http\Controllers\API\OrdenController;
use App\Http\Controllers\API\PagoFabricanteController;
use App\Http\Controllers\API\PanelController;
use App\Http\Controllers\API\PapeleraController;
use App\Http\Controllers\API\PlanificacionController;
use App\Http\Controllers\API\PublicidadController;
use App\Http\Controllers\API\PuntoControlController;
use App\Http\Controllers\API\RecepcionController;
use App\Http\Controllers\API\RecomendacionesController;
use App\Http\Controllers\API\ReferidoController;
use App\Http\Controllers\API\RegistroController;
use App\Http\Controllers\API\SeguimientoController;
use App\Http\Controllers\API\SoporteController;
use App\Http\Controllers\API\TradingController;
use App\Http\Controllers\API\TramoExportacionController;
use App\Http\Controllers\API\TributoController;
use App\Http\Controllers\API\VerComoController;
use App\Http\Controllers\API\WhatsappController;
use Illuminate\Support\Facades\Route;

/*
| Toda ruta debe tener nombre y estar declarada en config/permisos_rutas.php.
| El middleware "permiso" aplica esa tabla; el test RutasDeclaradasTest lo verifica.
*/

// Públicas
Route::middleware(['permiso'])->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login')->name('auth.login');
    Route::middleware('throttle:publica')->group(function () {
        Route::post('auth/recuperar', [AuthController::class, 'recuperar'])->name('auth.recuperar');
        Route::post('auth/restablecer', [AuthController::class, 'restablecer'])->name('auth.restablecer');
        Route::get('registro/opciones', [RegistroController::class, 'opciones'])->name('registro.opciones');
        Route::get('registro/invitacion/{token}', [RegistroController::class, 'invitacion'])->name('registro.invitacion');
        Route::post('registro', [RegistroController::class, 'store'])->name('registro.store');
        // D-37 (V10): pagar la membresía con un enlace temporal, sin sesión.
        Route::get('pagar/{token}', [EnlacePagoController::class, 'show'])->where('token', '[A-Za-z0-9]{48}')->name('pagar.show');
        Route::post('pagar/{token}', [EnlacePagoController::class, 'pagar'])->where('token', '[A-Za-z0-9]{48}')->name('pagar.store');
        Route::get('publico/privacidad', [CuentaController::class, 'privacidadPublica'])->name('publico.privacidad');
    });
    Route::middleware('throttle:formatos')->group(function () {
        Route::get('registro/carta-responsabilidad', [RegistroController::class, 'plantilla'])->name('registro.carta'); // dirección anterior
        Route::get('registro/plantillas/{clave}', [RegistroController::class, 'plantilla'])->where('clave', '[a-z_]+')->name('registro.plantilla');
        Route::get('registro/terminos', [RegistroController::class, 'terminos'])->name('registro.terminos');
        Route::post('registro/carta', [RegistroController::class, 'carta'])->name('registro.carta.llena');
    });
});

// Fotos y videos de productos: URL firmada y temporal que la API entrega a quien puede ver el producto.
Route::middleware(['signed', 'permiso'])->group(function () {
    Route::get('media/imagenes/{imagen}', [MediaController::class, 'imagen'])->whereNumber('imagen')->name('media.imagen');
    Route::get('media/videos/{producto}', [MediaController::class, 'video'])->whereNumber('producto')->name('media.video');
    Route::get('media/evidencias/{evidencia}', [MediaController::class, 'evidencia'])->whereNumber('evidencia')->name('media.evidencia');
});

// Segundo paso del ingreso (solo con token temporal)
Route::middleware(['auth:sanctum', 'ability:dos-pasos', 'throttle:publica', 'permiso'])
    ->post('auth/dos-pasos', [AuthController::class, 'dosPasos'])->name('auth.dos-pasos');

// Autenticadas
Route::middleware(['auth:sanctum', 'ability:acceso', 'sesion', 'ver-como', 'permiso'])->group(function () {
    // V5: ver la plataforma como otro usuario (administrador, solo de consulta)
    Route::get('ver-como', [VerComoController::class, 'index'])->name('ver-como.index');
    Route::post('ver-como/terminar', [VerComoController::class, 'terminar'])->name('ver-como.terminar');
    Route::post('ver-como/{usuario}', [VerComoController::class, 'iniciar'])->whereNumber('usuario')->name('ver-como.iniciar');
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('auth/yo', [AuthController::class, 'yo'])->name('auth.yo');
    Route::get('menu', [MenuController::class, 'index'])->name('menu');

    Route::get('notificaciones', [NotificacionController::class, 'index'])->name('notificaciones.index');
    Route::post('notificaciones/leer-todas', [NotificacionController::class, 'leerTodas'])->name('notificaciones.leer-todas');
    Route::post('notificaciones/dispositivo', [NotificacionController::class, 'registrarDispositivo'])->name('notificaciones.dispositivo');

    Route::prefix('cuenta')->name('cuenta.')->group(function () {
        Route::put('perfil', [CuentaController::class, 'actualizarPerfil'])->name('perfil');
        Route::get('preferencias', [CuentaController::class, 'preferencias'])->name('preferencias');
        Route::put('preferencias', [CuentaController::class, 'guardarPreferencias'])->name('preferencias.guardar');
        Route::get('whatsapp', [CuentaController::class, 'whatsapp'])->name('whatsapp');
        Route::put('whatsapp', [CuentaController::class, 'aceptarWhatsapp'])->name('whatsapp.aceptar');
        Route::delete('whatsapp', [CuentaController::class, 'retirarWhatsapp'])->name('whatsapp.retirar');
        Route::put('password', [CuentaController::class, 'cambiarPassword'])->name('password');
        Route::get('sesiones', [CuentaController::class, 'sesiones'])->name('sesiones');
        Route::delete('sesiones/{id}', [CuentaController::class, 'cerrarSesion'])->whereNumber('id')->name('sesiones.cerrar');
        Route::post('dos-pasos', [CuentaController::class, 'iniciarDosPasos'])->name('dos-pasos.iniciar');
        Route::post('dos-pasos/confirmar', [CuentaController::class, 'confirmarDosPasos'])->name('dos-pasos.confirmar');
        Route::delete('dos-pasos', [CuentaController::class, 'desactivarDosPasos'])->name('dos-pasos.desactivar');
        Route::get('privacidad', [CuentaController::class, 'privacidad'])->name('privacidad');
        Route::post('privacidad', [CuentaController::class, 'aceptarPrivacidad'])->name('privacidad.aceptar');
        Route::get('eliminar', [CuentaController::class, 'estadoEliminacion'])->name('eliminar.estado');
        Route::delete('/', [CuentaController::class, 'eliminar'])->middleware('throttle:publica')->name('eliminar');
    });

    Route::prefix('equipo')->name('equipo.')->group(function () {
        Route::get('/', [EquipoController::class, 'index'])->name('index');
        Route::post('/', [EquipoController::class, 'store'])->name('store');
        Route::patch('{usuario}', [EquipoController::class, 'update'])->whereNumber('usuario')->name('update');
        Route::post('{usuario}/reenviar-acceso', [EquipoController::class, 'reenviarAcceso'])->whereNumber('usuario')->name('reenviar-acceso');
        Route::get('permisos', [EquipoController::class, 'permisos'])->name('permisos');
        Route::put('permisos', [EquipoController::class, 'guardarPermiso'])->name('permisos.guardar');
    });

    Route::get('bitacora', [BitacoraController::class, 'index'])->name('bitacora.index');

    Route::get('configuracion', [ConfiguracionController::class, 'index'])->name('configuracion.index');
    Route::put('configuracion', [ConfiguracionController::class, 'update'])->name('configuracion.update');
    Route::get('feriados', [FeriadoController::class, 'index'])->name('feriados.index');
    Route::post('feriados', [FeriadoController::class, 'store'])->name('feriados.store');
    Route::delete('feriados/{id}', [FeriadoController::class, 'destroy'])->whereNumber('id')->name('feriados.destroy');
    // D-36 (V9): impuestos de Perú y Venezuela
    Route::get('tributos', [TributoController::class, 'index'])->name('tributos.index');
    Route::post('tributos', [TributoController::class, 'store'])->name('tributos.store');
    Route::put('tributos/{id}', [TributoController::class, 'update'])->whereNumber('id')->name('tributos.update');
    Route::get('puntos-control', [PuntoControlController::class, 'index'])->name('puntos-control.index');
    Route::post('puntos-control', [PuntoControlController::class, 'store'])->name('puntos-control.store');
    Route::patch('puntos-control/{id}', [PuntoControlController::class, 'update'])->whereNumber('id')->name('puntos-control.update');
    Route::get('tramos-exportacion', [TramoExportacionController::class, 'index'])->name('tramos-exportacion.index');
    Route::post('tramos-exportacion', [TramoExportacionController::class, 'store'])->name('tramos-exportacion.store');
    Route::patch('tramos-exportacion/{id}', [TramoExportacionController::class, 'update'])->whereNumber('id')->name('tramos-exportacion.update');

    Route::get('papelera', [PapeleraController::class, 'entidades'])->name('papelera.entidades');
    Route::get('papelera/{entidad}', [PapeleraController::class, 'index'])->name('papelera.index');
    Route::post('papelera/{entidad}/{id}/restaurar', [PapeleraController::class, 'restaurar'])->whereNumber('id')->name('papelera.restaurar');

    // Fabricantes
    Route::get('fabricantes', [FabricanteController::class, 'index'])->name('fabricantes.index');
    Route::post('fabricantes/invitar', [FabricanteController::class, 'invitar'])->name('fabricantes.invitar');
    Route::patch('fabricantes/{fabricante}/estado', [FabricanteController::class, 'estado'])->whereNumber('fabricante')->name('fabricantes.estado');
    Route::patch('fabricantes/{fabricante}/plan', [FabricanteController::class, 'plan'])->whereNumber('fabricante')->name('fabricantes.plan');

    // Evaluación de fabricantes
    Route::prefix('evaluacion')->name('evaluacion.')->whereNumber(['fabricante', 'documento'])->group(function () {
        Route::get('/', [EvaluacionController::class, 'index'])->name('index');
        Route::get('{fabricante}', [EvaluacionController::class, 'show'])->name('show');
        Route::patch('{fabricante}/documentos/{documento}', [EvaluacionController::class, 'documento'])->name('documento');
        Route::put('{fabricante}/puntajes', [EvaluacionController::class, 'puntajes'])->name('puntajes');
        Route::post('{fabricante}/decision', [EvaluacionController::class, 'decision'])->name('decision');
    });

    // Compradores
    Route::prefix('compradores')->name('compradores.')->whereNumber(['comprador', 'documento'])->group(function () {
        Route::get('/', [CompradorController::class, 'index'])->name('index');
        Route::get('{comprador}/documentos', [CompradorController::class, 'documentos'])->name('documentos');
        Route::post('{comprador}/documentos', [CompradorController::class, 'subirDocumento'])->name('documentos.subir');
        Route::patch('{comprador}/documentos/{documento}', [CompradorController::class, 'verificarDocumento'])->name('documentos.verificar');
        Route::patch('{comprador}/estado', [CompradorController::class, 'estado'])->name('estado');
        Route::patch('{comprador}/plan', [CompradorController::class, 'plan'])->name('plan');
    });

    // Membresías (JCB)
    Route::prefix('membresias')->name('membresias.')->group(function () {
        Route::get('planes', [MembresiaController::class, 'planes'])->name('planes');
        Route::put('planes/{plan}', [MembresiaController::class, 'actualizarPlan'])->whereNumber('plan')->name('planes.update');
        // F2-5: cobros por transferencia, cupones y tipo de cambio (D-6 a D-10).
        Route::get('cobros', [MembresiaController::class, 'cobros'])->name('cobros');
        Route::post('cobros/{cobro}/aprobar', [MembresiaController::class, 'aprobarCobro'])->whereNumber('cobro')->name('cobros.aprobar');
        Route::post('cobros/{cobro}/rechazar', [MembresiaController::class, 'rechazarCobro'])->whereNumber('cobro')->name('cobros.rechazar');
        // D-37 (V10): enlace para pagar la membresía fuera de la plataforma.
        Route::get('empresas', [EnlacePagoController::class, 'empresas'])->name('empresas');
        Route::post('enlaces', [EnlacePagoController::class, 'crear'])->name('enlaces');
        Route::get('cupones', [MembresiaController::class, 'cupones'])->name('cupones');
        Route::post('cupones', [MembresiaController::class, 'crearCupon'])->name('cupones.store');
        Route::put('cupones/{cupon}', [MembresiaController::class, 'actualizarCupon'])->whereNumber('cupon')->name('cupones.update');
        Route::delete('cupones/{cupon}', [MembresiaController::class, 'eliminarCupon'])->whereNumber('cupon')->name('cupones.destroy');
        Route::get('tipos-cambio', [MembresiaController::class, 'tiposCambio'])->name('tipos-cambio');
        Route::post('tipos-cambio', [MembresiaController::class, 'registrarTipoCambio'])->name('tipos-cambio.store');
    });

    // Publicidad (JCB, F2-5, P-48)
    Route::prefix('publicidad')->name('publicidad.')->group(function () {
        Route::get('/', [PublicidadController::class, 'index'])->name('index');
        Route::put('espacios/{espacio}', [PublicidadController::class, 'actualizarEspacio'])->whereNumber('espacio')->name('espacios.update');
        Route::post('{contratacion}/aprobar', [PublicidadController::class, 'aprobar'])->whereNumber('contratacion')->name('aprobar');
        Route::post('{contratacion}/rechazar', [PublicidadController::class, 'rechazar'])->whereNumber('contratacion')->name('rechazar');
        Route::patch('{contratacion}/orden', [PublicidadController::class, 'ordenar'])->whereNumber('contratacion')->name('orden');
    });

    // Asistente de ayuda (F2-6): las empresas preguntan desde «Ayuda y soporte»; JCB edita la base.
    Route::prefix('asistente')->name('asistente.')->group(function () {
        Route::get('temas', [AsistenteController::class, 'temas'])->name('temas');
        Route::post('preguntar', [AsistenteController::class, 'preguntar'])->middleware('throttle:60,1')->name('preguntar');
        Route::post('consultas/{consulta}/valorar', [AsistenteController::class, 'valorar'])->whereNumber('consulta')->name('valorar');
        Route::post('consultas/{consulta}/derivar', [AsistenteController::class, 'derivar'])->whereNumber('consulta')->name('derivar');
        Route::get('base', [AsistenteController::class, 'base'])->name('base');
        Route::post('base', [AsistenteController::class, 'crear'])->name('base.store');
        Route::put('base/{conocimiento}', [AsistenteController::class, 'actualizar'])->whereNumber('conocimiento')->name('base.update');
        Route::delete('base/{conocimiento}', [AsistenteController::class, 'eliminar'])->whereNumber('conocimiento')->name('base.destroy');
        Route::post('probar', [AsistenteController::class, 'probar'])->name('probar');
        Route::get('consultas', [AsistenteController::class, 'consultas'])->name('consultas');
    });

    // WhatsApp Business (JCB, F2-6)
    Route::prefix('whatsapp')->name('whatsapp.')->group(function () {
        Route::get('/', [WhatsappController::class, 'index'])->name('index');
        Route::put('plantillas/{plantilla}', [WhatsappController::class, 'actualizar'])->whereNumber('plantilla')->name('plantillas.update');
        Route::post('prueba', [WhatsappController::class, 'prueba'])->middleware('throttle:10,1')->name('prueba');
    });

    // Voucher de un cobro (el controlador verifica que sea de la empresa o que el usuario de JCB tenga el módulo).
    Route::get('cobros/{cobro}/comprobante', [CobroController::class, 'comprobante'])->whereNumber('cobro')->name('cobros.comprobante');

    // Portal de la empresa (comprador o fabricante)
    Route::get('mi-empresa', [MiEmpresaController::class, 'show'])->name('mi-empresa.show');
    Route::put('mi-empresa', [MiEmpresaController::class, 'update'])->name('mi-empresa.update');
    Route::post('mi-empresa/documentos', [MiEmpresaController::class, 'subirDocumento'])->name('mi-empresa.documentos');
    Route::get('mi-empresa/verificacion', [MiEmpresaController::class, 'verificacion'])->name('mi-empresa.verificacion');
    Route::get('mi-empresa/direcciones', [MiEmpresaController::class, 'direcciones'])->name('mi-empresa.direcciones');
    Route::post('mi-empresa/direcciones', [MiEmpresaController::class, 'agregarDireccion'])->name('mi-empresa.direcciones.store');
    Route::patch('mi-empresa/direcciones/{id}/principal', [MiEmpresaController::class, 'hacerPrincipal'])->whereNumber('id')->name('mi-empresa.direcciones.principal');
    Route::get('mi-membresia', [MiEmpresaController::class, 'membresia'])->name('mi-membresia.show');
    Route::post('mi-membresia/calcular', [MiEmpresaController::class, 'calcularMembresia'])->name('mi-membresia.calcular');
    Route::post('mi-membresia/enlace', [EnlacePagoController::class, 'propio'])->name('mi-membresia.enlace');
    Route::post('mi-membresia/pagos', [MiEmpresaController::class, 'pagarMembresia'])->name('mi-membresia.pagar');
    Route::post('mi-membresia/pagos/{cobro}/anular', [MiEmpresaController::class, 'anularCobro'])->whereNumber('cobro')->name('mi-membresia.anular');

    // Mi publicidad (fabricante, F2-5)
    Route::get('mi-publicidad', [MiPublicidadController::class, 'index'])->name('mi-publicidad.index');
    Route::post('mi-publicidad/calcular', [MiPublicidadController::class, 'calcular'])->name('mi-publicidad.calcular');
    Route::post('mi-publicidad', [MiPublicidadController::class, 'solicitar'])->name('mi-publicidad.store');
    Route::post('mi-publicidad/{contratacion}/cancelar', [MiPublicidadController::class, 'cancelar'])->whereNumber('contratacion')->name('mi-publicidad.cancelar');

    // Archivos privados (el controlador verifica el permiso sobre cada archivo)
    Route::get('archivos/documentos/{documento}', [ArchivoController::class, 'documento'])->whereNumber('documento')->name('archivos.documento');

    // Ventana de una empresa: lo que el usuario ya puede ver de ella (D-38)
    Route::get('empresas/{tipo}/{id}', [EmpresaController::class, 'show'])->whereIn('tipo', ['comprador', 'fabricante'])->whereNumber('id')->name('empresas.show');

    // Búsqueda global
    Route::get('buscar', [BusquedaController::class, 'index'])->name('buscar');

    // Mis productos (fabricante)
    Route::prefix('mis-productos')->name('mis-productos.')->whereNumber('id')->group(function () {
        Route::get('/', [MisProductosController::class, 'index'])->name('index');
        Route::post('/', [MisProductosController::class, 'store'])->name('store');
        Route::get('{id}', [MisProductosController::class, 'show'])->name('show');
        Route::post('{id}', [MisProductosController::class, 'update'])->name('update');
        Route::patch('{id}/pausa', [MisProductosController::class, 'pausa'])->name('pausa');
        Route::delete('{id}', [MisProductosController::class, 'destroy'])->name('destroy');
    });

    // Catálogo y videos (JCB)
    Route::get('catalogo-admin', [CatalogoAdminController::class, 'index'])->name('catalogo-admin.index');
    Route::get('catalogo-admin/{producto}', [CatalogoAdminController::class, 'show'])->whereNumber('producto')->name('catalogo-admin.show');
    Route::patch('catalogo-admin/{producto}/moderar', [CatalogoAdminController::class, 'moderar'])->whereNumber('producto')->name('catalogo-admin.moderar');

    // Recomendaciones (JCB)
    Route::get('recomendaciones', [RecomendacionesController::class, 'index'])->name('recomendaciones.index');
    Route::put('recomendaciones', [RecomendacionesController::class, 'update'])->name('recomendaciones.update');

    // Catálogo del comprador
    Route::get('catalogo', [CatalogoController::class, 'index'])->name('catalogo.index');
    Route::get('catalogo/{producto}', [CatalogoController::class, 'show'])->whereNumber('producto')->name('catalogo.producto');
    Route::post('favoritos/{producto}', [CatalogoController::class, 'alternarFavorito'])->whereNumber('producto')->name('favoritos.alternar');
    // Mi carrito (D-35, V7)
    Route::prefix('carrito')->name('carrito.')->whereNumber('id')->group(function () {
        Route::get('/', [CarritoController::class, 'index'])->name('index');
        Route::post('/', [CarritoController::class, 'store'])->name('store');
        Route::post('enviar', [CarritoController::class, 'enviar'])->name('enviar');
        Route::patch('{id}', [CarritoController::class, 'update'])->name('update');
        Route::delete('{id}', [CarritoController::class, 'destroy'])->name('destroy');
    });
    Route::get('favoritos', [CatalogoController::class, 'favoritos'])->name('favoritos.index');
    Route::get('recomendados', [CatalogoController::class, 'recomendados'])->name('recomendados');
    Route::get('fabricantes-verificados', [CatalogoController::class, 'fabricantes'])->name('fabricantes-verificados.index');
    Route::get('fabricantes-verificados/{fabricante}', [CatalogoController::class, 'fabricante'])->whereNumber('fabricante')->name('fabricantes-verificados.show');

    // Cotizaciones (JCB, comprador y fabricante: cada uno ve las suyas)
    Route::prefix('cotizaciones')->name('cotizaciones.')->whereNumber('id')->group(function () {
        Route::get('/', [CotizacionController::class, 'index'])->name('index');
        Route::get('uso', [CotizacionController::class, 'uso'])->name('uso');
        Route::post('/', [CotizacionController::class, 'store'])->name('store');
        Route::get('{id}', [CotizacionController::class, 'show'])->name('show');
        Route::get('{id}/pdf', [CotizacionController::class, 'pdf'])->name('pdf');
        Route::post('{id}/anular', [CotizacionController::class, 'anular'])->name('anular');
        Route::post('{id}/responder', [CotizacionController::class, 'responder'])->name('responder');
        Route::post('{id}/rechazar', [CotizacionController::class, 'rechazar'])->name('rechazar');
        Route::post('{id}/contraoferta', [CotizacionController::class, 'contraoferta'])->name('contraoferta');
        Route::post('{id}/contraoferta/resolver', [CotizacionController::class, 'resolverContraoferta'])->name('contraoferta.resolver');
        Route::post('{id}/aceptar', [CotizacionController::class, 'aceptar'])->name('aceptar');
    });

    // Muestras
    Route::get('muestras', [MuestraController::class, 'index'])->name('muestras.index');
    Route::post('muestras/{id}/accion', [MuestraController::class, 'accion'])->whereNumber('id')->name('muestras.accion');

    // Chat protegido (comprador y fabricante)
    Route::prefix('chat')->name('chat.')->whereNumber('id')->group(function () {
        Route::get('hilos', [ChatController::class, 'index'])->name('index');
        Route::post('hilos', [ChatController::class, 'abrir'])->name('abrir');
        Route::get('hilos/{id}', [ChatController::class, 'show'])->name('show');
        Route::post('hilos/{id}/mensajes', [ChatController::class, 'enviar'])->name('enviar');
        Route::post('mensajes/{id}/apelar', [ChatController::class, 'apelar'])->name('apelar');
    });

    // Chat · revisión (JCB)
    Route::prefix('chat-revision')->name('chat-revision.')->whereNumber('id')->group(function () {
        Route::get('/', [ChatRevisionController::class, 'index'])->name('index');
        Route::get('hilos/{id}', [ChatRevisionController::class, 'hilo'])->name('hilo');
        Route::post('mensajes/{id}/revisar', [ChatRevisionController::class, 'revisar'])->name('revisar');
        Route::post('apelaciones/{id}', [ChatRevisionController::class, 'apelacion'])->name('apelacion');
    });

    // Reclamos, devoluciones y cancelaciones (P-57, P-58). La consulta se filtra por empresa (CasoService::visiblesPara).
    Route::post('ordenes/{id}/casos', [CasoController::class, 'store'])->whereNumber('id')->name('casos.store');
    Route::prefix('casos')->name('casos.')->whereNumber(['id', 'mensaje'])->group(function () {
        Route::get('/', [CasoController::class, 'index'])->name('index');
        Route::get('opciones', [CasoController::class, 'opciones'])->name('opciones');
        Route::get('{id}', [CasoController::class, 'show'])->name('show');
        Route::post('{id}/mensajes', [CasoController::class, 'responder'])->name('mensajes');
        Route::get('adjuntos/{mensaje}', [CasoController::class, 'adjunto'])->name('adjunto');
        Route::post('{id}/analizar', [CasoController::class, 'analizar'])->name('analizar');
        Route::post('{id}/cerrar', [CasoController::class, 'cerrar'])->name('cerrar');
        Route::post('{id}/cancelacion/responder', [CasoController::class, 'responderCancelacion'])->name('cancelacion.responder');
        Route::post('{id}/cancelacion/aprobar', [CasoController::class, 'aprobarCancelacion'])->name('cancelacion.aprobar');
        Route::post('{id}/cancelacion/rechazar', [CasoController::class, 'rechazarCancelacion'])->name('cancelacion.rechazar');
    });

    // Órdenes TRADE PROTECT (JCB todas; comprador y fabricante las suyas)
    Route::prefix('ordenes')->name('ordenes.')->whereNumber('id')->group(function () {
        Route::get('/', [OrdenController::class, 'index'])->name('index');
        Route::get('{id}', [OrdenController::class, 'show'])->name('show');
        Route::post('{id}/hitos', [OrdenController::class, 'hito'])->name('hito');
        Route::post('{id}/terminos', [OrdenController::class, 'terminos'])->name('terminos');
        Route::post('{id}/evidencias', [OrdenController::class, 'evidencia'])->name('evidencias');
        Route::post('{id}/calificacion', [OrdenController::class, 'calificar'])->name('calificar');
        Route::post('{id}/saldo', [OrdenController::class, 'saldo'])->name('saldo');
        Route::post('{id}/saldo/decision', [OrdenController::class, 'resolverSaldo'])->name('saldo.decision');
        Route::get('{id}/documentos/{clave}', [OrdenController::class, 'documento'])->where('clave', '[a-z_]+')->name('documento');
    });

    // ADVANCE CONTROL (JCB) y Mis anticipos (comprador)
    Route::prefix('anticipos')->name('anticipos.')->whereNumber('id')->group(function () {
        Route::get('/', [AnticipoController::class, 'index'])->name('index');
        Route::post('/', [AnticipoController::class, 'store'])->name('store');
        Route::post('{id}/accion', [AnticipoController::class, 'accion'])->name('accion');
        Route::get('{id}/ordenes', [AnticipoController::class, 'vinculables'])->name('vinculables');
        Route::get('{id}/comprobante', [AnticipoController::class, 'comprobante'])->name('comprobante');
    });

    // Recepción y logística (JCB)
    Route::get('recepcion', [RecepcionController::class, 'index'])->name('recepcion.index');
    Route::post('recepcion/{id}', [RecepcionController::class, 'store'])->whereNumber('id')->name('recepcion.store');

    // Planificación (JCB y fabricante)
    Route::get('planificacion', [PlanificacionController::class, 'index'])->name('planificacion.index');

    // Almacén (JCB)
    Route::get('almacen', [AlmacenController::class, 'index'])->name('almacen.index');
    Route::post('almacen/ingresos', [AlmacenController::class, 'ingreso'])->name('almacen.ingreso');
    Route::post('almacen/{id}/salida', [AlmacenController::class, 'salida'])->whereNumber('id')->name('almacen.salida');
    Route::post('almacen/ajustes', [AlmacenController::class, 'ajuste'])->name('almacen.ajuste');
    Route::get('exportacion', [ExportacionController::class, 'index'])->name('exportacion.index');
    Route::post('exportacion', [ExportacionController::class, 'store'])->name('exportacion.store');
    Route::patch('exportacion/{id}', [ExportacionController::class, 'update'])->whereNumber('id')->name('exportacion.update');
    Route::delete('exportacion/{id}', [ExportacionController::class, 'destroy'])->whereNumber('id')->name('exportacion.destroy');
    Route::post('exportacion/{id}/tramo', [ExportacionController::class, 'avanzar'])->whereNumber('id')->name('exportacion.avanzar');
    Route::post('exportacion/{id}/documentos/{tipo}', [ExportacionController::class, 'subirDocumento'])->whereNumber('id')->name('exportacion.documento.subir');
    Route::get('exportacion/{id}/documentos/{tipo}', [ExportacionController::class, 'documento'])->whereNumber('id')->name('exportacion.documento');
    Route::get('seguimiento-exportacion', [SeguimientoController::class, 'index'])->name('seguimiento.index');
    Route::post('almacen/movimientos/{movimiento}/revertir', [AlmacenController::class, 'revertir'])->whereNumber('movimiento')->name('almacen.revertir');
    Route::post('almacen/movimientos/{movimiento}/aprobar', [AlmacenController::class, 'aprobar'])->whereNumber('movimiento')->name('almacen.aprobar');
    Route::post('almacen/movimientos/{movimiento}/rechazar', [AlmacenController::class, 'rechazar'])->whereNumber('movimiento')->name('almacen.rechazar');

    // Embalaje y envío (JCB)
    Route::get('envios', [EnvioController::class, 'index'])->name('envios.index');
    Route::post('envios/{id}', [EnvioController::class, 'guardar'])->whereNumber('id')->name('envios.guardar');
    Route::get('envios/{id}/foto', [EnvioController::class, 'foto'])->whereNumber('id')->name('envios.foto');

    // Pagos al fabricante y registro económico (JCB, F2-2): solicitudes con aprobación, ajustes y pagos
    Route::prefix('pagos-fabricante')->name('pagos-fabricante.')->whereNumber(['id', 'pago', 'solicitud', 'ajuste'])->group(function () {
        Route::get('/', [PagoFabricanteController::class, 'index'])->name('index');
        Route::get('{id}', [PagoFabricanteController::class, 'show'])->name('show');
        Route::post('{id}/solicitudes', [PagoFabricanteController::class, 'solicitar'])->name('solicitar');
        Route::post('solicitudes/{solicitud}/aprobar', [PagoFabricanteController::class, 'aprobar'])->name('aprobar');
        Route::post('solicitudes/{solicitud}/rechazar', [PagoFabricanteController::class, 'rechazar'])->name('rechazar');
        Route::post('solicitudes/{solicitud}/pago', [PagoFabricanteController::class, 'pagar'])->name('pagar');
        Route::post('{id}/ajustes', [PagoFabricanteController::class, 'proponerAjuste'])->name('ajuste');
        Route::post('ajustes/{ajuste}/aprobar', [PagoFabricanteController::class, 'aprobarAjuste'])->name('ajuste.aprobar');
        Route::post('ajustes/{ajuste}/rechazar', [PagoFabricanteController::class, 'rechazarAjuste'])->name('ajuste.rechazar');
        Route::get('comprobantes/{pago}', [PagoFabricanteController::class, 'comprobante'])->name('comprobante');
    });
    Route::get('mis-pagos', [PagoFabricanteController::class, 'misPagos'])->name('mis-pagos.index');

    // Compras y trading (JCB, modalidad B, F2-2)
    Route::prefix('trading')->name('trading.')->whereNumber('id')->group(function () {
        Route::get('/', [TradingController::class, 'index'])->name('index');
        Route::post('{id}/emitir', [TradingController::class, 'emitir'])->name('emitir');
        Route::post('{id}/factura-fabricante', [TradingController::class, 'facturaFabricante'])->name('factura-fabricante');
        Route::post('{id}/propiedad', [TradingController::class, 'propiedad'])->name('propiedad');
        Route::post('{id}/inventario', [TradingController::class, 'inventario'])->name('inventario');
        Route::post('{id}/factura-exportacion', [TradingController::class, 'facturaExportacion'])->name('factura-exportacion');
        Route::get('{id}/documentos/{tipo}', [TradingController::class, 'documento'])->whereIn('tipo', ['fabricante', 'exportacion'])->name('documento');
    });

    // Estado de cuenta y Mis proveedores (comprador); Mis clientes (fabricante)
    Route::get('estado-cuenta', [CuentaComercialController::class, 'estadoCuenta'])->name('estado-cuenta.index');
    Route::get('estado-cuenta/pdf', [CuentaComercialController::class, 'estadoCuentaPdf'])->name('estado-cuenta.pdf');
    Route::get('mis-proveedores', [CuentaComercialController::class, 'proveedores'])->name('mis-proveedores.index');
    Route::post('mis-proveedores/recompra/{orden}', [CuentaComercialController::class, 'recomprar'])->whereNumber('orden')->name('mis-proveedores.recompra');
    Route::get('mis-clientes', [CuentaComercialController::class, 'clientes'])->name('mis-clientes.index');

    // Paneles
    Route::get('menu/contadores', [PanelController::class, 'contadores'])->name('menu.contadores');
    Route::get('centro-control', [PanelController::class, 'centroControl'])->name('centro-control');
    Route::get('reportes', [PanelController::class, 'reportes'])->name('reportes');
    Route::get('inicio', [PanelController::class, 'inicio'])->name('inicio');

    // Programa de referidos (JCB) y Recomienda y gana (empresas)
    Route::get('referidos', [ReferidoController::class, 'index'])->name('referidos.index');
    Route::post('referidos/{id}/estado', [ReferidoController::class, 'avanzar'])->whereNumber('id')->name('referidos.avanzar');
    Route::put('referidos/configuracion', [ReferidoController::class, 'configurar'])->name('referidos.configurar');
    Route::get('recomienda', [ReferidoController::class, 'mio'])->name('recomienda.index');
    // E31: hasta 20 recomendaciones por hora por usuario.
    Route::post('recomienda', [ReferidoController::class, 'invitar'])->middleware('throttle:20,60')->name('recomienda.invitar');
    Route::post('recomienda/canje', [ReferidoController::class, 'canjear'])->name('recomienda.canjear');

    // Ayuda y soporte, comunicados
    Route::prefix('ayuda')->name('ayuda.')->whereNumber(['id', 'paso'])->group(function () {
        Route::get('/', [SoporteController::class, 'index'])->name('index');
        Route::post('tickets', [SoporteController::class, 'abrir'])->name('tickets.abrir');
        Route::post('tickets/{id}/mensajes', [SoporteController::class, 'responder'])->name('tickets.responder');
        Route::post('tickets/{id}/cerrar', [SoporteController::class, 'cerrar'])->name('tickets.cerrar');
        Route::post('pasos/{paso}', [SoporteController::class, 'paso'])->name('paso');
    });
    Route::get('comunicados', [SoporteController::class, 'comunicados'])->name('comunicados.index');
    Route::post('comunicados', [SoporteController::class, 'comunicar'])->name('comunicados.store');
});

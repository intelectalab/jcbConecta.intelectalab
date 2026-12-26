@extends('pdf.base')

{{-- D-32: términos que se aceptan al registrarse. Resume las reglas que la plataforma ya aplica.
     Texto preliminar: JCB debe validarlo con su asesor legal. Si cambia, subir config('jcb.terminos.version'). --}}
@section('contenido')
<style>body { font-size: 11px; } p { margin: 4px 0 6px; }</style>
@foreach ([
    'Quiénes participan' => [
        'La plataforma une a compradores y fabricantes. '.$jcb['razon_social'].' verifica a las empresas, respalda cada operación y administra los pagos entre las partes.',
        'Toda cuenta nueva la revisa una persona de JCB. Nadie compra ni vende antes de esa aprobación. Los fabricantes ingresan solo por invitación.',
    ],
    'Datos y documentos' => [
        'Quien registra la empresa declara que la representa y que sus datos y documentos son verdaderos y están vigentes.',
        'JCB puede pedir información, observar documentos o suspender una cuenta, e indicará el motivo.',
    ],
    'Cotizaciones y órdenes' => [
        'Al aceptar una cotización se crea una orden. El precio, la cantidad, el plazo y la modalidad quedan fijos desde ese momento.',
        'La producción empieza cuando JCB confirma el anticipo y ambas partes aceptan los términos de la orden.',
    ],
    'Pagos' => [
        'Los pagos se hacen a JCB y se registran con su comprobante. Un número de operación se usa una sola vez.',
        'La mercadería no sale ni se entrega mientras la orden tenga un saldo pendiente.',
        'JCB paga al fabricante por la orden según lo acordado y nunca antes de recibir el dinero del comprador.',
    ],
    'Comunicación' => [
        'Los acuerdos, mensajes y pagos se hacen dentro de la plataforma. No se comparten teléfonos, correos ni otros datos de contacto durante la operación.',
        'JCB puede revisar una conversación para resolver un reclamo o cuando el sistema retiene un mensaje, y queda registrado.',
    ],
    'Reclamos y cancelaciones' => [
        'Los reclamos se presentan por la plataforma, dentro del plazo que indica cada orden. JCB escucha a ambas partes y decide.',
        'Si la producción ya empezó, una cancelación requiere la aceptación del fabricante y se descuenta lo que ya se le pagó.',
    ],
    'Cuenta y datos personales' => [
        'Cada usuario cuida su contraseña y responde por lo que se haga con su cuenta.',
        'El uso de los datos personales se explica en la política de privacidad, que se acepta por separado.',
    ],
] as $titulo_seccion => $parrafos)
    <h2>{{ $loop->iteration }}. {{ $titulo_seccion }}</h2>
    @foreach ($parrafos as $p)<p>{{ $p }}</p>@endforeach
@endforeach
@endsection

@section('pie')
    Términos y condiciones de la plataforma, versión {{ config('jcb.terminos.version') }}. Documento preliminar, sujeto a la revisión legal de JCB.
@endsection

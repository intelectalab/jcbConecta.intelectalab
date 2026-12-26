@extends('pdf.base')

{{-- D-26 y D-32: carta de responsabilidad de servicios. Con $d sale llena con los datos del registro; sin $d, en blanco.
     Textos preliminares: JCB debe validarlos con su asesor legal. --}}
@section('contenido')
@php
    $l = fn ($ancho) => str_repeat('_', $ancho);
    $v = fn ($campo, $ancho) => filled($d[$campo] ?? null) ? $d[$campo] : $l($ancho);
    $fabricante = $d ? $d['tipo'] === 'fabricante' : $identificador === 'RUC';
    $compromisos = $fabricante ? [
        'Los productos que publico son originales y de procedencia lícita, y cumplen las normas peruanas de comercio, tributos y etiquetado, y las sanitarias cuando corresponda.',
        'Soy titular de las marcas, los diseños y las imágenes que uso, o cuento con autorización vigente para usarlos.',
        'Cuento con la capacidad de producción o el stock que publico, y lo mantendré actualizado.',
        'Entregaré la cantidad, la calidad, las tallas y los colores acordados en cada orden, dentro del plazo que confirme en mi cotización.',
        'Si no puedo cumplir una orden, total o parcialmente, avisaré de inmediato por la plataforma y asumiré la responsabilidad que corresponda.',
        'La información y los documentos que presento son verdaderos, y los mantendré vigentes. Acepto que JCB los verifique y visite mi local.',
        'Mantendré indemne a '.$jcb['razon_social'].' frente a reclamos, denuncias o sanciones que se originen en mis productos, en el uso de las marcas o en la falsedad de esta declaración.',
    ] : [
        'Represento a la empresa indicada y tengo facultades para comprar en su nombre.',
        'El dinero con el que pago tiene origen lícito. Si paga un tercero, lo informaré a '.$jcb['razon_social'].' antes de hacerlo.',
        'Los datos y los comprobantes de pago que registro son verdaderos.',
        'Revisaré los productos, las cantidades y las condiciones antes de aceptar una orden.',
        'Pagaré el saldo en el plazo acordado, y acepto que mi mercadería no salga mientras esté pendiente.',
        'Presentaré mis reclamos dentro del plazo y por la plataforma.',
        'Acordaré mis compras dentro de la plataforma, sin desviarlas fuera de ella.',
    ];
@endphp
<p style="margin-top: 14px;">Ciudad y fecha: {{ $l(45) }}</p>
<p>Señores<br><strong>{{ $jcb['razon_social'] }}</strong><br>Presente.</p>
<p>Referencia: <strong>carta de responsabilidad de servicios</strong></p>

<p>Yo, <strong>{{ $d ? $d['contacto_nombres'].' '.$d['contacto_apellidos'] : $l(52) }}</strong>,
con {{ $d ? $d['contacto_tipo_documento'] : ($fabricante ? 'DNI / CE' : 'cédula / pasaporte') }} n.º {{ $v('contacto_documento', 18) }},
{{ $d ? $d['contacto_cargo'] : $l(24) }} y representante de la empresa <strong>{{ $v('razon_social', 50) }}</strong>,
con {{ $fabricante ? 'RUC' : 'RIF' }} n.º {{ $v('identificador', 18) }} y dirección en {{ $d ? $d['direccion'].', '.$d['ciudad'] : $l(60) }}, declaro y me comprometo a lo siguiente:</p>

<table class="datos">
    @foreach ($compromisos as $i => $texto)
        <tr><td style="width: 18px; text-align: center;">{{ $i + 1 }}</td><td>{{ $texto }}</td></tr>
    @endforeach
</table>

<table class="firma">
    <tr>
        <td><div class="linea">Firma del representante legal</div></td>
        <td><div class="linea">{{ $d ? $d['contacto_nombres'].' '.$d['contacto_apellidos'].' · '.$d['contacto_cargo'] : 'Nombre y cargo' }}</div></td>
    </tr>
</table>
@endsection

@section('pie')
    Carta de JCB CONECTA. Escribe la ciudad y la fecha, fírmala, escanéala o tómale una foto legible y adjúntala en «Documentos» al crear tu cuenta.
@endsection

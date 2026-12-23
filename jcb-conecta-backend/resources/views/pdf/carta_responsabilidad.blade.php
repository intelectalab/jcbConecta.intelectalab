@extends('pdf.base')

{{-- V1 (D-26): modelo preliminar para firmar y adjuntar, hecho a partir de la carta de ejemplo del cliente. JCB debe validar el texto con su asesor legal. --}}
@section('contenido')
@php $l = fn ($ancho) => str_repeat('_', $ancho); @endphp
<p style="margin-top: 14px;">Ciudad y fecha: {{ $l(45) }}</p>
<p>Señores<br><strong>{{ $jcb['razon_social'] }}</strong><br>Presente.</p>
<p>Referencia: <strong>carta de responsabilidad de productos y marcas</strong></p>

<p>Yo, {{ $l(52) }}, con DNI / CE n.º {{ $l(18) }}, representante legal de la empresa {{ $l(50) }}, con RUC n.º {{ $l(18) }}
y local de producción o venta en {{ $l(60) }}, que comercializa la(s) marca(s) {{ $l(50) }}, declaro y me comprometo a lo siguiente:</p>

<table class="datos">
    @foreach ([
        'Los productos que publico son originales y de procedencia lícita, y cumplen las normas peruanas de comercio, tributos y etiquetado, y las sanitarias cuando corresponda.',
        'Soy titular de las marcas, los diseños y las imágenes que uso, o cuento con autorización vigente para usarlos.',
        'Cuento con la capacidad de producción o el stock que publico, y lo mantendré actualizado.',
        'Entregaré la cantidad, la calidad, las tallas y los colores acordados en cada orden, dentro del plazo que confirme en mi cotización.',
        'Si no puedo cumplir una orden, total o parcialmente, avisaré de inmediato por la plataforma y asumiré la responsabilidad que corresponda.',
        'La información y los documentos que presento son verdaderos, y los mantendré vigentes. Acepto que JCB los verifique y visite mi local.',
        'Mantendré indemne a '.$jcb['razon_social'].' frente a reclamos, denuncias o sanciones que se originen en mis productos, en el uso de las marcas o en la falsedad de esta declaración.',
    ] as $i => $texto)
        <tr><td style="width: 18px; text-align: center;">{{ $i + 1 }}</td><td>{{ $texto }}</td></tr>
    @endforeach
</table>

<table class="firma">
    <tr>
        <td><div class="linea">Firma del representante legal</div></td>
        <td><div class="linea">Nombre y cargo</div></td>
    </tr>
</table>
@endsection

@section('pie')
    Modelo de carta de JCB CONECTA. Complétalo, fírmalo, escanéalo o tómale una foto legible y adjúntalo en «Documentos» al crear tu cuenta.
@endsection

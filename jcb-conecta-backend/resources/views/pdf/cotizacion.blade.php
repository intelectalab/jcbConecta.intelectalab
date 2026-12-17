@extends('pdf.base')

{{-- E45: cotización con formato formal. $d son los mismos datos que la pantalla de la parte que la descarga. --}}
@php
    $m = fn ($v) => number_format((float) $v, 2, '.', ',');
    $n = fn ($v) => number_format((int) $v, 0, '.', ',');
    // Fechas con hora (la solicitud) se muestran en hora de Lima; las fechas sin hora quedan como están.
    $f = fn ($v) => ! $v ? '—' : (strlen($v) > 10 ? \Illuminate\Support\Carbon::parse($v)->timezone('America/Lima') : \Illuminate\Support\Carbon::parse($v))->format('d/m/Y');
@endphp

@section('contenido')
<table class="dos">
    <tr>
        <td>
            <h2>Comprador</h2>
            <strong>{{ $d['comprador'] }}</strong><br>
            {{ $d['ciudad'] }}
        </td>
        <td>
            <h2>Fabricante</h2>
            <strong>{{ $d['fabricante'] }}</strong><br>
            <span class="tenue">Contacto a través de JCB CONECTA</span>
        </td>
    </tr>
</table>

<table class="dos">
    <tr>
        <td>
            <h2>Datos de la cotización</h2>
            Fecha de solicitud: {{ $f($d['fecha']) }}<br>
            Estado: {{ $d['estado'] }}@if ($d['orden']) · Orden {{ $d['orden'] }}@endif<br>
            Validez: {{ $d['validez_dias'] ? $d['validez_dias'].' días' : '—' }}@if ($d['vence_el']) (hasta el {{ $f($d['vence_el']) }})@endif
        </td>
        <td>
            <h2>Condiciones</h2>
            Incoterm: {{ $d['incoterm'] ?? 'Por definir' }}<br>
            Condición de pago: {{ $d['condicion_pago'] ?? 'Por definir' }}<br>
            Plazo de producción: {{ $d['plazo_dias'] ? $d['plazo_dias'].' días' : '—' }}
            @if ($d['fecha_requerida'])<br>Fecha requerida: {{ $f($d['fecha_requerida']) }}@endif
        </td>
    </tr>
</table>

<h2>Detalle</h2>
<table class="datos">
    <tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Precio unitario (US$)</th><th class="num">Importe (US$)</th></tr>
    <tr><td>{{ $d['producto'] }}</td><td class="num">{{ $n($d['cantidad']) }}</td><td class="num">{{ $m($d['precio']) }}</td><td class="num">{{ $m($d['total']) }}</td></tr>
    <tr class="total"><td colspan="3">Total (no incluye impuestos)</td><td class="num">{{ $m($d['total']) }}</td></tr>
</table>

@if (! empty($d['escalas']))
    <h2>Escalas de precio</h2>
    <table class="datos">
        <tr><th>Desde</th><th class="num">Precio unitario (US$)</th></tr>
        @foreach ($d['escalas'] as $e)
            <tr><td>{{ $n($e['desde']) }} unidades</td><td class="num">{{ $m($e['precio']) }}</td></tr>
        @endforeach
    </table>
@endif

@if (collect($d['variantes'])->where('cantidad', '>', 0)->isNotEmpty())
    <h2>Tallas y colores</h2>
    <table class="datos">
        <tr><th>Color</th><th>Talla</th><th class="num">Cantidad</th></tr>
        @foreach (collect($d['variantes'])->where('cantidad', '>', 0) as $v)
            <tr><td>{{ $v['color'] }}</td><td>{{ $v['talla'] }}</td><td class="num">{{ $n($v['cantidad']) }}</td></tr>
        @endforeach
    </table>
@endif

@if ($d['indicaciones'] || $d['especificaciones'])
    <h2>Indicaciones del comprador</h2>
    @if ($d['indicaciones'])<p>{{ $d['indicaciones'] }}</p>@endif
    @if ($d['especificaciones'])<p>{{ $d['especificaciones'] }}</p>@endif
@endif

@if ($d['motivo_anulacion'])
    <h2>Anulada por JCB</h2>
    <p>{{ $d['motivo_anulacion'] }}</p>
@endif

@endsection

@section('pie')
    Documento generado por la plataforma JCB CONECTA. Precios en dólares estadounidenses, sin impuestos. La cotización se acepta
    dentro de la plataforma, donde el comprador elige la modalidad; al aceptarla se convierte en una orden protegida por TRADE PROTECT.
    Las comunicaciones entre las partes se realizan dentro de la plataforma.
@endsection

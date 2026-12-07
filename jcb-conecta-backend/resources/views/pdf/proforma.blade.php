@extends('pdf.base')

@section('contenido')
<table class="dos">
    <tr>
        <td>
            <h2>Comprador</h2>
            <strong>{{ $o->comprador->razon_social }}</strong><br>
            {{ $o->comprador->ciudad }}
        </td>
        <td>
            <h2>Condiciones</h2>
            Modalidad: {{ \App\Models\Orden::MODALIDADES[$o->modalidad] }}<br>
            Incoterm: {{ $o->incoterm ?? 'Por definir' }}<br>
            Condición de pago: {{ $o->condicion_pago }}<br>
            Plazo de producción: {{ $o->plazo_dias }} días
        </td>
    </tr>
</table>

<h2>Detalle</h2>
@php
    $unitario = round((float) $o->total_comprador / $o->cantidad, 4);
@endphp
<table class="datos">
    <tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Precio unitario (US$)</th><th class="num">Importe (US$)</th></tr>
    @if ($o->modalidad === 'A')
        <tr><td>{{ $o->producto->nombre }}</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td>
            <td class="num">{{ number_format($o->precioSinImpuesto(), 2, '.', ',') }}</td><td class="num">{{ number_format((float) $o->valor_mercaderia, 2, '.', ',') }}</td></tr>
        <tr><td colspan="3">Comisión de intermediación JCB ({{ rtrim(rtrim(number_format((float) $o->porcentaje_jcb, 2, '.', ','), '0'), '.') }} %)</td>
            <td class="num">{{ number_format((float) $o->monto_jcb, 2, '.', ',') }}</td></tr>
    @else
        <tr><td>{{ $o->producto->nombre }}</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td>
            <td class="num">{{ number_format($unitario, 2, '.', ',') }}</td><td class="num">{{ number_format((float) $o->total_comprador, 2, '.', ',') }}</td></tr>
    @endif
    <tr class="total"><td colspan="3">Total {{ $o->precio_incluye_impuesto ? '(incluye impuestos)' : '(no incluye impuestos)' }}</td>
        <td class="num">{{ number_format((float) $o->total_comprador, 2, '.', ',') }}</td></tr>
</table>

@if ($o->cotizacion && $o->cotizacion->variantes->isNotEmpty())
    <h2>Tallas y colores</h2>
    <table class="datos">
        <tr><th>Color</th><th>Talla</th><th class="num">Cantidad</th></tr>
        @foreach ($o->cotizacion->variantes->where('cantidad', '>', 0) as $v)
            <tr><td>{{ $v->color }}</td><td>{{ $v->talla }}</td><td class="num">{{ number_format($v->cantidad, 0, '.', ',') }}</td></tr>
        @endforeach
    </table>
@endif

<h2>Cronograma de pagos</h2>
<table class="datos">
    <tr><th>Concepto</th><th class="num">Monto (US$)</th></tr>
    <tr><td>Anticipo ({{ $o->porcentajeAnticipo() }} %)</td><td class="num">{{ number_format($o->anticipoSugerido(), 2, '.', ',') }}</td></tr>
    @if ($o->porcentajeAnticipo() < 100)
        <tr><td>Saldo contra despacho ({{ 100 - $o->porcentajeAnticipo() }} %)</td>
            <td class="num">{{ number_format((float) $o->total_comprador - $o->anticipoSugerido(), 2, '.', ',') }}</td></tr>
    @endif
</table>
@endsection

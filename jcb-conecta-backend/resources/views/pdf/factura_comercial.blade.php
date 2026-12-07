@extends('pdf.base')

@section('contenido')
<table class="dos">
    <tr>
        <td>
            <h2>Vendedor</h2>
            <strong>{{ $jcb['razon_social'] }}</strong><br>
            @if ($jcb['ruc'])RUC {{ $jcb['ruc'] }}<br>@endif
            @if ($jcb['direccion']){{ $jcb['direccion'] }}@endif
        </td>
        <td>
            <h2>Comprador</h2>
            <strong>{{ $o->comprador->razon_social }}</strong><br>
            @if ($o->comprador->rif)RIF {{ $o->comprador->rif }}<br>@endif
            {{ $o->comprador->ciudad }}
        </td>
    </tr>
</table>
<div>Incoterm: {{ $o->incoterm ?? 'Por definir' }} · Modalidad: {{ \App\Models\Orden::MODALIDADES[$o->modalidad] }} · Condición de pago: {{ $o->condicion_pago }}</div>

<h2>Detalle</h2>
@php($unitario = $o->modalidad === 'A' ? $o->precioSinImpuesto() : round((float) $o->total_comprador / $o->cantidad, 4))
<table class="datos">
    <tr><th>Descripción</th><th class="num">Cantidad</th><th class="num">Precio unitario (US$)</th><th class="num">Importe (US$)</th></tr>
    <tr><td>{{ $o->producto->nombre }}@if ($o->producto->tallas) · tallas {{ $o->producto->tallas }}@endif</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td>
        <td class="num">{{ number_format($unitario, 2, '.', ',') }}</td>
        <td class="num">{{ number_format($o->modalidad === 'A' ? (float) $o->valor_mercaderia : (float) $o->total_comprador, 2, '.', ',') }}</td></tr>
    @if ($o->modalidad === 'A')
        <tr><td colspan="3">Comisión de intermediación JCB</td><td class="num">{{ number_format((float) $o->monto_jcb, 2, '.', ',') }}</td></tr>
    @endif
    <tr class="total"><td colspan="3">Total {{ $o->precio_incluye_impuesto ? '(incluye impuestos)' : '(no incluye impuestos)' }}</td>
        <td class="num">{{ number_format((float) $o->total_comprador, 2, '.', ',') }}</td></tr>
</table>

<p class="tenue">Documento informativo: no es un comprobante de pago electrónico.</p>
@endsection

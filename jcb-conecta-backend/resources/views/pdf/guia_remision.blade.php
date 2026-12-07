@extends('pdf.base')

@section('contenido')
@php($despacho = $o->hitos->firstWhere('numero', 4))
<table class="dos">
    <tr>
        <td>
            <h2>Remitente</h2>
            <strong>{{ $o->fabricante->razon_social }}</strong><br>
            @if ($o->fabricante->ruc)RUC {{ $o->fabricante->ruc }}<br>@endif
            Punto de partida: {{ $o->fabricante->punto_produccion ?: 'Gamarra, Lima' }}
        </td>
        <td>
            <h2>Destinatario</h2>
            <strong>{{ $jcb['razon_social'] }}</strong><br>
            @if ($jcb['ruc'])RUC {{ $jcb['ruc'] }}<br>@endif
            Punto de llegada: {{ $jcb['almacen'] }}
        </td>
    </tr>
</table>

<h2>Traslado</h2>
<div>Fecha de traslado: {{ ($despacho?->fecha_real ?? $despacho?->fecha_plan)?->format('d/m/Y') ?? 'Por definir' }}
    @if ($o->recepcion) · Bultos recibidos: {{ $o->recepcion->bultos }} · Peso: {{ number_format((float) $o->recepcion->peso_kg, 2, '.', ',') }} kg @endif</div>

<h2>Detalle</h2>
<table class="datos">
    <tr><th>Descripción</th><th class="num">Cantidad</th></tr>
    @if ($o->cotizacion && $o->cotizacion->variantes->where('cantidad', '>', 0)->isNotEmpty())
        @foreach ($o->cotizacion->variantes->where('cantidad', '>', 0) as $v)
            <tr><td>{{ $o->producto->nombre }} · {{ $v->color }} · {{ $v->talla }}</td><td class="num">{{ number_format($v->cantidad, 0, '.', ',') }}</td></tr>
        @endforeach
    @else
        <tr><td>{{ $o->producto->nombre }}@if ($o->producto->tallas) · tallas {{ $o->producto->tallas }}@endif</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td></tr>
    @endif
    <tr class="total"><td>Total</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }} u.</td></tr>
</table>

<p class="tenue">Documento informativo de la plataforma. No reemplaza a la guía de remisión electrónica que corresponda emitir.</p>
@endsection

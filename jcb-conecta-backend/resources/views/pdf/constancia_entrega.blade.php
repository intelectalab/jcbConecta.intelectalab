@extends('pdf.base')

@section('contenido')
@php($entrega = $o->hitos->firstWhere('numero', 6)?->fecha_real)
<p>
    Se deja constancia de que la mercadería de la orden <strong>{{ $o->codigo }}</strong> fue entregada al comprador
    <strong>{{ $o->comprador->razon_social }}</strong>@if ($entrega) el {{ $entrega->format('d/m/Y') }}@endif.
</p>

<h2>Detalle</h2>
<table class="datos">
    <tr><th>Producto</th><th>Fabricante</th><th class="num">Cantidad</th></tr>
    <tr><td>{{ $o->producto->nombre }}</td><td>{{ $o->fabricante->razon_social }}</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td></tr>
</table>

<h2>Hitos TRADE PROTECT</h2>
<table class="datos">
    <tr><th>Hito</th><th>Fecha plan</th><th>Fecha real</th></tr>
    @foreach ($o->hitos as $h)
        <tr><td>{{ $h->numero }}. {{ $etapas[$h->numero] }}</td><td>{{ $h->fecha_plan->format('d/m/Y') }}</td>
            <td>{{ $h->fecha_real?->format('d/m/Y') ?? '—' }}</td></tr>
    @endforeach
</table>

@if ($o->recepcion)
    <h2>Recepción en JCB</h2>
    <div>{{ $o->recepcion->fecha->format('d/m/Y') }} · {{ $o->recepcion->bultos }} bultos · {{ number_format((float) $o->recepcion->peso_kg, 2, '.', ',') }} kg · {{ $o->recepcion->estado }}</div>
@endif

<table class="firma">
    <tr>
        <td><div class="linea">{{ $jcb['razon_social'] }}</div></td>
        <td><div class="linea">Recibido por {{ $o->comprador->razon_social }}</div></td>
    </tr>
</table>
@endsection

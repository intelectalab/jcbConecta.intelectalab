@extends('pdf.base')

@section('contenido')
@php($r = $o->recepcion)
<table class="dos">
    <tr>
        <td>
            <h2>Orden</h2>
            Producto: {{ $o->producto->nombre }}<br>
            Cantidad pedida: {{ number_format($o->cantidad, 0, '.', ',') }} u.<br>
            Fabricante: {{ $o->fabricante->razon_social }}<br>
            Comprador: {{ $o->comprador->razon_social }}
        </td>
        <td>
            <h2>Recepción</h2>
            Lugar: {{ $jcb['almacen'] }}<br>
            Fecha: {{ $r->fecha->format('d/m/Y') }}<br>
            Bultos: {{ $r->bultos }}<br>
            Peso: {{ number_format((float) $r->peso_kg, 2, '.', ',') }} kg
        </td>
    </tr>
</table>

<h2>Resultado</h2>
<table class="datos">
    <tr><th>Estado</th><th>Observaciones</th></tr>
    <tr><td>{{ $r->estado }}</td><td>{{ $r->observaciones ?: 'Sin observaciones' }}</td></tr>
</table>

<table class="firma">
    <tr>
        <td><div class="linea">Recibido por {{ $jcb['razon_social'] }}</div></td>
        <td><div class="linea">Entregado por {{ $o->fabricante->razon_social }}</div></td>
    </tr>
</table>
@endsection

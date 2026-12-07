@extends('pdf.base')

@section('contenido')
<table class="dos">
    <tr>
        <td>
            <h2>Embarcador</h2>
            <strong>{{ $jcb['razon_social'] }}</strong><br>
            {{ $jcb['almacen'] }}
        </td>
        <td>
            <h2>Consignatario</h2>
            <strong>{{ $o->envio?->consignatario ?: $o->comprador->razon_social }}</strong><br>
            {{ $o->envio?->destino ?: $o->comprador->ciudad }}
            @if ($o->envio?->via)<br>Vía {{ $o->envio->via }}@if ($o->envio->transportista) · {{ $o->envio->transportista }}@endif @endif
        </td>
    </tr>
</table>

<h2>Bultos</h2>
<table class="datos">
    <tr><th>Bulto</th><th>Contenido</th><th class="num">Unidades</th><th class="num">Peso (kg)</th></tr>
    @foreach ($bultos['filas'] as $b)
        <tr><td>{{ $b['numero'] }}/{{ $bultos['total'] }}</td><td>{{ $o->producto->nombre }}</td>
            <td class="num">{{ number_format($b['unidades'], 0, '.', ',') }}</td><td class="num">{{ number_format($b['peso'], 2, '.', ',') }}</td></tr>
    @endforeach
    <tr class="total"><td colspan="2">Total{{ $bultos['dimensiones'] ? ' · dimensiones '.$bultos['dimensiones'] : '' }}</td>
        <td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td><td class="num">{{ number_format($bultos['peso'], 2, '.', ',') }}</td></tr>
</table>

@if ($bultos['estimado'])
    <p class="tenue">Bultos y peso estimados con los parámetros de costeo: aún no se registra la ficha de embalaje.</p>
@endif
@endsection

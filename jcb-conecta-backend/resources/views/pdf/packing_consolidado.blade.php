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
            <h2>Expedición</h2>
            <strong>Consolidado {{ $c->codigo }}</strong><br>
            Vía {{ $c->via }} · destino {{ $c->destino }}<br>
            @if ($c->transportista){{ $c->transportista }}@endif @if ($c->guia) · guía {{ $c->guia }}@endif
        </td>
    </tr>
</table>

<h2>Órdenes</h2>
<table class="datos">
    <tr><th>Orden</th><th>Consignatario</th><th>Contenido</th><th class="num">Unidades</th><th class="num">Bultos</th><th class="num">Peso (kg)</th></tr>
    @foreach ($filas as $f)
        <tr>
            <td>{{ $f['o']->codigo }}</td>
            <td>{{ $f['o']->envio?->consignatario ?: $f['o']->comprador->razon_social }}</td>
            <td>{{ $f['o']->producto->nombre }}
                @if (count($f['variantes']) > 1 || $f['variantes'][0]['color'] !== null)
                    <br><span class="tenue">@foreach ($f['variantes'] as $v){{ trim(($v['color'] ?? '').' '.($v['talla'] ?? '')) }}: {{ $v['cantidad'] }}@if (! $loop->last) · @endif @endforeach</span>
                @endif
            </td>
            <td class="num">{{ number_format($f['o']->cantidad, 0, '.', ',') }}</td>
            <td class="num">{{ $f['bultos'] }}@if ($f['estimado'])*@endif</td>
            <td class="num">{{ number_format($f['peso'], 2, '.', ',') }}</td>
        </tr>
    @endforeach
    <tr class="total">
        <td colspan="3">Total · {{ $filas->count() }} orden(es)@if ($c->volumen_m3) · volumen {{ number_format((float) $c->volumen_m3, 2, '.', ',') }} m³@endif</td>
        <td class="num">{{ number_format($filas->sum(fn ($f) => $f['o']->cantidad), 0, '.', ',') }}</td>
        <td class="num">{{ $c->bultos ?? $filas->sum('bultos') }}</td>
        <td class="num">{{ number_format((float) ($c->peso_kg ?? $filas->sum('peso')), 2, '.', ',') }}</td>
    </tr>
</table>

@if ($filas->contains('estimado', true))
    <p class="tenue">* Bultos y peso estimados con los parámetros de costeo: la orden aún no tiene ficha de embalaje.</p>
@endif
@if ($c->bultos || $c->peso_kg)
    <p class="tenue">Los totales de bultos y peso son los del consolidado.</p>
@endif
@endsection

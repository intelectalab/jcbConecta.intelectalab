@extends('pdf.base', ['subtitulo' => $d['comprador']])

@section('contenido')
<table class="datos">
    <tr><th>Anticipos confirmados</th><th>Órdenes ({{ $d['indicadores']['cantidad_ordenes'] }})</th><th>Saldo por pagar</th></tr>
    <tr><td>US$ {{ number_format($d['indicadores']['anticipos_confirmados'], 2, '.', ',') }}</td>
        <td>US$ {{ number_format($d['indicadores']['ordenes'], 2, '.', ',') }}</td>
        <td><strong>US$ {{ number_format($d['indicadores']['saldo_por_pagar'], 2, '.', ',') }}</strong>@if ($d['indicadores']['saldo_a_favor'] > 0)<br>Saldo a favor: US$ {{ number_format($d['indicadores']['saldo_a_favor'], 2, '.', ',') }}@endif</td></tr>
</table>

<h2>Movimientos</h2>
<table class="datos">
    <tr><th>Fecha</th><th>Concepto</th><th>Estado</th><th class="num">Cargo (US$)</th><th class="num">Abono (US$)</th><th class="num">Saldo (US$)</th></tr>
    @forelse ($d['movimientos'] as $m)
        <tr><td>{{ \Illuminate\Support\Carbon::parse($m['fecha'])->format('d/m/Y') }}</td><td>{{ $m['concepto'] }}</td>
            <td>{{ $m['estado'] }}{{ $m['no_suma'] ? ' (no suma)' : '' }}</td>
            <td class="num">{{ $m['cargo'] ? number_format($m['cargo'], 2, '.', ',') : '' }}</td>
            <td class="num">{{ $m['abono'] ? number_format($m['abono'], 2, '.', ',') : '' }}</td>
            <td class="num">{{ number_format($m['saldo'], 2, '.', ',') }}</td></tr>
    @empty
        <tr><td colspan="6">Sin movimientos.</td></tr>
    @endforelse
</table>
<p class="tenue">Los anticipos suman cuando están Confirmado, Comprometido o Aplicado.</p>
@endsection

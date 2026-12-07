@extends('pdf.base')

@section('contenido')
<table class="dos">
    <tr>
        <td>
            <h2>Fabricante</h2>
            <strong>{{ $o->fabricante->razon_social }}</strong><br>
            @if ($o->fabricante->ruc)RUC {{ $o->fabricante->ruc }}<br>@endif
            {{ $o->fabricante->rubro }}
        </td>
        <td>
            <h2>Entrega</h2>
            Lugar: {{ $jcb['almacen'] }}<br>
            Plazo de producción: {{ $o->plazo_dias }} días<br>
            Despacho programado: {{ optional($o->hitos->firstWhere('numero', 4)?->fecha_plan)->format('d/m/Y') ?? 'Por definir' }}
        </td>
    </tr>
</table>

<h2>Detalle</h2>
<table class="datos">
    <tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Precio unitario (US$)</th><th class="num">Importe (US$)</th></tr>
    <tr><td>{{ $o->producto->nombre }}</td><td class="num">{{ number_format($o->cantidad, 0, '.', ',') }}</td>
        <td class="num">{{ number_format($o->precioSinImpuesto(), 2, '.', ',') }}</td><td class="num">{{ number_format((float) $o->valor_mercaderia, 2, '.', ',') }}</td></tr>
    <tr class="total"><td colspan="3">Total {{ $o->precio_incluye_impuesto ? '(incluye impuestos)' : '(no incluye impuestos)' }}</td>
        <td class="num">{{ number_format((float) $o->valor_mercaderia, 2, '.', ',') }}</td></tr>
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

@if ($o->cotizacion?->especificaciones)
    <h2>Especificaciones</h2>
    <div>{{ $o->cotizacion->especificaciones }}</div>
@endif

<h2>Hitos TRADE PROTECT</h2>
<table class="datos">
    <tr><th>Hito</th><th>Fecha plan</th></tr>
    @foreach ($o->hitos as $h)
        <tr><td>{{ $h->numero }}. {{ $etapas[$h->numero] }}</td><td>{{ $h->fecha_plan->format('d/m/Y') }}</td></tr>
    @endforeach
</table>
@endsection

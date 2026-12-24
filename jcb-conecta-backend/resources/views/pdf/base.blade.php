<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{{ $titulo }} {{ isset($o) ? $o->codigo : '' }}</title>
<style>
    @page { margin: 28px 34px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1f2937; }
    h1 { font-size: 17px; margin: 0 0 2px; }
    h2 { font-size: 11px; margin: 16px 0 6px; text-transform: uppercase; letter-spacing: .5px; color: #374151; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; }
    .cab { width: 100%; border-bottom: 2px solid #111827; padding-bottom: 8px; margin-bottom: 10px; }
    .cab td { vertical-align: top; }
    .der { text-align: right; }
    .tenue { color: #6b7280; }
    table.datos { width: 100%; border-collapse: collapse; }
    table.datos th { text-align: left; background: #f3f4f6; padding: 5px 6px; border: 1px solid #d1d5db; font-size: 9px; }
    table.datos td { padding: 5px 6px; border: 1px solid #d1d5db; }
    table.datos td.num, table.datos th.num { text-align: right; }
    .dos { width: 100%; }
    .dos td { width: 50%; vertical-align: top; padding-right: 10px; }
    .total td { font-weight: bold; background: #f9fafb; }
    .pie { margin-top: 26px; font-size: 8.5px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 6px; }
    .firma { margin-top: 40px; width: 100%; }
    .firma td { width: 50%; text-align: center; padding: 0 20px; }
    .linea { border-top: 1px solid #6b7280; padding-top: 4px; }
</style>
</head>
<body>
<table class="cab">
    <tr>
        <td>
            <h1>{{ $titulo }}</h1>
            @isset($o)<div>{{ $o->codigo }}@if ($o->cotizacion) · Cotización {{ $o->cotizacion->codigo }}@endif</div>@else<div>{{ $subtitulo ?? '' }}</div>@endisset
        </td>
        <td class="der">
            <strong>{{ $jcb['razon_social'] }}</strong><br>
            @if ($jcb['ruc'])RUC {{ $jcb['ruc'] }}<br>@endif
            @if ($jcb['direccion']){{ $jcb['direccion'] }}<br>@endif
            @isset($emitido)<span class="tenue">Emitido el {{ $emitido->format('d/m/Y H:i') }}</span>@endisset
        </td>
    </tr>
</table>

@yield('contenido')

<div class="pie">
    @hasSection('pie')
        @yield('pie')
    @else
        Documento generado por la plataforma JCB CONECTA. La operación está protegida por TRADE PROTECT: el anticipo se aplica a esta orden
        y se libera por hitos. Las comunicaciones entre las partes se realizan dentro de la plataforma.
    @endif
</div>
</body>
</html>

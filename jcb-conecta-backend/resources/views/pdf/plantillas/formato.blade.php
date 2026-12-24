@extends('pdf.base')

{{-- D-30: base de los formatos en blanco que llena la empresa. Cada formato pone sus campos en «cuerpo» y su firma en «firma». --}}
@section('contenido')
<style>
    body { font-size: 11px; }
    table.llenar { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
    table.llenar td { width: 33%; }
    table.llenar td, table.llenar th { border: 1px solid #d1d5db; padding: 5px 6px; height: @yield('alto', '24px'); vertical-align: middle; }
    table.llenar th { background: #f3f4f6; text-align: left; font-size: 9.5px; width: 17%; font-weight: normal; color: #374151; }
    ol.compromisos { margin: 4px 0 0; padding-left: 20px; }
    ol.compromisos li { margin-bottom: 7px; }
</style>
@yield('cuerpo')
<table class="firma" style="page-break-inside: avoid;">
    <tr>
        <td style="height: 34px;"></td><td></td>
    </tr>
    <tr>
        <td><div class="linea">@yield('firmante', 'Firma del representante legal')</div></td>
        <td><div class="linea">Nombre, cargo y fecha</div></td>
    </tr>
</table>
@endsection

@section('pie')
    Formato de JCB CONECTA. Llénalo con letra clara, fírmalo, escanéalo o tómale una foto legible y adjúntalo en «Documentos» al crear tu cuenta, o después en «Mi verificación» o con tu contacto de JCB. No cambies el texto del formato.
@endsection

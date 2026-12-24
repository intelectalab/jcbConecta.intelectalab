@extends('pdf.plantillas.formato')

@section('alto', '17px')

@section('cuerpo')
@include('pdf.plantillas._empresa')
<p>Llena una ficha por producto. Agrega después de esta hoja las fotos de cada uno (de frente, de espalda y de la etiqueta), con el número de la ficha.</p>
@foreach ([1, 2, 3, 4, 5] as $n)
    <table class="llenar" style="page-break-inside: avoid; margin-top: 8px;">
        <tr><th><strong>Producto {{ $n }}</strong></th><td></td><th>Marca</th><td></td></tr>
        <tr><th>Tela y composición</th><td></td><th>Gramaje</th><td></td></tr>
        <tr><th>Tallas</th><td></td><th>Colores</th><td></td></tr>
        <tr><th>Pedido mínimo</th><td></td><th>Producción al mes</th><td></td></tr>
    </table>
@endforeach
@endsection

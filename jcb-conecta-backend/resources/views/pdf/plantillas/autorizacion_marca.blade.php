@extends('pdf.plantillas.formato')

{{-- Texto preliminar: JCB debe validarlo con su asesor legal. --}}
@section('cuerpo')
<p>Este formato lo llena y lo firma <strong>el titular de la marca</strong>, cuando no es la empresa que se registra en JCB CONECTA. Adjunta también el certificado de registro de Indecopi.</p>
<h2>Titular de la marca</h2>
<table class="llenar">
    <tr><th>Nombre o razón social</th><td></td><th>DNI / CE / RUC</th><td></td></tr>
    <tr><th>Representante legal</th><td></td><th>Documento n.º</th><td></td></tr>
    <tr><th>Teléfono</th><td></td><th>Correo</th><td></td></tr>
</table>
<h2>Marca</h2>
<table class="llenar">
    <tr><th>Nombre de la marca</th><td></td><th>Certificado n.º</th><td></td></tr>
    <tr><th>Clase</th><td></td><th>Vigente hasta</th><td></td></tr>
</table>
<h2>Empresa autorizada</h2>
<table class="llenar">
    <tr><th>Razón social</th><td></td><th>RUC</th><td></td></tr>
</table>
<h2>Autorización</h2>
<ol class="compromisos">
    <li>Autorizo a la empresa indicada a fabricar y vender productos con la marca, y a mostrar la marca, el logo y las imágenes de sus productos en JCB CONECTA.</li>
    <li>La autorización vale desde el ____ /____ /________ hasta el ____ /____ /________ y para estos productos: <br><br>______________________________________________________________________________________________</li>
    <li>Declaro que soy titular de la marca y que el registro está vigente.</li>
    <li>Si retiro la autorización antes de esa fecha, avisaré por escrito a la empresa y a {{ $jcb['razon_social'] }}.</li>
</ol>
@endsection

@section('firmante', 'Firma del titular de la marca o su representante')

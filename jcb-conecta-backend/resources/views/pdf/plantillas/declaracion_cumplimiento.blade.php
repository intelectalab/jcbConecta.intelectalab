@extends('pdf.plantillas.formato')

{{-- Texto preliminar: JCB debe validarlo con su asesor legal. --}}
@section('cuerpo')
@include('pdf.plantillas._empresa')
<h2>Declaración</h2>
<p>En nombre de la empresa, declaro que:</p>
<ol class="compromisos">
    <li>Está inscrita y activa ante SUNAT, y emite comprobantes de pago por sus ventas.</li>
    <li>Cumple las normas laborales y de seguridad y salud en el trabajo. No emplea trabajo infantil ni trabajo forzoso.</li>
    <li>Cuenta con los permisos municipales y de seguridad que exige su local.</li>
    <li>Sus prendas llevan una etiqueta con datos verdaderos de composición, talla, país de fabricación y cuidado.</li>
    <li>Sus insumos y productos tienen origen lícito y puede mostrar los comprobantes de compra si JCB los pide.</li>
    <li>No ofrece ni entrega dinero, regalos o favores para obtener ventajas en la plataforma.</li>
    <li>Cumple las reglas de JCB CONECTA: conversa y acuerda dentro de la plataforma, y no desvía operaciones fuera de ella.</li>
    <li>Avisará a {{ $jcb['razon_social'] }} si algo de lo declarado cambia, y acepta que se verifique.</li>
</ol>
<h2>Excepciones u observaciones</h2>
<table class="llenar"><tr><td style="height: 90px;"></td></tr></table>
@endsection

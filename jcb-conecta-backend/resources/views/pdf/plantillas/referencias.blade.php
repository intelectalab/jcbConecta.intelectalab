@extends('pdf.plantillas.formato')

@section('cuerpo')
@include('pdf.plantillas._empresa')
<p>Presento estas empresas como referencia. Les pedí permiso para dar sus datos y autorizo a JCB a contactarlas para verificar esta información.</p>
@foreach ([1, 2, 3] as $n)
    <h2>Referencia {{ $n }}</h2>
    <table class="llenar">
        <tr><th>Empresa</th><td></td><th>Ciudad y país</th><td></td></tr>
        <tr><th>Persona de contacto</th><td></td><th>Cargo</th><td></td></tr>
        <tr><th>Teléfono</th><td></td><th>Correo</th><td></td></tr>
        <tr><th>Relación</th><td>[&nbsp;&nbsp;] Cliente &nbsp;&nbsp; [&nbsp;&nbsp;] Proveedor</td><th>Trabajan juntos desde</th><td></td></tr>
        <tr><th>Qué compra o vende</th><td colspan="3"></td></tr>
    </table>
@endforeach
@endsection

<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\DocumentoService;
use App\Services\RegistroService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Crear cuenta (público). */
class RegistroController extends Controller
{
    public function __construct(private readonly RegistroService $registro) {}

    public function opciones(): JsonResponse
    {
        return response()->json($this->registro->opciones());
    }

    public function invitacion(string $token): JsonResponse
    {
        $datos = $this->registro->invitacion($token);

        return $datos ? response()->json($datos) : response()->json(['message' => 'La invitación no es válida o ya venció.'], 404);
    }

    public function store(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'tipo' => ['required', Rule::in(['comprador', 'fabricante'])],
            'razon_social' => ['required', 'string', 'max:160'],
            'codigo_referido' => ['nullable', 'string', 'max:12'],
            'identificador' => ['required', 'string', 'max:30'],
            'rubro' => ['required_if:tipo,fabricante', 'nullable', 'string', 'max:120'],
            'punto_produccion' => ['required_if:tipo,fabricante', 'nullable', 'string', 'max:200'],
            'ciudad' => ['required', 'string', 'max:80'],
            'contacto' => ['required', 'string', 'max:120'],
            'correo' => ['required', 'email', 'max:160', Rule::unique('users', 'email')],
            'acepta' => ['accepted'],
            'invitacion' => ['nullable', 'string', 'max:100'],
            'documentos' => ['nullable', 'array'],
            'documentos.*' => DocumentoService::reglasArchivo(),
        ], [
            'acepta.accepted' => 'Debes aceptar los términos y la política de privacidad.',
            'correo.unique' => 'Ya existe una cuenta con ese correo.',
            'rubro.required_if' => 'Indica el rubro principal.',
            'punto_produccion.required_if' => 'Indica el punto de producción.',
        ], ['identificador' => 'RUC/RIF', 'razon_social' => 'razón social', 'contacto' => 'persona de contacto', 'punto_produccion' => 'punto de producción', 'documentos.*' => 'documento']);

        $this->registro->registrar($datos, $request->file('documentos', []), $request->ip());

        return response()->json(['message' => 'Solicitud enviada. JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.'], 201);
    }
}

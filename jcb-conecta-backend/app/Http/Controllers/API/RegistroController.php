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
    public const MENSAJE_TELEFONO = 'Escribe el teléfono con el código de país, por ejemplo +51 987 654 321.';

    /** D-26: la cuenta es opcional al registrarse, pero si se escribe un dato se piden los demás. */
    public const MENSAJES_CUENTA = [
        'banco.required_with' => 'Completa el banco.', 'cuenta_titular.required_with' => 'Completa el titular de la cuenta.',
        'cuenta_numero.required_with' => 'Completa el número de cuenta.', 'cuenta_moneda.required_with' => 'Elige la moneda de la cuenta.',
        'cuenta_numero.regex' => 'El número de cuenta solo lleva números y guiones.', 'cuenta_cci.regex' => 'El CCI tiene 20 dígitos.',
        'cuenta_detracciones.regex' => 'La cuenta de detracciones solo lleva números y guiones.',
    ];

    public const NOMBRES_CUENTA = ['cuenta_titular' => 'titular', 'cuenta_numero' => 'número de cuenta', 'cuenta_cci' => 'CCI', 'cuenta_moneda' => 'moneda'];

    public function __construct(private readonly RegistroService $registro) {}

    public static function reglasTelefono(bool $obligatorio): array
    {
        return [$obligatorio ? 'required' : 'nullable', 'string', 'max:40', 'regex:/^\+?[0-9][0-9 ()-]{6,}$/'];
    }

    /** Datos de la cuenta bancaria del fabricante, para el registro y para «Mi cuenta». */
    public static function reglasCuenta(): array
    {
        $con = fn (string $campo) => 'required_with:'.implode(',', array_diff(['banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci'], [$campo]));

        return [
            'banco' => [$con('banco'), 'nullable', 'string', 'max:80'],
            'cuenta_titular' => [$con('cuenta_titular'), 'nullable', 'string', 'max:160'],
            'cuenta_numero' => [$con('cuenta_numero'), 'nullable', 'string', 'max:30', 'regex:/^[0-9][0-9-]{5,}$/'],
            'cuenta_cci' => ['nullable', 'string', 'regex:/^\d{20}$/'],
            'cuenta_moneda' => [$con('cuenta_moneda'), 'nullable', Rule::in(['PEN', 'USD'])],
            // Banco de la Nación: va aparte y no obliga a llenar la cuenta de pagos.
            'cuenta_detracciones' => ['nullable', 'string', 'max:20', 'regex:/^[0-9][0-9-]{5,}$/'],
        ];
    }

    /** D-30: formato en blanco de un documento, para llenar, firmar y adjuntar (público: no lleva datos de nadie). */
    public function plantilla(string $clave = 'carta_responsabilidad'): \Illuminate\Http\Response
    {
        $p = config("documentos_empresa.$clave");
        abort_unless(isset($p['vista']), 404, 'Ese documento no tiene formato.');

        return \Barryvdh\DomPDF\Facade\Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView($p['vista'], [
            'titulo' => $p['titulo'] ?? $p['formato'], 'subtitulo' => $p['subtitulo'], 'jcb' => config('jcb.empresa'),
            'identificador' => $clave === 'referencias_comprador' ? 'RIF' : 'RUC',
        ])->setPaper('a4')->download($p['formato'].'.pdf');
    }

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
        $fabricante = $request->input('tipo') === 'fabricante';
        $datos = $request->validate([
            'tipo' => ['required', Rule::in(['comprador', 'fabricante'])],
            'razon_social' => ['required', 'string', 'max:160'],
            'codigo_referido' => ['nullable', 'string', 'max:12'],
            'identificador' => ['required', 'string', 'max:30', ...($fabricante ? ['regex:/^(10|15|16|17|20)\d{9}$/'] : [])],
            'rubro' => ['required_if:tipo,fabricante', 'nullable', 'string', 'max:120'],
            'punto_produccion' => ['required_if:tipo,fabricante', 'nullable', 'string', 'max:200'],
            'ciudad' => ['required', 'string', 'max:80'],
            'contacto' => ['required', 'string', 'max:120'],
            'contacto_cargo' => ['nullable', 'string', 'max:80'],
            'telefono' => self::reglasTelefono(true),
            'correo' => ['required', 'email', 'max:160', Rule::unique('users', 'email')],
            'acepta' => ['accepted'],
            ...($fabricante ? self::reglasCuenta() : []),
            'invitacion' => ['nullable', 'string', 'max:100'],
            'documentos' => ['nullable', 'array'],
            'documentos.*' => DocumentoService::reglasArchivo(),
        ], [
            'identificador.regex' => 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.',
            'telefono.regex' => self::MENSAJE_TELEFONO,
            ...self::MENSAJES_CUENTA,
            'acepta.accepted' => 'Debes aceptar los términos y la política de privacidad.',
            'correo.unique' => 'Ya existe una cuenta con ese correo.',
            'rubro.required_if' => 'Indica el rubro principal.',
            'punto_produccion.required_if' => 'Indica el punto de producción.',
        ], ['identificador' => 'RUC/RIF', 'razon_social' => 'razón social', 'contacto' => 'persona de contacto', 'punto_produccion' => 'punto de producción', 'documentos.*' => 'documento',
            'telefono' => 'teléfono', 'contacto_cargo' => 'cargo'] + self::NOMBRES_CUENTA);

        $this->registro->registrar($datos, $request->file('documentos', []), $request->ip());

        return response()->json(['message' => 'Solicitud enviada. JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.'], 201);
    }
}

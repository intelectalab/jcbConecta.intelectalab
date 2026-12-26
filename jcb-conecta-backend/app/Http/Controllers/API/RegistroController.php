<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\DocumentoService;
use App\Services\RegistroService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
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
    public function plantilla(string $clave = 'carta_responsabilidad'): Response
    {
        $p = config("documentos_empresa.$clave");
        abort_unless(isset($p['vista']), 404, 'Ese documento no tiene formato.');

        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView($p['vista'], [
            'titulo' => $p['titulo'] ?? $p['formato'], 'subtitulo' => $p['subtitulo'], 'jcb' => config('jcb.empresa'),
            'd' => null, 'identificador' => in_array($clave, ['referencias_comprador', 'carta_comprador'], true) ? 'RIF' : 'RUC',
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

    /** D-32: términos y condiciones en PDF, el archivo que se lee antes de aceptar. */
    public function terminos(): Response
    {
        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView('pdf.terminos', [
            'titulo' => 'Términos y condiciones', 'subtitulo' => 'Versión '.config('jcb.terminos.version'), 'jcb' => config('jcb.empresa'),
        ])->setPaper('a4')->download('Terminos y condiciones.pdf');
    }

    /** D-32: carta de responsabilidad con los datos ya escritos, para firmar. No guarda nada. */
    public function carta(Request $request): Response
    {
        $d = $this->validar($request);
        $clave = $d['tipo'] === 'fabricante' ? 'carta_responsabilidad' : 'carta_comprador';
        $p = config("documentos_empresa.$clave");

        return Pdf::setOption(['isFontSubsettingEnabled' => true])->loadView($p['vista'], [
            'titulo' => $p['titulo'], 'subtitulo' => 'Para firmar', 'jcb' => config('jcb.empresa'), 'd' => $d,
        ])->setPaper('a4')->download($p['formato'].'.pdf');
    }

    public function store(Request $request): JsonResponse
    {
        $datos = $this->validar($request, [
            'acepta_terminos' => ['accepted'], 'acepta_datos' => ['accepted'], 'acepta_veracidad' => ['accepted'],
            'codigo_referido' => ['nullable', 'string', 'max:12'],
            // D-32: no hay autorregistro de fabricantes; JCB los invita.
            'invitacion' => ['required_if:tipo,fabricante', 'nullable', 'string', 'max:100'],
            'documentos' => ['nullable', 'array'],
            'documentos.*' => DocumentoService::reglasArchivo(),
        ]);

        $this->registro->registrar($datos, $request->file('documentos', []), $request->ip());

        return response()->json(['message' => 'Solicitud enviada. JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.'], 201);
    }

    /** Datos personales y de la empresa (D-32). Solo el rubro es opcional; la cuenta bancaria la da solo el fabricante. */
    private function validar(Request $request, array $extra = []): array
    {
        $fabricante = $request->input('tipo') === 'fabricante';
        $documento = (string) $request->input('contacto_tipo_documento');

        return $request->validate($extra + [
            'tipo' => ['required', Rule::in(['comprador', 'fabricante'])],
            'contacto_pais' => ['required', Rule::in(array_keys(RegistroService::DOCUMENTOS_POR_PAIS))],
            'contacto_tipo_documento' => ['required', Rule::in(RegistroService::DOCUMENTOS_POR_PAIS[$request->input('contacto_pais')] ?? [])],
            'contacto_documento' => ['required', 'string', 'max:30', 'regex:'.(RegistroService::FORMATO_DOCUMENTO[$documento] ?? '/^[A-Za-z0-9-]{5,20}$/')],
            'contacto_nombres' => ['required', 'string', 'max:55'],
            'contacto_apellidos' => ['required', 'string', 'max:60'],
            'contacto_cargo' => ['required', 'string', 'max:80'],
            'telefono' => self::reglasTelefono(true),
            'correo' => ['required', 'email', 'max:160', Rule::unique('users', 'email')],
            'razon_social' => ['required', 'string', 'max:160'],
            'identificador' => ['required', 'string', 'max:30', ...($fabricante ? ['regex:/^(10|15|16|17|20)\d{9}$/'] : [])],
            'rubro' => ['nullable', 'string', 'max:120'],
            'ciudad' => ['required', 'string', 'max:80'],
            'direccion' => ['required', 'string', 'max:200'],
            ...($fabricante ? [
                'banco' => ['required', 'string', 'max:80'],
                'cuenta_moneda' => ['required', Rule::in(['PEN', 'USD'])],
                'cuenta_numero' => ['required', 'string', 'max:30', 'regex:/^[0-9][0-9-]{5,}$/'],
                'cuenta_cci' => ['nullable', 'string', 'regex:/^\d{20}$/'],
                'sin_detracciones' => ['nullable', 'boolean'],
                'cuenta_detracciones' => [Rule::requiredIf(! $request->boolean('sin_detracciones')), 'nullable', 'string', 'max:20', 'regex:/^[0-9][0-9-]{5,}$/'],
            ] : []),
        ], [
            'identificador.regex' => 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.',
            'contacto_documento.regex' => RegistroService::AYUDA_DOCUMENTO[$documento] ?? 'Revisa el número del documento.',
            'contacto_tipo_documento.in' => 'Elige un documento del país indicado.',
            'telefono.regex' => self::MENSAJE_TELEFONO,
            ...self::MENSAJES_CUENTA,
            'cuenta_detracciones.required' => 'Escribe la cuenta de detracciones o marca que no tienes.',
            'acepta_terminos.accepted' => 'Debes leer y aceptar los términos y condiciones.',
            'acepta_datos.accepted' => 'Debes autorizar el uso de tus datos personales.',
            'acepta_veracidad.accepted' => 'Debes declarar que los datos y documentos son verdaderos.',
            'invitacion.required_if' => 'Para registrarte como fabricante necesitas la invitación de JCB. Ábrela desde el enlace de tu correo.',
            'correo.unique' => 'Ya existe una cuenta con ese correo.',
        ], ['identificador' => $fabricante ? 'RUC' : 'RIF', 'razon_social' => 'razón social', 'direccion' => 'dirección', 'documentos.*' => 'documento',
            'contacto_pais' => 'país', 'contacto_tipo_documento' => 'tipo de documento', 'contacto_documento' => 'número de documento',
            'contacto_nombres' => 'nombres', 'contacto_apellidos' => 'apellidos', 'contacto_cargo' => 'cargo', 'telefono' => 'teléfono'] + self::NOMBRES_CUENTA);
    }
}

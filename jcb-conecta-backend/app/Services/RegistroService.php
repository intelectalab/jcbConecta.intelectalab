<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Consentimiento;
use App\Models\Fabricante;
use App\Models\Invitacion;
use App\Models\Plan;
use App\Models\Rol;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Registro público de compradores y fabricantes ("Crear cuenta"). */
class RegistroService
{
    public const PAIS = ['comprador' => 'Venezuela', 'fabricante' => 'Perú'];

    /** D-32: documentos de identidad que se aceptan según el país de la persona. */
    public const DOCUMENTOS_POR_PAIS = [
        'Perú' => ['DNI', 'Carné de extranjería', 'Pasaporte'],
        'Venezuela' => ['Cédula', 'Pasaporte'],
        'Otro' => ['Pasaporte', 'Documento nacional'],
    ];

    public const FORMATO_DOCUMENTO = ['DNI' => '/^\d{8}$/', 'Cédula' => '/^[VEve]-?\d{6,9}$/', 'Carné de extranjería' => '/^[A-Za-z0-9]{9,12}$/', 'Pasaporte' => '/^[A-Za-z0-9]{6,12}$/'];

    public const AYUDA_DOCUMENTO = ['DNI' => 'El DNI tiene 8 dígitos.', 'Cédula' => 'Escribe la cédula con V o E, por ejemplo V-12345678.',
        'Carné de extranjería' => 'El carné tiene de 9 a 12 letras y números.', 'Pasaporte' => 'El pasaporte tiene de 6 a 12 letras y números.'];

    /** Documentos que se ofrecen al registrarse además de los obligatorios. Los demás se agregan después, en «Mi verificación». */
    private const OPCIONALES = ['foto_local'];

    public const IDENTIFICADOR = ['comprador' => 'RIF', 'fabricante' => 'RUC'];

    public function __construct(
        private readonly DocumentoService $documentos,
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly ReferidoService $referidos,
    ) {}

    public function opciones(): array
    {
        return collect(['comprador', 'fabricante'])->mapWithKeys(fn ($tipo) => [$tipo => [
            'pais' => self::PAIS[$tipo],
            'identificador' => self::IDENTIFICADOR[$tipo],
            'documentos_persona' => self::DOCUMENTOS_POR_PAIS, 'ayuda_documento' => self::AYUDA_DOCUMENTO,
            'documentos' => $this->documentos->tipos($tipo)->filter(fn ($t) => $t->obligatorio_registro || in_array($t->clave, self::OPCIONALES, true))
                ->map(fn ($t) => ['clave' => $t->clave, 'nombre' => $t->nombre, 'obligatorio' => $t->obligatorio_registro]
                    + DocumentoService::guia($t->clave))->values(),
        ]])->all();
    }

    public function invitacion(string $token): ?array
    {
        $inv = Invitacion::buscarVigente($token);

        return $inv ? ['nombre' => $inv->fabricante->razon_social, 'rubro' => $inv->fabricante->rubro, 'correo' => $inv->correo] : null;
    }

    /**
     * Crea la empresa (Pendiente o En revisión), su usuario desactivado hasta la aprobación,
     * sus documentos y los consentimientos aceptados.
     */
    public function registrar(array $datos, array $archivos, ?string $ip): Comprador|Fabricante
    {
        $tipo = $datos['tipo'];
        $this->validarIdentificador($tipo, $datos['identificador']);

        $invitacion = ! empty($datos['invitacion']) ? Invitacion::buscarVigente($datos['invitacion']) : null;
        if ($tipo === 'fabricante' && ! $invitacion) {
            throw ValidationException::withMessages(['invitacion' => 'La invitación no es válida o ya venció. Pide una nueva a JCB.']);
        }

        $faltantes = $this->documentos->tipos($tipo)->where('obligatorio_registro', true)
            ->reject(fn ($t) => isset($archivos[$t->clave]))->pluck('nombre');
        if ($faltantes->isNotEmpty()) {
            throw ValidationException::withMessages(['documentos' => 'Adjunta los documentos obligatorios: '.$faltantes->implode(', ').'.']);
        }

        $empresa = DB::transaction(function () use ($tipo, $datos, $invitacion, $ip) {
            $empresa = $tipo === 'fabricante' ? $this->crearFabricante($datos, $invitacion) : $this->crearComprador($datos);

            $user = User::create([
                'name' => $this->nombreCompleto($datos),
                'email' => $datos['correo'],
                'password' => Str::password(32),
                'rol_id' => Rol::where('clave', $tipo)->value('id'),
                $empresa->llaveUsuario() => $empresa->id,
                'activo' => false,
            ]);
            $terminos = config('jcb.terminos.version');
            foreach ([Consentimiento::TERMINOS => $terminos, Consentimiento::PRIVACIDAD => config('jcb.privacidad.version'), Consentimiento::VERACIDAD => $terminos] as $documento => $version) {
                Consentimiento::create(['user_id' => $user->id, 'documento' => $documento,
                    'version' => $version, 'aceptado_at' => now(), 'ip' => $ip]);
            }

            // Recomienda y gana: el código de quien lo recomendó deja el referido en "Registrado".
            $this->referidos->registrarConCodigo($datos['codigo_referido'] ?? null, $empresa);

            return $empresa;
        });

        foreach ($this->documentos->tipos($tipo) as $t) {
            if (isset($archivos[$t->clave])) {
                $this->documentos->guardar($empresa, $t, $archivos[$t->clave]);
            }
        }

        $etiqueta = $tipo === 'fabricante' ? 'Fabricante' : 'Comprador';
        $this->bitacora->registrar("Nueva solicitud de registro: {$empresa->razon_social} ({$etiqueta})", 'Registro', $empresa);
        $tipo === 'fabricante'
            ? $this->notificaciones->aModulo('evaluacion', "Nueva solicitud de registro: {$empresa->razon_social} (Fabricante)", '/evaluacion-fabricantes')
            : $this->notificaciones->aModulo('compradores', "Nueva solicitud de registro: {$empresa->razon_social} (Comprador)", '/compradores');

        return $empresa;
    }

    private function crearComprador(array $d): Comprador
    {
        return Comprador::create([
            'razon_social' => $d['razon_social'], 'rubro' => $d['rubro'] ?? null, 'direccion' => $d['direccion'], 'rif' => $d['identificador'], 'pais' => self::PAIS['comprador'],
            'ciudad' => $d['ciudad'], ...$this->persona($d), 'correo' => $d['correo'], 'telefono' => $d['telefono'],
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::PENDIENTE, 'fecha_alta' => today(),
        ]);
    }

    private function crearFabricante(array $d, Invitacion $invitacion): Fabricante
    {
        $datos = [
            'razon_social' => $d['razon_social'], 'ruc' => $d['identificador'], 'rubro' => $d['rubro'] ?? 'Por definir',
            'punto_produccion' => $d['direccion'],
            'ciudad' => $d['ciudad'], ...$this->persona($d), 'correo' => $d['correo'], 'telefono' => $d['telefono'],
            // La cuenta va a nombre de la empresa: el titular no se pregunta.
            'banco' => $d['banco'], 'cuenta_titular' => $d['razon_social'], 'cuenta_numero' => $d['cuenta_numero'], 'cuenta_cci' => $d['cuenta_cci'] ?? null,
            'cuenta_moneda' => $d['cuenta_moneda'], 'cuenta_detracciones' => ($d['sin_detracciones'] ?? false) ? null : $d['cuenta_detracciones'],
            'estado' => Fabricante::EN_REVISION,
        ];
        // Con bloqueo: la misma invitación no sirve para dos registros enviados a la vez.
        if (Invitacion::whereKey($invitacion->id)->lockForUpdate()->first()->usada_at) {
            throw ValidationException::withMessages(['invitacion' => 'La invitación ya se usó.']);
        }
        $fabricante = $invitacion->fabricante;
        $fabricante->update($datos);
        $invitacion->update(['usada_at' => now()]);

        return $fabricante;
    }

    private function nombreCompleto(array $d): string
    {
        return trim($d['contacto_nombres']).' '.trim($d['contacto_apellidos']);
    }

    /** Datos de quien representa a la empresa. «contacto» es su nombre completo, el que ya usan las demás pantallas. */
    private function persona(array $d): array
    {
        return ['contacto' => $this->nombreCompleto($d), 'contacto_cargo' => $d['contacto_cargo'],
            'contacto_documento' => mb_strtoupper($d['contacto_documento'])]
            + array_intersect_key($d, array_flip(Fabricante::PERSONA));
    }

    private function validarIdentificador(string $tipo, string $identificador): void
    {
        $existe = $tipo === 'fabricante'
            ? Fabricante::where('ruc', $identificador)->exists()
            : Comprador::where('rif', $identificador)->exists();
        if ($existe) {
            throw ValidationException::withMessages(['identificador' => 'Ya existe una empresa registrada con ese '.self::IDENTIFICADOR[$tipo].'.']);
        }
    }
}

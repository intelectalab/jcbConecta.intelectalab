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
            'documentos' => $this->documentos->tipos($tipo)
                ->map(fn ($t) => ['clave' => $t->clave, 'nombre' => $t->nombre, 'obligatorio' => $t->obligatorio_registro,
                    'modelo' => $t->clave === 'carta_responsabilidad' ? '/registro/carta-responsabilidad' : null])->values(),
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

        $faltantes = $this->documentos->tipos($tipo)->where('obligatorio_registro', true)
            ->reject(fn ($t) => isset($archivos[$t->clave]))->pluck('nombre');
        if ($faltantes->isNotEmpty()) {
            throw ValidationException::withMessages(['documentos' => 'Adjunta los documentos obligatorios: '.$faltantes->implode(', ').'.']);
        }

        $invitacion = ! empty($datos['invitacion']) ? Invitacion::buscarVigente($datos['invitacion']) : null;
        if (! empty($datos['invitacion']) && ! $invitacion) {
            throw ValidationException::withMessages(['invitacion' => 'La invitación no es válida o ya venció.']);
        }

        $empresa = DB::transaction(function () use ($tipo, $datos, $invitacion, $ip) {
            $empresa = $tipo === 'fabricante' ? $this->crearFabricante($datos, $invitacion) : $this->crearComprador($datos);

            $user = User::create([
                'name' => $datos['contacto'],
                'email' => $datos['correo'],
                'password' => Str::password(32),
                'rol_id' => Rol::where('clave', $tipo)->value('id'),
                $empresa->llaveUsuario() => $empresa->id,
                'activo' => false,
            ]);
            foreach ([Consentimiento::TERMINOS, Consentimiento::PRIVACIDAD] as $documento) {
                Consentimiento::create(['user_id' => $user->id, 'documento' => $documento,
                    'version' => config('jcb.privacidad.version'), 'aceptado_at' => now(), 'ip' => $ip]);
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
            'razon_social' => $d['razon_social'], 'rif' => $d['identificador'], 'pais' => self::PAIS['comprador'],
            'ciudad' => $d['ciudad'], 'contacto' => $d['contacto'], 'contacto_cargo' => $d['contacto_cargo'] ?? null, 'correo' => $d['correo'], 'telefono' => $d['telefono'],
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::PENDIENTE, 'fecha_alta' => today(),
        ]);
    }

    private function crearFabricante(array $d, ?Invitacion $invitacion): Fabricante
    {
        $datos = [
            'razon_social' => $d['razon_social'], 'ruc' => $d['identificador'], 'rubro' => $d['rubro'],
            'punto_produccion' => $d['punto_produccion'] ?? null,
            'ciudad' => $d['ciudad'], 'contacto' => $d['contacto'], 'contacto_cargo' => $d['contacto_cargo'] ?? null, 'correo' => $d['correo'], 'telefono' => $d['telefono'],
            ...collect(Fabricante::CUENTA)->mapWithKeys(fn ($c) => [$c => empty($d['banco']) && $c !== 'cuenta_detracciones' ? null : ($d[$c] ?? null)])->all(),
            'estado' => Fabricante::EN_REVISION,
        ];
        if ($invitacion) {
            $fabricante = $invitacion->fabricante;
            $fabricante->update($datos);
            $invitacion->update(['usada_at' => now()]);

            return $fabricante;
        }

        return Fabricante::create($datos + ['plan_id' => Plan::inicial('fabricante')->id, 'fecha_alta' => today()]);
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

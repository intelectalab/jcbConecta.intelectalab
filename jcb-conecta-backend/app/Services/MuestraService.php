<?php

namespace App\Services;

use App\Models\Muestra;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/** Muestras previas a la compra: Solicitada → Enviada (fabricante) → Recibida → Aprobada | Rechazada (comprador). */
class MuestraService
{
    public function __construct(
        private readonly BitacoraService $bitacora,
        private readonly NotificacionService $notificaciones,
        private readonly FiltroContactoService $filtro,
    ) {}

    public function ejecutar(Muestra $m, string $accion, User $user, ?string $guia): Muestra
    {
        [$origen, $parte, $destino] = Muestra::ACCIONES[$accion];
        $empresa = $user->empresa();
        $q = $m->cotizacion;
        $esParte = $empresa && $empresa->tipoEmpresa() === $parte
            && $empresa->id === ($parte === 'comprador' ? $q->comprador_id : $q->fabricante_id);
        if (! $esParte) {
            throw ValidationException::withMessages(['accion' => 'Esta acción le corresponde a la otra parte.']);
        }
        if ($m->estado !== $origen) {
            throw ValidationException::withMessages(['accion' => "La muestra está «{$m->estado}»."]);
        }
        if ($accion === 'enviar') {
            if (! $guia) {
                throw ValidationException::withMessages(['guia' => 'Indica el courier y la guía de seguimiento.']);
            }
            // E13: la guía la ve la otra parte; no puede llevar correos, canales ni enlaces.
            $this->filtro->exigirSinContacto(['guia' => $guia], permitirNumeros: true);
        }

        $m->update(['estado' => $destino] + match ($accion) {
            'enviar' => ['guia' => $guia, 'enviada_at' => now()],
            'recibir' => ['recibida_at' => now()],
            default => ['resuelta_at' => now()],
        });
        $this->bitacora->registrar("Muestra {$m->codigo} ({$q->codigo}): {$destino}", 'Muestras', $m);
        $contraparte = $parte === 'comprador' ? $q->fabricante : $q->comprador;
        $this->notificaciones->enviar($contraparte->usuarios()->get(), 'muestra', "Muestra {$m->codigo}: {$destino}", '/muestras');

        return $m;
    }
}

<?php

namespace App\Services;

use App\Models\Anticipo;
use App\Models\ChatApelacion;
use App\Models\ChatMensaje;
use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\ContratacionPublicidad;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Producto;
use App\Models\Referido;
use App\Models\Ticket;
use App\Models\User;

/**
 * Contadores del menú lateral: lo que espera una acción del usuario en cada módulo.
 * Cada regla es la misma que usa la pantalla del módulo (estado pendiente de ese módulo).
 */
class ContadoresService
{
    public function para(User $user): array
    {
        $e = $user->empresa();
        $reglas = $e instanceof Comprador ? [
            'carrito' => fn () => \App\Models\CarritoItem::where('comprador_id', $e->id)->count(),
            'mis_cotizaciones' => fn () => Cotizacion::where('comprador_id', $e->id)->where('estado', Cotizacion::RESPONDIDA)->count(),
            'ayuda' => fn () => Ticket::where('empresa_type', 'comprador')->where('empresa_id', $e->id)->where('estado', Ticket::RESPONDIDO)->count(),
        ] : ($e instanceof Fabricante ? [
            'solicitudes' => fn () => Cotizacion::where('fabricante_id', $e->id)->where('estado', Cotizacion::SOLICITADA)->count(),
            'ayuda' => fn () => Ticket::where('empresa_type', 'fabricante')->where('empresa_id', $e->id)->where('estado', Ticket::RESPONDIDO)->count(),
        ] : [
            'cotizaciones' => fn () => Cotizacion::where('estado', Cotizacion::SOLICITADA)->count(),
            'advance' => fn () => Anticipo::whereIn('estado', [Anticipo::PENDIENTE, Anticipo::EN_VERIFICACION])->count()
                + Orden::vigentes()->whereNotNull('saldo_registrado_at')->whereNull('saldo_pagado_at')->count(),
            'recepcion' => fn () => Orden::where('hito_actual', 4)->count(),
            'chat_revision' => fn () => ChatMensaje::where('estado', ChatMensaje::PENDIENTE)->count() + ChatApelacion::where('estado', ChatApelacion::PENDIENTE)->count(),
            'catalogo_moderacion' => fn () => Producto::where('estado', Producto::EN_REVISION)->count(),
            'evaluacion' => fn () => Fabricante::where('estado', Fabricante::EN_REVISION)->count(),
            'membresias' => fn () => Cobro::where('concepto', Cobro::MEMBRESIA)->where('estado', Cobro::PENDIENTE)->count(),
            'publicidad' => fn () => ContratacionPublicidad::where('estado', ContratacionPublicidad::SOLICITADO)->count(),
            // F2-6: consultas de la última semana sin respuesta o que no sirvieron, y aún sin ticket.
            'asistente' => fn () => \App\Models\ConsultaAsistente::where('created_at', '>=', now()->subDays(7))->whereNull('ticket_id')
                ->where(fn ($q) => $q->whereNull('conocimiento_id')->orWhere('util', false))->count(),
            'whatsapp' => fn () => \App\Models\MensajeWhatsapp::where('estado', \App\Models\MensajeWhatsapp::FALLIDO)->where('created_at', '>=', now()->subDays(7))->count(),
            'referidos' => fn () => Referido::whereIn('estado', [Referido::REGISTRADO, Referido::EN_EVALUACION])->count(),
            'ayuda' => fn () => Ticket::where('estado', Ticket::ABIERTO)->count(),
        ]);

        return collect($reglas)->filter(fn ($_, $modulo) => $user->puedeUsarModulo($modulo))
            ->map(fn ($regla) => $regla())->filter()->all();
    }
}

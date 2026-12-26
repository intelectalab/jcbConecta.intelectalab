<?php

namespace Tests;

use App\Models\Anticipo;
use App\Models\Orden;
use App\Models\PuntoControl;
use App\Models\Rol;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Sanctum\Sanctum;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected function crearUsuario(string $rol = Rol::ADMINISTRADOR, array $datos = []): User
    {
        static $n = 0;
        $n++;

        return User::create($datos + [
            'name' => "Usuario {$n}",
            'email' => "usuario{$n}@prueba.local",
            'password' => 'Clave-Prueba-123',
            'rol_id' => Rol::where('clave', $rol)->value('id'),
            'activo' => true,
        ]);
    }

    protected function actuarComo(string $rol = Rol::ADMINISTRADOR): User
    {
        $user = $this->crearUsuario($rol);
        Sanctum::actingAs($user, ['acceso']);

        return $user;
    }

    /** Términos aceptados por ambas partes, sin pasar por la interfaz. */
    protected function aceptarTerminos(Orden $o): void
    {
        foreach (['comprador', 'fabricante'] as $parte) {
            $o->terminos()->create(['parte' => $parte, 'user_id' => User::value('id'), 'aceptado_at' => now()]);
        }
    }

    /** Anticipo ya comprometido a la orden por ese monto (por defecto, el total: sin saldo pendiente). */
    protected function cobrar(Orden $o, ?float $monto = null): Anticipo
    {
        static $n = 0;
        $n++;

        return Anticipo::create(['codigo' => "AN-T{$n}", 'comprador_id' => $o->comprador_id, 'orden_id' => $o->id, 'monto' => $monto ?? $o->total_comprador,
            'referencia' => "PRUEBA-{$n}", 'referencia_clave' => "PRUEBA{$n}", 'fecha_pago' => today(), 'estado' => Anticipo::COMPROMETIDO]);
    }

    /** D-34: otra persona confirma el pago del saldo que se registró. Deja como usuario actual a Gerencia. */
    protected function confirmarSaldo(Orden $o): void
    {
        $this->actuarComo('gerencia');
        $this->postJson("/api/ordenes/{$o->id}/saldo/decision", ['accion' => 'confirmar'])->assertOk();
    }

    /** Datos completos del registro (D-32), sin documentos. */
    protected function datosRegistro(string $tipo, array $extra = []): array
    {
        return $extra + ($tipo === 'fabricante' ? [
            'contacto_pais' => 'Perú', 'contacto_tipo_documento' => 'DNI', 'contacto_documento' => '45678912', 'contacto_nombres' => 'Rosa', 'contacto_apellidos' => 'Pérez Quispe',
            'telefono' => '+51 987 654 321', 'correo' => 'rosa@textiles.test', 'razon_social' => 'Textiles Prueba SAC', 'identificador' => '20999999991',
            'ciudad' => 'Lima', 'direccion' => 'Jr. Gamarra 1', 'rubro' => 'Polos',
            'banco' => 'BCP', 'cuenta_moneda' => 'PEN', 'cuenta_numero' => '191-0000000-0-00', 'cuenta_detracciones' => '00-000-000000',
        ] : [
            'contacto_pais' => 'Venezuela', 'contacto_tipo_documento' => 'Cédula', 'contacto_documento' => 'V-12345678', 'contacto_nombres' => 'Luis', 'contacto_apellidos' => 'Rojas Díaz',
            'telefono' => '+58 412 1234567', 'correo' => 'luis@dp.test', 'razon_social' => 'Distribuidora Prueba', 'identificador' => 'J-123',
            'ciudad' => 'Caracas', 'direccion' => 'Av. Bolívar 20',
        ]) + ['tipo' => $tipo, 'contacto_cargo' => 'Gerente', 'acepta_terminos' => '1', 'acepta_datos' => '1', 'acepta_veracidad' => '1'];
    }

    /** F2-3: resultado «conforme» para cada punto de control activo de la inspección. */
    protected function puntosConformes(): array
    {
        return PuntoControl::where('activo', true)->pluck('id')
            ->map(fn ($id) => ['punto_control_id' => $id, 'conforme' => true])->all();
    }
}

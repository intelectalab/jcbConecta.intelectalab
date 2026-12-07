<?php

namespace Tests\Feature;

use App\Models\Bitacora;
use App\Models\Rol;
use App\Notifications\EnlaceContrasena;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class EquipoTest extends TestCase
{
    public function test_agregar_usuario_envia_enlace_y_registra_bitacora(): void
    {
        Notification::fake();
        $this->actuarComo();
        $rol = Rol::where('clave', 'finanzas')->first();

        $this->postJson('/api/equipo', ['nombre' => 'Ana Pérez', 'correo' => 'ana@prueba.local', 'rol_id' => $rol->id])->assertCreated();

        $nuevo = \App\Models\User::where('email', 'ana@prueba.local')->first();
        Notification::assertSentTo($nuevo, EnlaceContrasena::class, fn ($n) => $n->tipo === EnlaceContrasena::CREAR);
        $this->assertTrue(Bitacora::where('accion', 'like', '%Ana Pérez%')->exists());
    }

    public function test_no_se_puede_asignar_rol_de_comprador_a_un_interno(): void
    {
        $this->actuarComo();
        $rol = Rol::where('clave', 'comprador')->first();
        $this->postJson('/api/equipo', ['nombre' => 'X', 'correo' => 'x@prueba.local', 'rol_id' => $rol->id])
            ->assertStatus(422)->assertJsonValidationErrors('rol_id');
    }

    public function test_no_puede_desactivarse_a_si_mismo(): void
    {
        $yo = $this->actuarComo();
        $this->patchJson("/api/equipo/{$yo->id}", ['activo' => false])->assertStatus(422);
    }

    public function test_debe_quedar_un_administrador_activo(): void
    {
        $this->actuarComo('gerencia');
        // Gerencia no tiene el módulo equipo: se prueba la regla directamente con el servicio.
        $admin = $this->crearUsuario();
        $otro = $this->crearUsuario('gerencia');
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        app(\App\Services\EquipoService::class)->actualizar($otro, $admin, ['activo' => false]);
    }

    public function test_desactivar_cierra_sus_sesiones(): void
    {
        $this->actuarComo();
        $otro = $this->crearUsuario('compras');
        $otro->createToken('acceso', ['acceso']);
        $this->patchJson("/api/equipo/{$otro->id}", ['activo' => false])->assertOk();
        $this->assertSame(0, $otro->tokens()->count());
    }
}

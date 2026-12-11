<?php

namespace Tests;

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

    /** F2-3: resultado «conforme» para cada punto de control activo de la inspección. */
    protected function puntosConformes(): array
    {
        return \App\Models\PuntoControl::where('activo', true)->pluck('id')
            ->map(fn ($id) => ['punto_control_id' => $id, 'conforme' => true])->all();
    }
}

<?php

namespace Tests\Feature;

use App\Models\Rol;
use Tests\TestCase;

class PermisosYMenuTest extends TestCase
{
    public function test_menu_del_administrador_incluye_modulos_de_control(): void
    {
        $this->actuarComo(Rol::ADMINISTRADOR);
        $r = $this->getJson('/api/menu')->assertOk();
        $claves = collect($r->json('secciones'))->flatMap(fn ($s) => collect($s['items'])->pluck('clave'))->all();
        foreach (['bitacora', 'equipo', 'configuracion', 'papelera', 'cuenta', 'fabricantes', 'evaluacion', 'compradores', 'membresias'] as $m) {
            $this->assertContains($m, $claves);
        }
        $this->assertNotContains('membresia', $claves, 'Mi membresía es solo para empresas.');
    }

    public function test_comercial_no_accede_a_equipo_ni_configuracion(): void
    {
        $this->actuarComo('comercial');
        $this->getJson('/api/equipo')->assertStatus(403);
        $this->putJson('/api/configuracion', ['valores' => ['comision_a' => 1]])->assertStatus(403);
        $claves = collect($this->getJson('/api/menu')->assertOk()->json('secciones'))->flatMap(fn ($s) => collect($s['items'])->pluck('clave'));
        $this->assertContains('cuenta', $claves);
        $this->assertNotContains('equipo', $claves);
        $this->assertNotContains('configuracion', $claves);
    }

    public function test_comprador_solo_ve_su_cuenta(): void
    {
        $this->actuarComo(Rol::TIPO_COMPRADOR);
        $this->getJson('/api/bitacora')->assertStatus(403);
        $this->getJson('/api/cuenta/preferencias')->assertOk()->assertJsonCount(count(config('notificaciones.eventos')));
    }
}

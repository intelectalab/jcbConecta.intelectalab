<?php

namespace Tests\Feature;

use App\Models\Bitacora;
use App\Services\ConfiguracionService;
use LogicException;
use Tests\TestCase;

class ConfiguracionYBitacoraTest extends TestCase
{
    public function test_valida_rango_y_registra_cambio(): void
    {
        $this->actuarComo();
        $this->putJson('/api/configuracion', ['valores' => ['comision_a' => 150]])->assertStatus(422);
        $this->putJson('/api/configuracion', ['valores' => ['comision_a' => 7.5, 'filtro_chat' => false]])->assertOk();

        $config = app(ConfiguracionService::class);
        $this->assertSame(7.5, $config->valor('comision_a'));
        $this->assertFalse($config->valor('filtro_chat'));
        $this->assertTrue(Bitacora::where('modulo', 'Configuración')->where('accion', 'like', '%de 6 a 7.5%')->exists());
    }

    public function test_bitacora_es_inmutable(): void
    {
        $b = app(\App\Services\BitacoraService::class)->registrar('Prueba', 'Pruebas');
        $this->expectException(LogicException::class);
        $b->update(['accion' => 'cambiada']);
    }

    public function test_bitacora_filtra_por_texto(): void
    {
        $this->actuarComo();
        app(\App\Services\BitacoraService::class)->registrar('Acción especial', 'Pruebas');
        app(\App\Services\BitacoraService::class)->registrar('Otra cosa', 'Pruebas');
        $this->getJson('/api/bitacora?q=especial')->assertOk()->assertJsonPath('total', 1);
    }
}

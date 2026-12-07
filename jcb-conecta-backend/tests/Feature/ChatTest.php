<?php

namespace Tests\Feature;

use App\Models\ChatMensaje;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\User;
use App\Services\FiltroContactoService;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    private User $userComp;

    private User $userFab;

    private Fabricante $fab;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $comp = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $comp->id]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
    }

    private function abrirHilo(): int
    {
        Sanctum::actingAs($this->userComp, ['acceso']);

        return $this->postJson('/api/chat/hilos', ['fabricante_id' => $this->fab->id])->assertOk()->json('id');
    }

    public function test_filtro_detecta_contactos_sin_confundir_fechas_ni_cantidades(): void
    {
        $f = app(FiltroContactoService::class);
        $this->assertSame('Número de teléfono / WhatsApp', $f->detectar('Escríbeme +51 987 654 321'));
        $this->assertSame('Correo electrónico', $f->detectar('mi correo es compras@empresa.com'));
        $this->assertSame('Canal de contacto externo', $f->detectar('hablemos por whatsapp'));
        $this->assertSame('Enlace externo', $f->detectar('mira www.tienda.com/polos'));
        $this->assertNull($f->detectar('Necesito 600 polos para el 2026-12-20, total 1.250.000'));
        $this->assertSame('Tel [dato oculto] o [dato oculto]', $f->ocultar('Tel +51 987 654 321 o yo@x.com'));
    }

    public function test_mensaje_normal_se_publica_y_avisa_a_la_contraparte(): void
    {
        $h = $this->abrirHilo();
        $this->postJson("/api/chat/hilos/{$h}/mensajes", ['texto' => '¿Pueden entregar 600 polos en 3 colores?'])->assertCreated()->assertJsonPath('retenido', false);

        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->getJson("/api/chat/hilos/{$h}")->assertOk()->assertJsonCount(1, 'mensajes')->assertJsonPath('contraparte', 'Distribuidora');
        $this->assertTrue($this->userFab->notificaciones()->where('evento', 'mensaje_chat')->exists());
    }

    public function test_mensaje_con_contacto_se_retiene_y_jcb_lo_aprueba_ocultando(): void
    {
        $h = $this->abrirHilo();
        $this->postJson("/api/chat/hilos/{$h}/mensajes", ['texto' => 'Escríbeme al WhatsApp +58 412 555 0101'])->assertCreated()->assertJsonPath('retenido', true);
        $m = ChatMensaje::firstOrFail();
        $this->assertSame(ChatMensaje::PENDIENTE, $m->estado);

        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->getJson("/api/chat/hilos/{$h}")->assertJsonCount(0, 'mensajes');

        $this->actuarComo('comercial');
        $this->getJson('/api/chat-revision')->assertJsonPath('retenidos.0.estado', 'Pendiente');
        $this->postJson("/api/chat-revision/mensajes/{$m->id}/revisar", ['aprobar' => true])->assertOk();

        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->getJson("/api/chat/hilos/{$h}")->assertJsonPath('mensajes.0.texto', 'Escríbeme al WhatsApp [dato oculto]');
    }

    public function test_apelacion_de_un_mensaje_bloqueado(): void
    {
        $h = $this->abrirHilo();
        $this->postJson("/api/chat/hilos/{$h}/mensajes", ['texto' => 'mi correo compras@empresa.com'])->assertCreated();
        $m = ChatMensaje::firstOrFail();
        $this->actuarComo();
        $this->postJson("/api/chat-revision/mensajes/{$m->id}/revisar", ['aprobar' => false])->assertOk();

        Sanctum::actingAs($this->userComp, ['acceso']);
        $this->postJson("/api/chat/mensajes/{$m->id}/apelar", ['motivo' => 'Era el correo para la factura'])->assertOk();
        $this->postJson("/api/chat/mensajes/{$m->id}/apelar", ['motivo' => 'otra vez'])->assertStatus(422);

        $this->actuarComo();
        $id = $this->getJson('/api/chat-revision')->json('apelaciones.0.id');
        $this->postJson("/api/chat-revision/apelaciones/{$id}", ['aceptar' => true])->assertOk();
        $this->assertSame(ChatMensaje::APROBADO, $m->fresh()->estado);
        $this->assertSame('mi correo [dato oculto]', $m->fresh()->texto_publicado);
    }

    public function test_conversaciones_ajenas_no_se_ven_y_jcb_solo_lee(): void
    {
        $h = $this->abrirHilo();
        $otro = Comprador::create(['razon_social' => 'Otro', 'rif' => 'J-2', 'pais' => 'Venezuela', 'ciudad' => 'X', 'contacto' => 'x',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        Sanctum::actingAs($this->crearUsuario('comprador', ['comprador_id' => $otro->id]), ['acceso']);
        $this->getJson("/api/chat/hilos/{$h}")->assertStatus(404);
        $this->postJson("/api/chat/hilos/{$h}/mensajes", ['texto' => 'hola'])->assertStatus(404);

        $this->actuarComo('comercial');
        $this->getJson("/api/chat-revision/hilos/{$h}")->assertOk();
        $this->postJson("/api/chat/hilos/{$h}/mensajes", ['texto' => 'hola'])->assertStatus(403);
    }
}

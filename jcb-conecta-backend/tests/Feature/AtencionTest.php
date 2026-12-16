<?php

namespace Tests\Feature;

use App\Models\Comprador;
use App\Models\Conocimiento;
use App\Models\ConsultaAsistente;
use App\Models\Fabricante;
use App\Models\MensajeWhatsapp;
use App\Models\Plan;
use App\Models\PlantillaWhatsapp;
use App\Models\Ticket;
use App\Models\User;
use App\Services\NotificacionService;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-6 Atención y comunicación: asistente con derivación a ticket (D-15 a D-18), WhatsApp (D-19 a D-21) e indicadores (D-22). */
class AtencionTest extends TestCase
{
    private User $comprador;

    private User $fabricante;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $c = Comprador::create(['razon_social' => 'Distribuidora Uno', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->comprador = $this->crearUsuario('comprador', ['comprador_id' => $c->id, 'name' => 'Luis Pérez']);
        $f = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $this->fabricante = $this->crearUsuario('fabricante', ['fabricante_id' => $f->id]);
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    public function test_el_asistente_responde_por_palabras_clave_segun_el_tipo_de_usuario(): void
    {
        $this->como($this->comprador);
        $temas = collect($this->getJson('/api/asistente/temas')->assertOk()->json('temas'))->pluck('pregunta');
        $this->assertContains('¿Cómo funciona el anticipo?', $temas);
        $this->assertNotContains('¿Cuánto puede durar el video de un producto?', $temas, 'Es un tema solo para fabricantes.');

        $r = $this->postJson('/api/asistente/preguntar', ['pregunta' => '¿Cómo registro los anticipos?'])->assertOk();
        $this->assertSame([true, '¿Cómo funciona el anticipo?'], [$r->json('encontrada'), $r->json('pregunta')]);
        $this->postJson('/api/asistente/preguntar', ['pregunta' => 'quiero cancelar mi pedido'])->assertJsonPath('pregunta', '¿Puedo cancelar una orden?');
        // E37: verbos conjugados y empates entre temas.
        $this->postJson('/api/asistente/preguntar', ['pregunta' => '¿Cómo cancelo mi pedido?'])->assertJsonPath('pregunta', '¿Puedo cancelar una orden?');
        $this->postJson('/api/asistente/preguntar', ['pregunta' => '¿cómo pago mi plan?'])->assertJsonPath('pregunta', '¿Cómo pago o renuevo mi plan?');
        $this->postJson('/api/asistente/preguntar', ['pregunta' => '¿cómo pago el anticipo?'])->assertJsonPath('pregunta', '¿Cómo funciona el anticipo?');
        $this->postJson('/api/asistente/preguntar', ['pregunta' => 'hola, buenas tardes'])->assertJsonPath('encontrada', false);

        // Los límites de video se leen de los planes.
        $this->como($this->fabricante);
        $r = $this->postJson('/api/asistente/preguntar', ['pregunta' => '¿cuánto dura el video?'])->assertOk();
        $this->assertStringContainsString(Plan::where('tipo', 'fabricante')->orderBy('orden')->first()->nombre.': ', $r->json('respuesta'));
        $this->assertStringNotContainsString('{videos}', $r->json('respuesta'));
        $this->assertSame(7, ConsultaAsistente::count());
    }

    public function test_hablar_con_un_asesor_crea_un_ticket_y_jcb_ve_la_consulta(): void
    {
        $this->como($this->comprador);
        $id = $this->postJson('/api/asistente/preguntar', ['pregunta' => 'necesito factura con dos razones sociales'])->assertOk()->json('consulta_id');
        $this->postJson("/api/asistente/consultas/{$id}/valorar", ['util' => false])->assertOk();

        // Otro usuario no puede usar la consulta.
        $this->como($this->fabricante);
        $this->postJson("/api/asistente/consultas/{$id}/derivar")->assertForbidden();

        $this->como($this->comprador);
        $this->postJson("/api/asistente/consultas/{$id}/derivar", ['detalle' => 'Es para la orden de diciembre.'])->assertCreated();
        $t = Ticket::latest('id')->firstOrFail();
        $this->assertStringStartsWith('Consulta del asistente: necesito factura', $t->asunto);
        $this->assertStringContainsString('El asistente no encontró respuesta.', $t->mensajes()->first()->mensaje);
        $this->postJson("/api/asistente/consultas/{$id}/derivar")->assertUnprocessable();

        $this->actuarComo('administrador');
        $c = collect($this->getJson('/api/asistente/consultas')->assertOk()->json())->firstWhere('id', $id);
        $this->assertSame([null, false, $t->codigo, 'Comprador'], [$c['respuesta'], $c['util'], $c['ticket'], $c['tipo']]);
    }

    public function test_jcb_edita_la_base_y_la_prueba(): void
    {
        $this->actuarComo('administrador');
        $this->postJson('/api/asistente/base', ['pregunta' => '¿Emiten factura?', 'palabras_clave' => 'de la', 'respuesta' => 'Sí.', 'aplica_a' => 'ambos', 'activo' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('palabras_clave');
        $this->postJson('/api/asistente/base', ['pregunta' => '¿Emiten factura?', 'palabras_clave' => 'factura facturacion razon social', 'respuesta' => 'Sí, JCB emite la factura.',
            'aplica_a' => 'comprador', 'activo' => true])->assertCreated();
        $this->postJson('/api/asistente/probar', ['pregunta' => 'factura con dos razones sociales', 'aplica_a' => 'comprador'])->assertJsonPath('pregunta', '¿Emiten factura?');
        $this->postJson('/api/asistente/probar', ['pregunta' => 'factura', 'aplica_a' => 'fabricante'])->assertJsonPath('encontrada', false);

        $c = Conocimiento::where('pregunta', '¿Emiten factura?')->first();
        $this->putJson("/api/asistente/base/{$c->id}", ['pregunta' => '¿Emiten factura?', 'palabras_clave' => 'factura', 'respuesta' => 'Sí.', 'aplica_a' => 'comprador', 'activo' => false])->assertOk();
        $this->postJson('/api/asistente/probar', ['pregunta' => 'factura', 'aplica_a' => 'comprador'])->assertJsonPath('encontrada', false);
        $this->deleteJson("/api/asistente/base/{$c->id}")->assertOk();
        $this->assertSoftDeleted($c);

        // Comercial edita la base; el comprador no.
        $this->actuarComo('comercial');
        $this->getJson('/api/asistente/base')->assertOk();
        $this->como($this->comprador);
        $this->getJson('/api/asistente/base')->assertForbidden();
    }

    public function test_whatsapp_solo_a_quien_acepto_y_eligio_el_evento_en_modo_prueba(): void
    {
        $avisos = app(NotificacionService::class);
        $this->como($this->comprador);
        $this->putJson('/api/cuenta/whatsapp', ['numero' => '0412-123', 'acepto' => true])->assertUnprocessable()->assertJsonValidationErrors('numero');
        $this->putJson('/api/cuenta/whatsapp', ['numero' => '+58 412 1234567'])->assertUnprocessable()->assertJsonValidationErrors('acepto');

        // Sin aceptar no llega nada aunque el evento esté elegido.
        $this->putJson('/api/cuenta/preferencias', ['preferencias' => [['evento' => 'cotizacion_respondida', 'app' => true, 'correo' => false, 'whatsapp' => true]]])->assertOk();
        $avisos->enviar($this->comprador->fresh(), 'cotizacion_respondida', 'Tu cotización CT-0001 fue respondida.');
        $this->assertSame(0, MensajeWhatsapp::count());

        $this->putJson('/api/cuenta/whatsapp', ['numero' => '+58 412 1234567', 'acepto' => true])->assertOk();
        $this->getJson('/api/cuenta/whatsapp')->assertJsonPath('numero', '+584121234567')->assertJsonPath('prueba', true);
        $this->assertDatabaseHas('consentimientos', ['user_id' => $this->comprador->id, 'documento' => 'whatsapp', 'version' => '+584121234567']);
        $this->getJson('/api/cuenta/preferencias')->assertJsonFragment(['evento' => 'cotizacion_respondida', 'whatsapp' => true]);

        $avisos->enviar($this->comprador->fresh(), 'cotizacion_respondida', 'Tu cotización CT-0001 fue respondida.');
        $m = MensajeWhatsapp::sole();
        $this->assertSame([MensajeWhatsapp::SIMULADO, '+584121234567', 'Hola Luis, Tu cotización CT-0001 fue respondida. Revisa el detalle en JCB CONECTA.'],
            [$m->estado, $m->telefono, $m->texto]);

        // Evento no elegido, plantilla inactiva o aceptación retirada: no se envía.
        $avisos->enviar($this->comprador->fresh(), 'avance_orden', 'OC-1 avanzó.');
        $this->putJson('/api/cuenta/preferencias', ['preferencias' => [['evento' => 'novedades', 'app' => true, 'correo' => false, 'whatsapp' => true]]])->assertOk();
        $avisos->enviar($this->comprador->fresh(), 'novedades', 'Nueva función.');
        $this->deleteJson('/api/cuenta/whatsapp')->assertOk();
        $avisos->enviar($this->comprador->fresh(), 'cotizacion_respondida', 'Otra.');
        $this->assertSame(1, MensajeWhatsapp::count());
    }

    public function test_jcb_edita_las_plantillas_envia_una_prueba_y_en_modo_meta_llama_a_la_api(): void
    {
        $p = PlantillaWhatsapp::where('evento', 'cotizacion_respondida')->firstOrFail();
        $this->actuarComo('comercial');
        $this->getJson('/api/whatsapp')->assertOk()->assertJsonPath('canal.modo', 'prueba');
        $this->putJson("/api/whatsapp/plantillas/{$p->id}", ['nombre_meta' => 'x', 'idioma' => 'es', 'texto' => 'Hola {aviso}', 'activo' => true])->assertForbidden();

        $this->actuarComo('administrador');
        $this->putJson("/api/whatsapp/plantillas/{$p->id}", ['nombre_meta' => 'jcb_cotizacion', 'idioma' => 'es', 'texto' => 'Hola {nombre}', 'activo' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('texto');
        $this->putJson("/api/whatsapp/plantillas/{$p->id}", ['nombre_meta' => 'jcb_cotizacion', 'idioma' => 'es', 'texto' => 'Hola {nombre}: {aviso}', 'activo' => true])->assertOk();
        $this->postJson('/api/whatsapp/prueba', ['telefono' => '+51 987 654 321', 'plantilla_id' => $p->id])->assertOk();
        $this->assertTrue(MensajeWhatsapp::where('prueba', true)->where('estado', MensajeWhatsapp::SIMULADO)->where('telefono', '+51987654321')->exists());

        // Modo meta: envía la plantilla aprobada con los dos parámetros.
        config(['services.whatsapp.modo' => 'meta', 'services.whatsapp.token' => 'token-prueba', 'services.whatsapp.numero_id' => '123']);
        Http::fake(['graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid.X']]])]);
        $this->postJson('/api/whatsapp/prueba', ['telefono' => '+51987654321', 'plantilla_id' => $p->id])->assertOk();
        $m = MensajeWhatsapp::latest('id')->first();
        $this->assertSame([MensajeWhatsapp::ENVIADO, 'wamid.X'], [$m->estado, $m->id_meta]);
        Http::assertSent(fn ($r) => $r['template']['name'] === 'jcb_cotizacion' && $r['to'] === '51987654321'
            && $r['template']['components'][0]['parameters'][1]['text'] === 'Este es un mensaje de prueba de JCB CONECTA.');
    }

    public function test_reportes_y_centro_de_control_traen_los_indicadores_de_la_fase_2(): void
    {
        $this->actuarComo('administrador');
        $f = $this->getJson('/api/reportes')->assertOk()->json('fase2');
        $this->assertSame(['abiertos' => 0, 'vencidos' => 0], $f['reclamos']);
        $this->assertSame(['cantidad' => 0, 'monto' => 0], $f['cobros']['membresia']);
        $this->assertNull($f['cumplimiento']['pct']);
        $this->getJson('/api/centro-control')->assertOk()->assertJsonStructure(['fase2' => ['cumplimiento', 'reclamos', 'consolidados_en_curso', 'modalidad', 'publicidad_activa', 'asistente']]);
    }
}

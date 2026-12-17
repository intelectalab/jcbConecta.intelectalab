<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Muestra;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\User;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MotorComercialTest extends TestCase
{
    private Fabricante $fab;

    private Comprador $comp;

    private User $userFab;

    private User $userComp;

    private Producto $prod;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $this->comp = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $this->comp->id]);
        $this->prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 4.80, 'pedido_minimo' => 120, 'estado' => Producto::PUBLICADO]);
    }

    private function comoComprador(): void
    {
        Sanctum::actingAs($this->userComp, ['acceso']);
    }

    private function comoFabricante(): void
    {
        Sanctum::actingAs($this->userFab, ['acceso']);
    }

    private function solicitar(array $extra = []): Cotizacion
    {
        $this->comoComprador();
        $id = $this->postJson('/api/cotizaciones', $extra + ['producto_id' => $this->prod->id, 'cantidad' => 600])->assertCreated()->json('id');

        return Cotizacion::findOrFail($id);
    }

    private function responder(Cotizacion $q, array $extra = []): void
    {
        $this->comoFabricante();
        $this->postJson("/api/cotizaciones/{$q->id}/responder", $extra + [
            'escalas' => [['desde' => 120, 'precio' => 4.80], ['desde' => 360, 'precio' => 4.60], ['desde' => 960, 'precio' => 4.40]],
            'plazo_dias' => 18, 'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false,
        ])->assertOk();
    }

    public function test_solicitud_respuesta_con_escalas_y_aceptacion_crea_la_orden(): void
    {
        $q = $this->solicitar(['solicita_muestra' => true, 'indicaciones' => 'Negro y blanco']);
        $this->assertSame('CT-0001', $q->codigo);
        $this->assertSame(Muestra::SOLICITADA, $q->muestra->estado);
        $this->assertTrue($this->userFab->notificaciones()->where('texto', 'like', '%CT-0001%')->exists());

        $this->responder($q);
        $q->refresh();
        $this->assertSame(Cotizacion::RESPONDIDA, $q->estado);
        $this->assertSame('4.60', $q->precio_unitario, 'Para 600 u. aplica la escala desde 360.');

        $this->comoComprador();
        $this->getJson("/api/cotizaciones/{$q->id}")->assertOk()
            ->assertJsonPath('modalidades.A.total_comprador', 2925.6)   // 600 x 4,60 = 2760 + 6 %
            ->assertJsonPath('modalidades.B.total_comprador', 3091.2);  // 2760 + 12 %
        $this->postJson("/api/cotizaciones/{$q->id}/aceptar", ['modalidad' => 'B'])->assertOk();

        $o = Orden::firstOrFail();
        $this->assertMatchesRegularExpression('/^OC-\d{4}-001$/', $o->codigo);
        $this->assertSame('B', $o->modalidad);
        $this->assertSame('12.00', $o->porcentaje_jcb);
        $this->assertSame('3091.20', $o->total_comprador);
        $this->assertSame(Cotizacion::ACEPTADA, $q->fresh()->estado);

        // El % queda congelado: cambiar la configuración no altera la orden (P-03).
        $this->actuarComo();
        $this->putJson('/api/configuracion', ['valores' => ['margen_b' => 20]])->assertOk();
        $this->assertSame('3091.20', $o->fresh()->total_comprador);
    }

    public function test_e24_precio_con_impuesto_se_guarda_con_su_indicador_y_se_calcula_sin_impuesto(): void
    {
        $q = $this->solicitar();
        // 5,90 con IGV 18 % = 5,00 sin impuesto.
        $this->responder($q, ['precio_incluye_impuesto' => true, 'escalas' => [['desde' => 120, 'precio' => 5.90]]]);
        $q->refresh();
        $this->assertSame('5.90', $q->precio_unitario);
        $this->assertTrue($q->precio_incluye_impuesto);
        $this->assertTrue($q->escalas->first()->precio_incluye_impuesto);

        $this->comoComprador();
        $this->getJson("/api/cotizaciones/{$q->id}")->assertOk()
            ->assertJsonPath('precio', 5)->assertJsonPath('escalas.0.precio', 5)
            ->assertJsonPath('modalidades.A.total_comprador', 3180);   // 600 x 5,00 = 3000 + 6 %
        $this->postJson("/api/cotizaciones/{$q->id}/aceptar", ['modalidad' => 'A'])->assertOk();
        $o = Orden::firstOrFail();
        $this->assertTrue($o->precio_incluye_impuesto);
        $this->assertSame('3000.00', $o->valor_mercaderia);

        // El precio sin impuesto de la orden queda congelado: no cambia si después se modifica la tasa.
        $this->actuarComo();
        $this->putJson('/api/configuracion', ['valores' => ['impuesto_tasa' => 10]])->assertOk();
        $this->assertSame(5.0, $o->fresh()->precioSinImpuesto());
        $this->getJson("/api/ordenes/{$o->id}")->assertOk()->assertJsonPath('montos.precio_unitario', 5);
    }

    public function test_pedido_minimo_limite_del_plan_y_datos_de_contacto(): void
    {
        $this->comoComprador();
        $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 50])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'El pedido mínimo es 120 unidades (tienes 50).');
        $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 200, 'indicaciones' => 'Llámame al +58 412 555 0101'])
            ->assertStatus(422)->assertJsonValidationErrors('indicaciones');

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 200])->assertCreated();
        }
        $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 200])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'Alcanzaste el límite de cotizaciones de tu plan Starter. Mejora tu membresía.');
    }

    public function test_cotizacion_por_tallas_suma_las_variantes(): void
    {
        $q = $this->solicitar(['cantidad' => null, 'incoterm' => 'FOB Callao', 'variantes' => [
            ['color' => 'Negro', 'talla' => 'M', 'cantidad' => 100], ['color' => 'Blanco', 'talla' => 'L', 'cantidad' => 50],
            ['color' => 'Azul', 'talla' => 'S', 'cantidad' => 0],
        ]]);
        $this->assertSame(150, $q->cantidad);
        $this->assertSame(2, $q->variantes()->count());
    }

    public function test_contraoferta_bloquea_aceptar_y_al_aceptarla_cambia_el_precio(): void
    {
        $q = $this->solicitar();
        $this->responder($q);
        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q->id}/contraoferta", ['precio' => 4.40, 'comentario' => 'Recompra mensual'])->assertOk();
        $this->postJson("/api/cotizaciones/{$q->id}/contraoferta", ['precio' => 4.30])->assertStatus(422);
        $this->postJson("/api/cotizaciones/{$q->id}/aceptar", ['modalidad' => 'A'])->assertStatus(422)
            ->assertJsonPath('errors.modalidad.0', 'Tienes una contraoferta pendiente: espera la respuesta del fabricante.');

        $this->comoFabricante();
        $this->postJson("/api/cotizaciones/{$q->id}/contraoferta/resolver", ['aceptar' => true])->assertOk();
        $this->assertSame('4.40', $q->fresh()->precio_unitario);
        $this->assertSame('4.40', $q->escalas()->where('desde_cantidad', 360)->value('precio'));

        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q->id}/aceptar", ['modalidad' => 'A'])->assertOk();
    }

    public function test_rechazar_y_vencer(): void
    {
        $q = $this->solicitar();
        $this->responder($q, ['validez_dias' => 1]);
        $this->travel(3)->days();
        $this->artisan('cotizaciones:vencer')->assertSuccessful();
        $this->assertSame(Cotizacion::VENCIDA, $q->fresh()->estado);
        $this->travelBack();

        $q2 = $this->solicitar();
        $this->responder($q2);
        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q2->id}/rechazar")->assertOk();
        $this->assertSame(Cotizacion::RECHAZADA, $q2->fresh()->estado);
        $this->postJson("/api/cotizaciones/{$q2->id}/aceptar", ['modalidad' => 'A'])->assertStatus(422);
    }

    public function test_e44_jcb_anula_con_motivo_solo_sin_orden_y_no_cuenta_en_el_limite(): void
    {
        $q = $this->solicitar();
        $this->assertSame(1, app(\App\Services\CotizacionService::class)->usadasEnElMes($this->comp));

        // Las empresas no anulan; la comercial (nivel editar) tampoco: hace falta «Aprobar».
        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q->id}/anular", ['motivo' => 'Ya no la necesito'])->assertStatus(403);
        $this->actuarComo('comercial');
        $this->postJson("/api/cotizaciones/{$q->id}/anular", ['motivo' => 'Duplicada por error'])->assertStatus(403);

        $this->actuarComo();
        $this->getJson("/api/cotizaciones/{$q->id}")->assertJsonPath('puede_anular', true);
        $this->postJson("/api/cotizaciones/{$q->id}/anular", ['motivo' => 'x'])->assertStatus(422);
        $this->postJson("/api/cotizaciones/{$q->id}/anular", ['motivo' => 'Duplicada por error'])->assertOk();
        $q->refresh();
        $this->assertSame(Cotizacion::ANULADA, $q->estado);
        $this->assertSame('Duplicada por error', $q->motivo_anulacion);
        $this->assertSame(0, app(\App\Services\CotizacionService::class)->usadasEnElMes($this->comp));
        $this->getJson("/api/cotizaciones/{$q->id}")->assertJsonPath('puede_anular', false)->assertJsonPath('motivo_anulacion', 'Duplicada por error');
        $this->postJson("/api/cotizaciones/{$q->id}/anular", ['motivo' => 'Otra vez'])->assertStatus(422);

        // Con orden ya no se anula.
        $q2 = $this->solicitar();
        $this->responder($q2);
        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q2->id}/aceptar", ['modalidad' => 'A'])->assertOk();
        $this->actuarComo();
        $this->postJson("/api/cotizaciones/{$q2->id}/anular", ['motivo' => 'Duplicada por error'])->assertStatus(422);
    }

    public function test_e45_cotizacion_en_pdf_para_cada_parte_cuando_tiene_precio(): void
    {
        $q = $this->solicitar();
        $this->getJson("/api/cotizaciones/{$q->id}/pdf")->assertStatus(422);
        $this->responder($q);

        foreach (['comprador' => fn () => $this->comoComprador(), 'fabricante' => fn () => $this->comoFabricante(), 'jcb' => fn () => $this->actuarComo()] as $parte => $como) {
            $como();
            $r = $this->get("/api/cotizaciones/{$q->id}/pdf")->assertOk();
            $this->assertSame('application/pdf', $r->headers->get('content-type'), $parte);
            $this->assertStringStartsWith('%PDF', $r->getContent());
        }

        // Otro fabricante no la descarga.
        $otro = Fabricante::create(['razon_social' => 'Otro', 'rubro' => 'x', 'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        Sanctum::actingAs($this->crearUsuario('fabricante', ['fabricante_id' => $otro->id]), ['acceso']);
        $this->getJson("/api/cotizaciones/{$q->id}/pdf")->assertStatus(404);
    }

    public function test_cada_parte_solo_ve_y_actua_sobre_lo_suyo(): void
    {
        $q = $this->solicitar();
        $otroFab = Fabricante::create(['razon_social' => 'Otro', 'rubro' => 'x', 'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        Sanctum::actingAs($this->crearUsuario('fabricante', ['fabricante_id' => $otroFab->id]), ['acceso']);
        $this->getJson("/api/cotizaciones/{$q->id}")->assertStatus(404);
        $this->getJson('/api/cotizaciones')->assertJsonCount(0, 'cotizaciones');

        // El comprador no puede responder su propia cotización.
        $this->comoComprador();
        $this->postJson("/api/cotizaciones/{$q->id}/responder", ['escalas' => [['desde' => 1, 'precio' => 1]], 'plazo_dias' => 1, 'validez_dias' => 1,
            'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertStatus(403);

        $this->actuarComo('finanzas');
        $this->getJson('/api/cotizaciones')->assertJsonCount(1, 'cotizaciones');
    }

    public function test_flujo_de_muestra(): void
    {
        $q = $this->solicitar(['solicita_muestra' => true]);
        $m = $q->muestra;
        $this->comoComprador();
        $this->postJson("/api/muestras/{$m->id}/accion", ['accion' => 'enviar', 'guia' => 'Olva 1'])->assertStatus(422);
        $this->comoFabricante();
        $this->postJson("/api/muestras/{$m->id}/accion", ['accion' => 'enviar'])->assertStatus(422)->assertJsonValidationErrors('guia');
        $this->postJson("/api/muestras/{$m->id}/accion", ['accion' => 'enviar', 'guia' => 'Olva · 4471288'])->assertOk();
        $this->comoComprador();
        $this->postJson("/api/muestras/{$m->id}/accion", ['accion' => 'recibir'])->assertOk();
        $this->postJson("/api/muestras/{$m->id}/accion", ['accion' => 'aprobar'])->assertOk();
        $this->assertSame(Muestra::APROBADA, $m->fresh()->estado);
        $this->getJson('/api/muestras')->assertJsonPath('resumen.Aprobada', 1);
    }

    public function test_producto_con_cotizacion_en_curso_no_se_elimina_y_afecta_recomendaciones(): void
    {
        $this->solicitar();
        $this->comoFabricante();
        $this->deleteJson("/api/mis-productos/{$this->prod->id}")->assertStatus(409);

        // Afinidad 1 (ya cotizó Polos) y novedad 0,4 (ya cotizado): 100 x (40 + 30/3 + 0 + 4) / 100 = 54.
        $this->comoComprador();
        $this->getJson('/api/catalogo')->assertJsonPath('productos.0.puntaje', 54);
    }
}

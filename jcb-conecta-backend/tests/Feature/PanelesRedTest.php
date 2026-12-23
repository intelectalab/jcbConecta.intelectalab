<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\Referido;
use App\Models\User;
use App\Services\ReferidoService;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** E6: paneles, reportes, contadores, referidos, soporte y comunicados. */
class PanelesRedTest extends TestCase
{
    private Fabricante $fab;

    private Comprador $comp;

    private User $userFab;

    private User $userComp;

    private int $cotizacion;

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
        $prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
        $this->como($this->userComp);
        $this->cotizacion = $this->postJson('/api/cotizaciones', ['producto_id' => $prod->id, 'cantidad' => 600])->assertCreated()->json('id');
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    private function aceptar(): void
    {
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$this->cotizacion}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$this->cotizacion}/aceptar", ['modalidad' => 'A'])->assertOk();
    }

    public function test_centro_de_control_reportes_y_contadores(): void
    {
        $this->actuarComo();
        $r = $this->getJson('/api/centro-control')->assertOk();
        $r->assertJsonPath('indicadores.valor_transado', 0)->assertJsonPath('alertas.0.titulo', 'Cotización CT-0001 sin responder')
            ->assertJsonPath('embudo.0.cantidad', 1)->assertJsonCount(6, 'valor_por_mes');
        $this->getJson('/api/menu/contadores')->assertOk()->assertJsonPath('cotizaciones', 1);

        $this->aceptar();
        $this->actuarComo();
        $this->getJson('/api/centro-control')->assertJsonPath('indicadores.valor_transado', 3000)->assertJsonPath('indicadores.ingreso_jcb', 180)
            ->assertJsonPath('indicadores.ingreso_pct', 6)->assertJsonPath('embudo.2.cantidad', 1)->assertJsonPath('embudo.2.pct_anterior', 100)
            ->assertJsonPath('red.0.carga', 0)->assertJsonPath('red.0.respuesta_horas', 0);
        $this->getJson('/api/reportes')->assertOk()->assertJsonPath('indicadores.volumen', 3000)->assertJsonPath('indicadores.conversion', 100)
            ->assertJsonPath('modalidad.A', 1)->assertJsonPath('detalle.0.monto_jcb', 180);
        $this->getJson('/api/reportes?desde='.today()->addDay()->toDateString())->assertJsonPath('indicadores.volumen', 0);
        $this->getJson('/api/menu/contadores')->assertJsonMissingPath('cotizaciones');

        $this->como($this->userComp);
        $this->getJson('/api/centro-control')->assertForbidden();
        $this->getJson('/api/menu/contadores')->assertOk()->assertJsonMissingPath('cotizaciones');
    }

    public function test_inicio_de_comprador_y_fabricante(): void
    {
        $this->como($this->userFab);
        $this->getJson('/api/inicio')->assertOk()->assertJsonPath('tipo', 'fabricante')->assertJsonPath('indicadores.solicitudes', 1)
            ->assertJsonPath('indicadores.productos', 1)->assertJsonPath('solicitudes.0.cantidad', 600);
        $this->getJson('/api/menu/contadores')->assertJsonPath('solicitudes', 1);

        $this->aceptar();
        $this->getJson('/api/inicio')->assertOk()->assertJsonPath('tipo', 'comprador')->assertJsonPath('indicadores.cotizaciones_mes', 1)
            ->assertJsonPath('indicadores.ordenes_en_curso', 1)->assertJsonPath('ordenes.0.logistica', 'Pendiente de anticipo')
            ->assertJsonPath('referidos.puntos', 0)->assertJsonPath('referidos.nivel.nivel', 'Nuevo');
        $this->actuarComo();
        $this->getJson('/api/inicio')->assertForbidden();
    }

    public function test_recomienda_y_gana_puntos_canje_y_vencimiento(): void
    {
        $this->como($this->userComp);
        $mio = $this->getJson('/api/recomienda')->assertOk();
        $this->assertStringContainsString('/registro?ref='.$this->comp->fresh()->codigo_referido, $mio->json('enlace'));
        $this->postJson('/api/recomienda', ['nombre' => 'Moda Maracay', 'tipo' => 'Comprador', 'contacto' => 'compras@moda.test'])->assertCreated();
        $this->postJson('/api/recomienda', ['nombre' => 'moda maracay', 'tipo' => 'Comprador'])->assertStatus(422);
        $this->postJson('/api/recomienda', ['nombre' => 'Textiles Uno', 'tipo' => 'Fabricante'])->assertStatus(422);

        $this->actuarComo('comercial');
        $r = Referido::firstOrFail();
        $this->postJson("/api/referidos/{$r->id}/estado", ['estado' => 'Calificado'])->assertStatus(422);
        $this->putJson('/api/referidos/configuracion', ['valores' => ['ref_puntos_comprador' => 300]])->assertOk();
        foreach (['Registrado', 'En evaluación', 'Calificado'] as $e) {
            $this->postJson("/api/referidos/{$r->id}/estado", ['estado' => $e])->assertOk();
        }
        $this->getJson('/api/referidos')->assertJsonPath('indicadores.calificadas', 1)->assertJsonPath('indicadores.puntos_entregados', 300)
            ->assertJsonPath('ranking.0.nivel.nivel', 'Aliado');

        $this->como($this->userComp);
        $this->getJson('/api/recomienda')->assertJsonPath('puntos', 300)->assertJsonPath('nivel.nivel', 'Aliado');
        $premio3 = \App\Models\Premio::where('meses', 3)->value('id');
        $this->postJson('/api/recomienda/canje', ['premio_id' => $premio3])->assertStatus(422)->assertJsonPath('errors.premio_id.0', 'Te faltan 500 puntos para este premio.');
        $premio1 = \App\Models\Premio::where('meses', 1)->value('id');
        $base = $this->comp->plan_id;
        $this->postJson('/api/recomienda/canje', ['premio_id' => $premio1])->assertOk();
        $c = $this->comp->fresh();
        $this->assertNotSame($base, $c->plan_id);
        $this->assertSame($base, $c->plan_base_id);
        $this->getJson('/api/recomienda')->assertJsonPath('puntos', 0)->assertJsonPath('canjes.0.estado', 'Aplicado');

        // Al vencer el premio vuelve a su plan.
        $this->travel(32)->days();
        $this->artisan('premios:vencer')->assertSuccessful();
        $c->refresh();
        $this->assertSame($base, $c->plan_id);
        $this->assertNull($c->premio_hasta);
    }

    public function test_registro_con_codigo_liga_el_referido(): void
    {
        $nuevo = Comprador::create(['razon_social' => 'Moda Maracay', 'rif' => 'J-9', 'pais' => 'Venezuela', 'ciudad' => 'Maracay', 'contacto' => 'Ana',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::PENDIENTE, 'fecha_alta' => today()]);
        $r = app(ReferidoService::class)->registrarConCodigo($this->fab->codigo_referido, $nuevo);
        $this->assertSame(Referido::REGISTRADO, $r->estado);
        $this->assertTrue($r->referente->is($this->fab));
        $this->assertTrue($r->empresa->is($nuevo));
        $this->assertNull(app(ReferidoService::class)->registrarConCodigo('NOEXISTE', $nuevo));
    }

    public function test_tickets_primeros_pasos_y_comunicados(): void
    {
        $this->como($this->userComp);
        $id = $this->postJson('/api/ayuda/tickets', ['asunto' => 'No veo mi anticipo', 'mensaje' => 'Lo registré ayer'])->assertCreated()->json('id');
        $this->getJson('/api/ayuda')->assertOk()->assertJsonPath('tickets.0.codigo', 'TK-0001')->assertJsonCount(6, 'faq')->assertJsonPath('primeros_pasos.0.texto', 'Completa los datos de tu empresa');
        $this->postJson('/api/ayuda/pasos/2')->assertOk();
        $this->getJson('/api/ayuda')->assertJsonPath('primeros_pasos.1.completado', true);
        $this->postJson("/api/ayuda/tickets/{$id}/cerrar")->assertStatus(422);
        // V3: área y prioridad; una orden ajena o inexistente se rechaza y sin datos nuevos quedan los valores por defecto.
        $this->getJson('/api/ayuda')->assertJsonPath('tickets.0.area', 'Otra consulta')->assertJsonPath('tickets.0.prioridad', 'Media')->assertJsonCount(5, 'areas');
        $this->postJson('/api/ayuda/tickets', ['asunto' => 'x', 'mensaje' => 'y', 'orden_id' => 999999])->assertStatus(422)->assertJsonValidationErrors('orden_id');
        $this->postJson('/api/ayuda/tickets', ['asunto' => 'x', 'mensaje' => 'y', 'area' => 'Nada'])->assertStatus(422)->assertJsonValidationErrors('area');

        $this->como($this->userFab);
        $this->getJson('/api/ayuda')->assertJsonCount(0, 'tickets');
        $this->postJson("/api/ayuda/tickets/{$id}/mensajes", ['mensaje' => 'hola'])->assertNotFound();

        $this->actuarComo('comercial');
        $this->getJson('/api/menu/contadores')->assertJsonPath('ayuda', 1);
        $this->postJson("/api/ayuda/tickets/{$id}/mensajes", ['mensaje' => 'Ya está en verificación'])->assertOk();
        $this->assertTrue($this->userComp->notificaciones()->where('texto', 'like', '%TK-0001%')->exists());
        $this->postJson("/api/ayuda/tickets/{$id}/cerrar")->assertOk();

        // Comunicados: solo cuentas activas (P-39).
        Comprador::create(['razon_social' => 'Pendiente SA', 'rif' => 'J-3', 'pais' => 'Venezuela', 'ciudad' => 'Valencia', 'contacto' => 'X',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::PENDIENTE, 'fecha_alta' => today()]);
        $this->postJson('/api/comunicados', ['audiencia' => 'Compradores', 'titulo' => 'Nuevos fabricantes', 'mensaje' => 'Se sumaron talleres de denim.'])
            ->assertCreated()->assertJsonPath('message', 'Comunicado enviado a 1 cuentas.');
        $this->assertTrue($this->userComp->notificaciones()->where('texto', 'like', 'Comunicado de JCB: Nuevos fabricantes%')->exists());
        $this->assertFalse($this->userFab->notificaciones()->where('texto', 'like', 'Comunicado%')->exists());
        $this->getJson('/api/comunicados')->assertJsonPath('comunicados.0.cuentas', 1);

        $this->como($this->userComp);
        $this->getJson('/api/comunicados')->assertForbidden();
    }
}

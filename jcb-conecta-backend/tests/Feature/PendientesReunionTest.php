<?php

namespace Tests\Feature;

use App\Models\CarritoItem;
use App\Models\Categoria;
use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\EnlacePago;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\Tributo;
use App\Models\User;
use App\Notifications\AvisoCorreo;
use App\Services\MembresiaService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** D-34 a D-38: doble control del saldo, carrito (V7), impuestos por país (V9), enlace de pago (V10) y ventana de empresa. */
class PendientesReunionTest extends TestCase
{
    private Fabricante $fab;

    private Comprador $comp;

    private User $userFab;

    private User $userComp;

    private Producto $polo;

    private Producto $jean;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $this->fab = $this->fabricante('Textiles Uno', '20111');
        $this->comp = $this->comprador('Distribuidora', 'J-1');
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $this->comp->id]);
        $this->polo = $this->producto($this->fab, 'Polo piqué', 5);
        $this->jean = $this->producto($this->fabricante('Denim Dos', '20222'), 'Jean recto', 10);
    }

    private function fabricante(string $nombre, string $ruc): Fabricante
    {
        return Fabricante::create(['razon_social' => $nombre, 'ruc' => $ruc, 'rubro' => 'Polos', 'ciudad' => 'Lima', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
    }

    private function comprador(string $nombre, string $rif): Comprador
    {
        return Comprador::create(['razon_social' => $nombre, 'rif' => $rif, 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis', 'correo' => 'luis@dp.test',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
    }

    private function producto(Fabricante $f, string $nombre, float $precio): Producto
    {
        return $f->productos()->create(['nombre' => $nombre, 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'), 'precio_unitario' => $precio,
            'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    /** Orden A de 600 x 5 = 3000 + 6 % = 3180, despachada y con la mitad cobrada: saldo 1590. */
    private function ordenDespachada(string $modalidad = 'A'): Orden
    {
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $this->polo->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24, 'validez_dias' => 15,
            'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => $modalidad])->assertOk();
        $o = Orden::latest('id')->firstOrFail();
        $this->cobrar($o, $o->anticipoSugerido());
        $o->update(['hito_actual' => 4]);

        return $o->fresh();
    }

    // ---------- D-34: saldo ----------

    public function test_el_saldo_lo_registra_finanzas_y_lo_confirma_otra_persona(): void
    {
        $o = $this->ordenDespachada();
        $url = "/api/ordenes/{$o->id}/saldo";
        $pago = ['referencia' => 'SAL-1', 'monto' => 1590];
        $gerencia = $this->crearUsuario('gerencia');
        $this->como($gerencia);
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('permisos.registrar_saldo', false);
        $this->postJson($url, $pago)->assertForbidden();

        $finanzas = $this->crearUsuario('finanzas');
        $this->como($finanzas);
        $this->postJson("{$url}/decision", ['accion' => 'confirmar'])->assertStatus(422);
        $this->postJson($url, $pago)->assertOk();
        $this->postJson($url, ['referencia' => 'SAL-2', 'monto' => 1590])->assertStatus(422);
        $this->postJson("{$url}/decision", ['accion' => 'confirmar'])->assertForbidden();
        $this->assertSame([1590.0, 1590.0], [$o->fresh()->cobrado(), $o->fresh()->pendienteComprador()]);
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('pagos.filas.1.estado', 'Por confirmar')->assertJsonPath('pagos.por_confirmar.registrado_por', $finanzas->name)
            ->assertJsonPath('permisos.confirmar_saldo', false);
        $this->getJson('/api/anticipos')->assertJsonPath('saldos_por_confirmar.0.codigo', $o->codigo)->assertJsonPath('saldos_por_confirmar.0.motivo_no_puede', fn ($m) => $m !== null);

        // El comprador ve el estado, no quién lo registró.
        $this->como($this->userComp);
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('pagos.por_confirmar', null)->assertJsonPath('pagos.pendiente', 1590);
        $this->getJson('/api/anticipos')->assertJsonPath('saldos_por_confirmar', null);

        $this->como($gerencia);
        $this->postJson("{$url}/decision", ['accion' => 'confirmar'])->assertOk();
        $this->postJson("{$url}/decision", ['accion' => 'confirmar'])->assertStatus(422);
        $this->assertSame([3180.0, 0.0], [$o->fresh()->cobrado(), $o->fresh()->pendienteComprador()]);
        $this->assertSame([$finanzas->id, $gerencia->id], [$o->fresh()->saldo_registrado_por, $o->fresh()->saldo_confirmado_por]);
    }

    public function test_devolver_el_saldo_libera_su_numero_y_exige_motivo(): void
    {
        $o = $this->ordenDespachada();
        $url = "/api/ordenes/{$o->id}/saldo";
        $this->actuarComo('finanzas');
        $this->postJson($url, ['referencia' => 'SAL-1', 'monto' => 1590])->assertOk();
        $this->actuarComo('gerencia');
        $this->postJson("{$url}/decision", ['accion' => 'devolver'])->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->postJson("{$url}/decision", ['accion' => 'devolver', 'motivo' => 'No figura en el banco'])->assertOk();
        $this->assertNull($o->fresh()->saldo_monto);
        $this->actuarComo('finanzas');
        $this->postJson($url, ['referencia' => 'SAL-1', 'monto' => 1590])->assertOk();
    }

    public function test_el_administrador_puede_registrar_y_confirmar_y_la_bitacora_lo_senala(): void
    {
        $o = $this->ordenDespachada();
        $this->actuarComo('administrador');
        $this->postJson("/api/ordenes/{$o->id}/saldo", ['referencia' => 'SAL-1', 'monto' => 1590])->assertOk();
        $this->postJson("/api/ordenes/{$o->id}/saldo/decision", ['accion' => 'confirmar'])->assertOk();
        $this->assertDatabaseHas('bitacora', ['accion' => "Confirmó el pago del saldo de {$o->codigo}: US\$ 1,590.00 (SAL-1). Registró y confirmó la misma persona"]);
    }

    public function test_un_saldo_sin_confirmar_no_libera_la_mercaderia_ni_el_pago_al_fabricante(): void
    {
        $o = $this->ordenDespachada();
        $this->actuarComo('finanzas');
        $this->postJson("/api/ordenes/{$o->id}/saldo", ['referencia' => 'SAL-1', 'monto' => 1590])->assertOk();
        $this->assertSame(1590.0, $o->fresh()->pagableFabricante());
        try {
            $o->fresh()->exigirSaldoPagado('fecha_entrega');
            $this->fail('Debió rechazar la salida.');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('por confirmar', $e->errors()['fecha_entrega'][0]);
        }
    }

    // ---------- D-35: carrito ----------

    private function agregar(Producto $p, array $d = []): TestResponse
    {
        $this->como($this->userComp);

        return $this->postJson('/api/carrito', ['producto_id' => $p->id] + $d + ['cantidad' => 200]);
    }

    public function test_el_carrito_termina_en_una_cotizacion_por_producto(): void
    {
        $this->agregar($this->polo, ['indicaciones' => 'Color azul'])->assertCreated();
        $this->agregar($this->jean, ['cantidad' => null, 'variantes' => [['color' => 'Azul', 'talla' => '32', 'cantidad' => 150], ['color' => 'Azul', 'talla' => '34', 'cantidad' => 0]], 'solicita_muestra' => true])->assertCreated();
        // Volver a agregar el mismo producto reemplaza la cantidad.
        $this->agregar($this->polo, ['cantidad' => 300, 'indicaciones' => 'Color azul'])->assertOk()->assertJsonPath('cantidad_items', 2);
        $this->getJson('/api/carrito')->assertJsonPath('items.0.cantidad', 300)->assertJsonPath('items.0.motivo', null)->assertJsonPath('items.1.cantidad', 150);
        $this->getJson('/api/menu')->assertOk();

        $r = $this->postJson('/api/carrito/enviar', ['incoterm' => Cotizacion::INCOTERMS[1], 'fecha_requerida' => today()->addMonth()->toDateString()])->assertCreated();
        $this->assertCount(2, $r->json('cotizaciones'));
        $this->assertSame(0, CarritoItem::count());
        $q = Cotizacion::where('producto_id', $this->jean->id)->firstOrFail();
        $this->assertSame([150, Cotizacion::INCOTERMS[1], true, 1], [$q->cantidad, $q->incoterm, $q->solicita_muestra, $q->variantes()->count()]);
        $this->assertDatabaseHas('cotizaciones', ['producto_id' => $this->polo->id, 'cantidad' => 300, 'indicaciones' => 'Color azul', 'estado' => 'Solicitada']);
        Notification::assertSentTo($this->userFab, AvisoCorreo::class);
        $this->postJson('/api/carrito/enviar')->assertStatus(422);
    }

    public function test_el_carrito_respeta_minimo_contacto_plan_y_envia_todo_o_nada(): void
    {
        $this->agregar($this->polo, ['cantidad' => 99])->assertStatus(422)->assertJsonValidationErrors('cantidad');
        $this->agregar($this->polo, ['indicaciones' => 'escríbeme al 987654321'])->assertStatus(422);
        $this->agregar($this->polo)->assertCreated();
        $id = $this->agregar($this->jean)->assertCreated()->json('id');

        // El producto se pausó: no se envía ninguno y se dice cuál falla.
        $this->jean->update(['estado' => Producto::PAUSADO]);
        $this->getJson('/api/carrito')->assertJsonPath('items.1.motivo', 'El producto ya no está disponible.');
        $this->postJson('/api/carrito/enviar')->assertStatus(422)->assertJsonValidationErrors("items.{$id}");
        $this->assertSame([0, 2], [Cotizacion::count(), CarritoItem::count()]);
        $this->jean->update(['estado' => Producto::PUBLICADO]);

        $this->comp->plan->update(['limite_cotizaciones_mes' => 1]);
        $this->como($this->userComp->fresh());
        $this->postJson('/api/carrito/enviar')->assertStatus(422)->assertJsonValidationErrors('items');
        // Elegir uno solo sí cabe en el plan; el otro queda en el carrito.
        $this->postJson('/api/carrito/enviar', ['items' => [$id]])->assertCreated();
        $this->assertSame([1, 1], [Cotizacion::count(), CarritoItem::count()]);
    }

    public function test_el_carrito_es_de_la_empresa_y_nadie_mas_lo_toca(): void
    {
        $id = $this->agregar($this->polo)->json('id');
        $this->patchJson("/api/carrito/{$id}", ['cantidad' => 250])->assertOk();
        $this->patchJson("/api/carrito/{$id}", ['cantidad' => 10])->assertStatus(422);
        $this->como($this->crearUsuario('comprador', ['comprador_id' => $this->comp->id]));
        $this->getJson('/api/carrito')->assertJsonPath('items.0.cantidad', 250);
        $this->como($this->crearUsuario('comprador', ['comprador_id' => $this->comprador('Otra', 'J-2')->id]));
        $this->getJson('/api/carrito')->assertJsonCount(0, 'items');
        $this->deleteJson("/api/carrito/{$id}")->assertNotFound();
        $this->patchJson("/api/carrito/{$id}", ['cantidad' => 300])->assertNotFound();
        $this->como($this->userFab);
        $this->getJson('/api/carrito')->assertForbidden();
        $this->como($this->userComp);
        $this->deleteJson("/api/carrito/{$id}")->assertOk();
        $this->assertSame(0, CarritoItem::count());
    }

    // ---------- D-36: impuestos ----------

    public function test_sin_tasas_de_jcb_no_hay_estimado_y_con_ellas_se_calcula_en_cadena(): void
    {
        $o = $this->ordenDespachada();
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('impuestos', null);
        $this->assertSame(0, Tributo::where('activo', true)->orWhereNotNull('tasa')->count());

        $this->actuarComo('administrador');
        $lista = collect($this->getJson('/api/tributos')->assertOk()->json('tributos'))->keyBy('nombre');
        $poner = fn (string $n, ?float $tasa) => $this->putJson('/api/tributos/'.$lista[$n]['id'], ['tasa' => $tasa, 'activo' => true] + $lista[$n]);
        $poner('Arancel de importación', null)->assertStatus(422)->assertJsonValidationErrors('tasa');
        $poner('Arancel de importación', 10)->assertOk();
        $poner('IVA de importación', 20)->assertOk();
        $this->postJson('/api/tributos', ['pais' => 'Venezuela', 'nombre' => 'IVA de importación', 'base' => 'cif', 'activo' => false])->assertStatus(422);

        // 600 u. x 0.28 kg x 4.2 = 705.60 de flete; seguro 0.5 % de 3000 = 15; en aduana 3720.60.
        $this->como($this->userComp);
        $i = $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('impuestos.valor_aduana', 3720.6)->json('impuestos');
        $this->assertSame([372.06, 818.53], array_column($i['lineas'], 'monto'));
        $this->assertSame(1190.59, $i['total']);
        // No cambia lo que se paga a JCB y el fabricante no lo ve.
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('montos.total_comprador', 3180);
        $this->como($this->userFab);
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('impuestos', null);
        $this->getJson('/api/tributos')->assertForbidden();
        // En B se calcula sobre lo que JCB le vende al comprador.
        $b = $this->ordenDespachada('B');
        $this->como($this->userComp);
        $this->getJson("/api/ordenes/{$b->id}")->assertJsonPath('impuestos.mercaderia', 3360);
    }

    // ---------- D-37: enlace de pago ----------

    private function planDePago(): Plan
    {
        return Plan::where('tipo', 'comprador')->where('precio_mensual', '>', 0)->orderBy('orden')->firstOrFail();
    }

    private function salir(): void
    {
        $this->app['auth']->forgetGuards();
    }

    private function enviarPago(string $ruta, array $d = []): TestResponse
    {
        return $this->post("/api{$ruta}", $d + ['moneda' => 'USD', 'referencia' => 'TRF-9', 'comprobante' => UploadedFile::fake()->create('voucher.pdf', 80, 'application/pdf')], ['Accept' => 'application/json']);
    }

    public function test_se_paga_la_membresia_con_el_enlace_sin_iniciar_sesion_y_una_sola_vez(): void
    {
        $plan = $this->planDePago();
        $this->actuarComo('finanzas');
        $this->getJson('/api/membresias/empresas')->assertOk()->assertJsonFragment(['razon_social' => 'Distribuidora']);
        $url = $this->postJson('/api/membresias/enlaces', ['tipo' => 'comprador', 'empresa_id' => $this->comp->id, 'plan_id' => $plan->id, 'meses' => 3])->assertCreated()->json('url');
        $ruta = parse_url($url, PHP_URL_PATH);
        $this->assertDatabaseMissing('enlaces_pago', ['token_hash' => basename($ruta)]);

        $this->salir();
        $r = $this->getJson("/api{$ruta}")->assertOk()->assertJsonPath('empresa', 'Distribuidora')->assertJsonPath('meses', 3);
        $this->assertSame(round(MembresiaService::precio($plan) * 3, 2), (float) $r->json('montos.USD.monto'));
        $this->assertStringNotContainsString('luis@dp.test', $r->getContent());
        $this->enviarPago($ruta, ['comprobante' => null])->assertStatus(422);
        $codigo = $this->enviarPago($ruta)->assertCreated()->json('codigo');
        $c = Cobro::where('codigo', $codigo)->firstOrFail();
        $this->assertSame([Cobro::PENDIENTE, $plan->id, 3, $this->userComp->id], [$c->estado, $c->plan_id, $c->meses, $c->solicitado_por]);
        $this->enviarPago($ruta)->assertNotFound();
        $this->getJson("/api{$ruta}")->assertNotFound();
        $this->assertSame(1, Cobro::count());
    }

    public function test_el_enlace_vence_se_reemplaza_y_no_se_crea_con_un_pago_pendiente(): void
    {
        $plan = $this->planDePago();
        $this->como($this->userComp);
        $crear = fn () => $this->postJson('/api/mi-membresia/enlace', ['plan_id' => $plan->id, 'meses' => 1]);
        $uno = parse_url($crear()->assertCreated()->json('url'), PHP_URL_PATH);
        $dos = parse_url($crear()->assertCreated()->json('url'), PHP_URL_PATH);
        $this->getJson("/api{$uno}")->assertNotFound();
        $this->getJson("/api{$dos}")->assertOk();
        $this->postJson('/api/mi-membresia/enlace', ['plan_id' => Plan::inicial('comprador')->id, 'meses' => 1])->assertStatus(422);
        $this->travel(8)->days();
        $this->getJson("/api{$dos}")->assertNotFound();
        $this->travelBack();
        $this->getJson('/api/pagar/'.str_repeat('a', 48))->assertNotFound();
        $this->enviarPago($dos)->assertCreated();
        $crear()->assertStatus(422);
    }

    public function test_el_correo_de_vencimiento_lleva_el_enlace_de_pago_y_el_aviso_de_la_app_no(): void
    {
        $this->comp->update(['plan_id' => $this->planDePago()->id, 'plan_hasta' => today()->addDays(7)]);
        app(MembresiaService::class)->vencer();
        Notification::assertSentTo($this->userComp, AvisoCorreo::class, fn ($n) => str_starts_with((string) $n->enlace, '/pagar/'));
        $this->assertDatabaseHas('notificaciones', ['user_id' => $this->userComp->id, 'evento' => 'membresia', 'enlace' => '/mi-membresia']);
        $this->assertSame(1, EnlacePago::count());
    }

    // ---------- D-38: ventana de empresa ----------

    public function test_la_ventana_de_empresa_muestra_solo_lo_que_cada_parte_puede_ver(): void
    {
        $o = $this->ordenDespachada();
        $this->como($this->userFab);
        $r = $this->getJson("/api/empresas/comprador/{$this->comp->id}")->assertOk()->assertJsonPath('indicadores.monto', 3000)->assertJsonPath('ordenes.0.codigo', $o->codigo);
        foreach (['luis@dp.test', 'J-1', '3180'] as $oculto) {
            $this->assertStringNotContainsString($oculto, $r->getContent());
        }
        $this->getJson('/api/empresas/comprador/'.$this->comprador('Sin trato', 'J-3')->id)->assertNotFound();
        $this->getJson("/api/empresas/fabricante/{$this->jean->fabricante_id}")->assertNotFound();

        $this->como($this->userComp);
        $this->getJson("/api/empresas/fabricante/{$this->fab->id}")->assertOk()->assertJsonPath('ciudad', null)->assertJsonPath('indicadores.monto', 3180);
        $this->getJson("/api/empresas/fabricante/{$this->jean->fabricante_id}")->assertOk()->assertJsonPath('indicadores.ordenes', 0);
        $this->actuarComo('comercial');
        $this->getJson("/api/empresas/comprador/{$this->comp->id}")->assertOk()->assertJsonPath('ciudad', 'Caracas')->assertJsonPath('estado', 'Activo');
    }
}

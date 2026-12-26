<?php

namespace Tests\Feature;

use App\Models\AjusteFabricante;
use App\Models\Caso;
use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\SolicitudPagoFabricante;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-2: solicitudes de pago con aprobación, ajustes al saldo del fabricante, «Mis pagos» y cadena de trading (modalidad B). */
class PagosTradingTest extends TestCase
{
    private Fabricante $fab;

    private User $userFab;

    private User $userComp;

    private Producto $prod;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $comp = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $comp->id]);
        $this->prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    /** Orden de 600 x 5 = 3000 de mercadería, con anticipo confirmado (hito 1), todo cobrado y términos aceptados. */
    private function orden(string $modalidad): Orden
    {
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => $modalidad])->assertOk();
        $o = Orden::latest('id')->firstOrFail();
        $o->update(['hito_actual' => 1]);
        $this->cobrar($o);
        $this->aceptarTerminos($o);

        return $o;
    }

    public function test_nadie_aprueba_lo_que_solicito_y_editar_no_alcanza_para_aprobar(): void
    {
        $o = $this->orden('A');
        $compras = $this->actuarComo('compras');
        $this->postJson("/api/pagos-fabricante/{$o->id}/solicitudes", ['monto' => 1000, 'concepto' => 'Adelanto al taller'])->assertCreated();
        $s = SolicitudPagoFabricante::firstOrFail();
        $this->assertSame('SP-0001', $s->codigo);
        // Compras tiene «Editar»: no aprueba ni registra el pago de algo no aprobado.
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/aprobar")->assertForbidden();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/pago", ['fecha' => today()->toDateString(), 'referencia' => 'X'])
            ->assertStatus(422)->assertJsonPath('errors.solicitud.0', 'Solo se paga una solicitud aprobada.');

        // Un administrador (Aprobar) que la solicitó tampoco la aprueba (P-47).
        $admin = $this->actuarComo();
        $this->postJson("/api/pagos-fabricante/{$o->id}/solicitudes", ['monto' => 500, 'concepto' => 'Saldo'])->assertCreated();
        $propia = SolicitudPagoFabricante::where('solicitado_por', $admin->id)->firstOrFail();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$propia->id}/aprobar")->assertStatus(422)
            ->assertJsonPath('errors.solicitud.0', 'No puedes aprobar ni rechazar lo que tú solicitaste.');
        $this->fab->update(['banco' => 'BCP', 'cuenta_numero' => '191-1']);
        $this->getJson("/api/pagos-fabricante/{$o->id}")->assertJsonPath('cuenta.cuenta_numero', '191-1')->assertJsonPath('comprometido', 1500)->assertJsonPath('disponible', 1500)
            ->assertJsonPath('solicitudes.0.puedo_decidir', false)->assertJsonPath('solicitudes.1.puedo_decidir', true);

        // Finanzas (Aprobar desde F2-2) rechaza la del administrador con motivo: libera lo comprometido.
        $this->actuarComo('finanzas');
        $this->postJson("/api/pagos-fabricante/solicitudes/{$propia->id}/rechazar", [])->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->postJson("/api/pagos-fabricante/solicitudes/{$propia->id}/rechazar", ['motivo' => 'Duplicada'])->assertOk();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/aprobar")->assertOk();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/aprobar")->assertStatus(422);
        $this->getJson('/api/pagos-fabricante')->assertJsonPath('ordenes.0.disponible', 2000)->assertJsonPath('ordenes.0.estado_pago', 'Aprobado')
            ->assertJsonCount(1, 'solicitudes');
        $this->assertTrue($admin->notificaciones()->where('texto', 'like', '%rechazado: Duplicada%')->exists());

        // El fabricante ve el pago «en camino» (aprobado) antes de cobrarlo.
        $this->como($this->userFab);
        $this->getJson('/api/mis-pagos')->assertOk()->assertJsonPath('indicadores.en_camino', 1000)->assertJsonPath('ordenes.0.estado', 'Aprobado');
        $this->assertNotNull($compras);
    }

    public function test_ajustes_aprobados_cambian_el_saldo_y_no_dejan_pagar_de_mas(): void
    {
        $o = $this->orden('A');
        $this->actuarComo('compras');
        $this->postJson("/api/pagos-fabricante/{$o->id}/solicitudes", ['monto' => 2200, 'concepto' => 'Adelanto al taller'])->assertCreated();
        $this->postJson("/api/pagos-fabricante/{$o->id}/ajustes", ['monto' => 0, 'motivo' => 'Calidad', 'detalle' => 'x'])->assertStatus(422);
        $this->postJson("/api/pagos-fabricante/{$o->id}/ajustes", ['monto' => -600, 'motivo' => 'Diferencia de cantidad', 'detalle' => 'Llegaron 480 de 600'])->assertCreated();
        $this->postJson("/api/pagos-fabricante/{$o->id}/ajustes", ['monto' => -400, 'motivo' => 'Calidad', 'detalle' => 'Costuras'])->assertCreated();
        [$a1, $a2] = AjusteFabricante::orderBy('id')->get()->all();
        // Un ajuste pendiente no cambia el saldo.
        $this->getJson("/api/pagos-fabricante/{$o->id}")->assertJsonPath('saldo', 3000)->assertJsonCount(2, 'ajustes');

        $this->actuarComo('finanzas');
        $this->postJson("/api/pagos-fabricante/ajustes/{$a1->id}/aprobar")->assertOk();
        $this->getJson("/api/pagos-fabricante/{$o->id}")->assertJsonPath('total', 2400)->assertJsonPath('saldo', 2400)->assertJsonPath('ajustes_aprobados', -600);
        // 2200 ya solicitados: otro descuento de 400 dejaría la deuda (2000) por debajo de lo comprometido.
        $this->postJson("/api/pagos-fabricante/ajustes/{$a2->id}/aprobar")->assertStatus(422)->assertJsonValidationErrors('ajuste');
        $s = SolicitudPagoFabricante::firstOrFail();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/rechazar", ['motivo' => 'Monto anterior al ajuste'])->assertOk();
        $this->postJson("/api/pagos-fabricante/ajustes/{$a2->id}/aprobar")->assertOk();
        $this->getJson("/api/pagos-fabricante/{$o->id}")->assertJsonPath('saldo', 2000)->assertJsonPath('disponible', 2000);

        $this->como($this->userFab);
        $this->getJson('/api/mis-pagos')->assertJsonPath('indicadores.por_cobrar', 2000)->assertJsonPath('indicadores.ajustes', -1000)
            ->assertJsonCount(2, 'ordenes.0.detalle_ajustes')->assertJsonPath('ordenes.0.detalle_ajustes.0.motivo', 'Diferencia de cantidad');
        $this->assertTrue($this->userFab->notificaciones()->where('texto', 'like', '%ajuste de US$ 600.00 en descuento%')->exists());
    }

    public function test_ajuste_desde_un_reclamo_de_la_misma_orden(): void
    {
        $o = $this->orden('A');
        $otra = $this->orden('A');
        $caso = Caso::create(['codigo' => 'RC-9001', 'tipo' => 'Reclamo', 'orden_id' => $o->id, 'comprador_id' => $o->comprador_id,
            'fabricante_id' => $o->fabricante_id, 'abierto_por' => 'comprador', 'motivo' => 'Faltan unidades', 'plazo_at' => today()->addDays(7), 'estado' => 'Abierto']);
        $this->actuarComo('compras');
        $this->postJson("/api/pagos-fabricante/{$otra->id}/ajustes", ['monto' => -50, 'motivo' => 'Penalidad', 'detalle' => 'x', 'caso_id' => $caso->id])
            ->assertStatus(422)->assertJsonPath('errors.caso_id.0', 'El caso no pertenece a esta orden.');
        $this->postJson("/api/pagos-fabricante/{$o->id}/ajustes", ['monto' => -50, 'motivo' => 'Penalidad', 'detalle' => 'Por el reclamo', 'caso_id' => $caso->id])->assertCreated();
        $this->assertSame('Reclamo', AjusteFabricante::firstOrFail()->origen);
        $this->getJson("/api/pagos-fabricante/{$o->id}")->assertJsonPath('casos.0.codigo', 'RC-9001')->assertJsonPath('ajustes.0.caso', 'RC-9001');
    }

    public function test_cadena_de_trading_en_orden_b(): void
    {
        $a = $this->orden('A');
        $o = $this->orden('B');
        $exp = $this->actuarComo('exportaciones');
        $this->getJson('/api/trading')->assertOk()->assertJsonCount(1, 'ordenes')->assertJsonPath('ordenes.0.codigo', $o->codigo)
            ->assertJsonPath('ordenes.0.costo', 3000)->assertJsonPath('ordenes.0.duenio', 'Fabricante')->assertJsonPath('ordenes.0.siguiente', 'Orden de compra nacional');
        $this->postJson("/api/trading/{$a->id}/emitir")->assertNotFound();
        $this->postJson("/api/trading/{$o->id}/propiedad")->assertStatus(422)->assertJsonPath('errors.paso.0', 'Emite primero la orden de compra nacional.');
        $this->postJson("/api/trading/{$o->id}/emitir")->assertCreated();
        $this->postJson("/api/trading/{$o->id}/emitir")->assertStatus(422);

        // Paso 3: exige el pago completo y la factura del fabricante.
        $this->postJson("/api/trading/{$o->id}/propiedad")->assertStatus(422)->assertJsonPath('errors.paso.0', 'Falta pagar al fabricante US$ 3,000.00 (paso «Pago al proveedor»).');
        $this->pagarTodo($o);
        $this->como($exp);
        $this->postJson("/api/trading/{$o->id}/propiedad")->assertStatus(422)->assertJsonPath('errors.paso.0', 'Registra primero la factura del fabricante a JCB.');
        $this->post("/api/trading/{$o->id}/factura-fabricante", ['numero' => 'F001-123', 'archivo' => UploadedFile::fake()->create('f.pdf', 20, 'application/pdf')],
            ['Accept' => 'application/json'])->assertOk();
        $this->postJson("/api/trading/{$o->id}/propiedad")->assertOk();
        $this->post("/api/trading/{$o->id}/factura-fabricante", ['numero' => 'F001-999', 'archivo' => UploadedFile::fake()->create('f.pdf', 20, 'application/pdf')],
            ['Accept' => 'application/json'])->assertStatus(422);

        // Paso 4: la mercadería debe haberse recibido en JCB.
        $this->postJson("/api/trading/{$o->id}/inventario")->assertStatus(422)->assertJsonPath('errors.paso.0', 'La mercadería aún no se recibió en el almacén de JCB.');
        $o->update(['hito_actual' => 5]);
        $this->postJson("/api/trading/{$o->id}/inventario")->assertOk();

        // Paso 5: factura de exportación en PDF (P-52).
        $this->post("/api/trading/{$o->id}/factura-exportacion", ['numero' => 'E001-45', 'archivo' => UploadedFile::fake()->image('f.png')],
            ['Accept' => 'application/json'])->assertStatus(422)->assertJsonPath('errors.archivo.0', 'La factura de exportación debe ser un PDF.');
        $this->post("/api/trading/{$o->id}/factura-exportacion", ['numero' => 'E001-45', 'archivo' => UploadedFile::fake()->create('e.pdf', 20, 'application/pdf')],
            ['Accept' => 'application/json'])->assertOk();
        $this->getJson('/api/trading')->assertJsonPath('ordenes.0.pasos_hechos', 5)->assertJsonPath('ordenes.0.duenio', 'JCB')
            ->assertJsonPath('ordenes.0.siguiente', null)->assertJsonPath('ordenes.0.factura_exportacion.numero', 'E001-45');
        $this->get("/api/trading/{$o->id}/documentos/exportacion")->assertOk();

        // Almacén solo ve; el fabricante no entra.
        $this->actuarComo('almacen');
        $this->getJson('/api/trading')->assertOk();
        $this->postJson("/api/trading/{$a->id}/inventario")->assertForbidden();
        $this->como($this->userFab);
        $this->getJson('/api/trading')->assertForbidden();
        $this->getJson('/api/mis-pagos')->assertJsonPath('ordenes.0.orden_nacional', 'ON-0001');
    }

    private function pagarTodo(Orden $o): void
    {
        $this->actuarComo('compras');
        $this->postJson("/api/pagos-fabricante/{$o->id}/solicitudes", ['monto' => 3000, 'concepto' => 'Saldo'])->assertCreated();
        $s = SolicitudPagoFabricante::where('orden_id', $o->id)->latest('id')->firstOrFail();
        $this->actuarComo('finanzas');
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/aprobar")->assertOk();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/pago", ['fecha' => today()->toDateString(), 'referencia' => 'BCP'])->assertCreated();
    }
}

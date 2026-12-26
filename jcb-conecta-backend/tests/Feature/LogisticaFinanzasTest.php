<?php

namespace Tests\Feature;

use App\Models\Anticipo;
use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\SolicitudPagoFabricante;
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\View;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** E5: almacén, embalaje y envío, pagos al fabricante, estado de cuenta, proveedores, clientes y documentos. */
class LogisticaFinanzasTest extends TestCase
{
    private Fabricante $fab;

    private Comprador $comp;

    private User $userFab;

    private User $userComp;

    private Orden $orden;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $this->comp = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $this->comp->id]);
        $prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);

        // Modalidad A (6 %): 600 x 5 = 3000 + 180 = 3180; anticipo 50 % = 1590.
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'A'])->assertOk();
        $this->orden = Orden::firstOrFail();
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    /** Lleva la orden a "Despachado desde Gamarra" (hito 4) sin pasar por la interfaz. */
    private function despachar(): void
    {
        $this->orden->update(['hito_actual' => 4]);
    }

    private function recibir(int $unidades = 600): void
    {
        $this->actuarComo('almacen');
        $this->postJson("/api/recepcion/{$this->orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 10, 'peso_kg' => 168, 'puntos' => $this->puntosConformes(),
            'unidades' => $unidades, 'ubicacion_id' => Ubicacion::where('codigo', 'B-01')->value('id')])->assertCreated();
    }

    public function test_almacen_recepcion_crea_ingreso_y_la_salida_exige_envio_y_saldo(): void
    {
        $this->despachar();
        $this->actuarComo('almacen');
        $this->postJson('/api/almacen/ingresos', ['orden_id' => $this->orden->id, 'cantidad' => 10, 'ubicacion_id' => Ubicacion::where('codigo', 'A-01')->value('id')])
            ->assertStatus(422)->assertJsonPath('errors.orden_id.0', 'Primero registra la recepción de la orden en «Recepción e inspección».');
        $this->postJson("/api/recepcion/{$this->orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 10, 'peso_kg' => 168, 'puntos' => $this->puntosConformes(),
            'unidades' => 700, 'ubicacion_id' => Ubicacion::where('codigo', 'B-01')->value('id')])->assertStatus(422)->assertJsonValidationErrors('unidades');
        $this->recibir(550);

        $this->getJson('/api/almacen')->assertOk()
            ->assertJsonPath('indicadores.unidades', 550)->assertJsonPath('indicadores.ordenes_con_mercaderia', 1)
            ->assertJsonPath('ordenes.0.ubicacion', 'B-01')->assertJsonPath('movimientos.0.codigo', 'MV-0001');
        $this->postJson('/api/almacen/ingresos', ['orden_id' => $this->orden->id, 'cantidad' => 50, 'ubicacion_id' => Ubicacion::where('codigo', 'A-01')->value('id')])->assertCreated();
        $this->postJson('/api/almacen/ingresos', ['orden_id' => $this->orden->id, 'cantidad' => 5, 'ubicacion_id' => Ubicacion::despacho()->id])
            ->assertStatus(422)->assertJsonValidationErrors('ubicacion_id');
        // E32: lo ingresado no supera la cantidad de la orden (600 u.).
        $this->postJson('/api/almacen/ingresos', ['orden_id' => $this->orden->id, 'cantidad' => 1, 'ubicacion_id' => Ubicacion::where('codigo', 'A-01')->value('id')])
            ->assertStatus(422)->assertJsonPath('errors.cantidad.0', 'La orden es de 600 u. y ya ingresaron 600 u.: puedes ingresar hasta 0 u.');

        // Salida: exige la ficha de envío (P-20) y no supera el saldo.
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 100])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'Registra primero la ficha de envío en «Embalaje y envío».');
        $this->postJson("/api/envios/{$this->orden->id}", ['bultos' => 10, 'peso_kg' => 168])->assertOk();
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 601])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'La salida supera el saldo disponible (600 u.).');
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 600, 'detalle' => 'Bultos 1-10'])->assertCreated();
        $this->getJson('/api/almacen')->assertJsonPath('indicadores.unidades', 0)->assertJsonPath('indicadores.salidas', 1)->assertJsonPath('ordenes.0.despachado', 600);

        $this->como($this->userComp);
        $this->getJson('/api/almacen')->assertForbidden();
    }

    public function test_envio_estados_reglas_de_fechas_y_entrega_marca_el_hito_6(): void
    {
        $this->actuarComo('exportaciones');
        $this->postJson("/api/envios/{$this->orden->id}", ['bultos' => 10])->assertStatus(422)->assertJsonValidationErrors('orden');
        $this->orden->update(['hito_actual' => 3]);
        $this->postJson("/api/envios/{$this->orden->id}", ['bultos' => 10, 'peso_kg' => 168, 'dimensiones' => '60x40x40 cm',
            'foto' => UploadedFile::fake()->image('embalaje.jpg')], ['Accept' => 'application/json'])->assertOk();
        $this->getJson('/api/envios')->assertJsonPath('ordenes.0.estado', 'Embalada')->assertJsonPath('ordenes.0.envio.foto', true);
        $this->get("/api/envios/{$this->orden->id}/foto")->assertOk();

        $ficha = ['bultos' => 10, 'peso_kg' => 168, 'consignatario' => 'Distribuidora', 'destino' => 'Caracas', 'via' => 'Terrestre',
            'transportista' => 'Transportes', 'guia' => 'TA-1', 'fecha_salida' => today()->toDateString()];
        $this->postJson("/api/envios/{$this->orden->id}", ['fecha_salida' => today()->toDateString()])->assertStatus(422)->assertJsonValidationErrors(['consignatario', 'guia']);
        $this->postJson("/api/envios/{$this->orden->id}", $ficha)->assertStatus(422)
            ->assertJsonPath('errors.fecha_salida.0', 'La salida se registra cuando la mercadería fue recibida en JCB.');

        $this->despachar();
        $this->recibir();
        $this->actuarComo('exportaciones');
        $this->postJson("/api/envios/{$this->orden->id}", $ficha)->assertOk();
        $this->getJson('/api/envios')->assertJsonPath('ordenes.0.estado', 'En tránsito');
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 600])->assertCreated();
        $this->postJson("/api/envios/{$this->orden->id}", $ficha + ['fecha_entrega' => today()->addDay()->toDateString()])->assertStatus(422);
        $this->postJson("/api/envios/{$this->orden->id}", $ficha + ['fecha_entrega' => today()->toDateString()])->assertStatus(422)
            ->assertJsonPath('errors.fecha_entrega.0', "La orden {$this->orden->codigo} tiene un saldo pendiente de US$ 3,180.00. Registra su pago antes de continuar.");
        $this->cobrar($this->orden);
        $this->postJson("/api/envios/{$this->orden->id}", $ficha + ['fecha_entrega' => today()->toDateString()])->assertOk();
        $this->assertSame(6, $this->orden->fresh()->hito_actual);
        $this->getJson('/api/envios')->assertJsonPath('ordenes.0.estado', 'Entregada');
        $this->postJson("/api/envios/{$this->orden->id}", $ficha)->assertStatus(422)->assertJsonPath('errors.fecha_entrega.0', 'El envío ya fue entregado: la ficha está cerrada.');
    }

    public function test_pagos_al_fabricante_sin_superar_el_valor(): void
    {
        $this->actuarComo('compras');
        $this->getJson('/api/pagos-fabricante')->assertOk()->assertJsonCount(0, 'ordenes');
        $this->postJson("/api/pagos-fabricante/{$this->orden->id}/solicitudes", ['monto' => 100, 'concepto' => 'Adelanto al taller'])->assertNotFound();

        $this->orden->update(['hito_actual' => 1]);
        $this->cobrar($this->orden);
        $this->aceptarTerminos($this->orden);
        $this->getJson("/api/pagos-fabricante/{$this->orden->id}")->assertOk()
            ->assertJsonPath('saldo', 3000)->assertJsonPath('documentos.0', 'Contrato de intermediación');
        // F2-2: cada pago es una solicitud que aprueba otra persona; no se puede pedir más que el saldo.
        $this->postJson("/api/pagos-fabricante/{$this->orden->id}/solicitudes", ['monto' => 1800, 'concepto' => 'Adelanto al taller'])->assertCreated();
        $this->postJson("/api/pagos-fabricante/{$this->orden->id}/solicitudes", ['monto' => 1200.01, 'concepto' => 'Saldo'])
            ->assertStatus(422)->assertJsonValidationErrors('monto');
        $this->postJson("/api/pagos-fabricante/{$this->orden->id}/solicitudes", ['monto' => 1200, 'concepto' => 'Saldo'])->assertCreated();
        $ids = SolicitudPagoFabricante::orderBy('id')->pluck('id');

        $this->actuarComo('finanzas');
        foreach ($ids as $id) {
            $this->postJson("/api/pagos-fabricante/solicitudes/{$id}/aprobar")->assertOk();
        }
        $this->post("/api/pagos-fabricante/solicitudes/{$ids[0]}/pago", ['fecha' => today()->toDateString(), 'referencia' => 'BCP 001',
            'comprobante' => UploadedFile::fake()->create('pago.pdf', 20, 'application/pdf')], ['Accept' => 'application/json'])->assertCreated();
        $this->postJson("/api/pagos-fabricante/solicitudes/{$ids[1]}/pago", ['fecha' => today()->toDateString(), 'referencia' => 'BCP 002'])->assertCreated();

        $this->getJson('/api/pagos-fabricante')->assertJsonPath('indicadores.pagado', 3000)->assertJsonPath('indicadores.saldo', 0)
            ->assertJsonPath('indicadores.ordenes_a', 1)->assertJsonPath('ordenes.0.monto_jcb', 180)->assertJsonPath('ordenes.0.estado_pago', 'Pagado');
        $pago = $this->getJson("/api/pagos-fabricante/{$this->orden->id}")->json('pagos.0.id');
        $this->get("/api/pagos-fabricante/comprobantes/{$pago}")->assertOk();
        $this->assertTrue($this->userFab->notificaciones()->where('texto', 'like', '%US$ 1,800.00%')->exists());

        $this->como($this->userFab);
        $this->getJson('/api/pagos-fabricante')->assertForbidden();
        $this->getJson('/api/mis-pagos')->assertOk()->assertJsonPath('indicadores.cobrado', 3000)->assertJsonPath('ordenes.0.pagos.1.monto', 1200);
        $this->get("/api/pagos-fabricante/comprobantes/{$pago}")->assertOk();
    }

    public function test_estado_de_cuenta_solo_suma_anticipos_validos(): void
    {
        $this->como($this->userComp);
        $an = $this->postJson('/api/anticipos', ['monto' => 1590, 'referencia' => 'TRF-1', 'fecha_pago' => today()->toDateString(), 'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->image('a.jpg')])->json('id');
        $this->postJson('/api/anticipos', ['monto' => 50, 'referencia' => 'TRF-2', 'fecha_pago' => today()->toDateString(), 'comprobante' => UploadedFile::fake()->image('b.jpg')])->assertCreated();

        $this->getJson('/api/estado-cuenta')->assertOk()
            ->assertJsonPath('indicadores.ordenes', 3180)->assertJsonPath('indicadores.anticipos_confirmados', 0)
            ->assertJsonPath('indicadores.saldo_por_pagar', 3180)->assertJsonCount(3, 'movimientos')
            ->assertJsonPath('movimientos.0.estado', 'Pendiente de anticipo');

        Anticipo::whereKey($an)->update(['estado' => Anticipo::CONFIRMADO]);
        $this->orden->update(['hito_actual' => 4, 'saldo_pagado_at' => now(), 'saldo_monto' => 1590, 'saldo_referencia' => 'TRF-3']);
        $r = $this->getJson('/api/estado-cuenta')->assertJsonPath('indicadores.anticipos_confirmados', 1590)->assertJsonPath('indicadores.saldo_por_pagar', 0);
        $this->assertSame([1590, 1590], collect($r->json('movimientos'))->where('abono', '>', 0)->pluck('abono')->values()->all());
        $this->get('/api/estado-cuenta/pdf')->assertOk()->assertHeader('content-type', 'application/pdf');

        $otro = Comprador::create(['razon_social' => 'Otra', 'rif' => 'J-2', 'pais' => 'Venezuela', 'ciudad' => 'Valencia', 'contacto' => 'Ana',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->como($this->crearUsuario('comprador', ['comprador_id' => $otro->id]));
        $this->getJson('/api/estado-cuenta')->assertJsonCount(0, 'movimientos')->assertJsonPath('indicadores.saldo_por_pagar', 0);
        $this->postJson("/api/mis-proveedores/recompra/{$this->orden->id}")->assertNotFound();
    }

    public function test_proveedores_recompra_y_clientes(): void
    {
        $this->como($this->userComp);
        $this->getJson('/api/mis-proveedores')->assertOk()->assertJsonPath('0.razon_social', 'Textiles Uno')
            ->assertJsonPath('0.ordenes', 1)->assertJsonPath('0.detalle.0.puede_recomprar', true);
        $id = $this->postJson("/api/mis-proveedores/recompra/{$this->orden->id}")->assertCreated()->json('id');
        $q = Cotizacion::findOrFail($id);
        $this->assertSame(600, $q->cantidad);
        $this->assertSame($this->orden->id, $q->orden_origen_id);
        $this->assertSame("Recompra de {$this->orden->codigo}", $q->indicaciones);

        $this->como($this->userFab);
        $this->getJson('/api/mis-clientes')->assertOk()->assertJsonPath('0.razon_social', 'Distribuidora')
            ->assertJsonPath('0.ordenes', 1)->assertJsonPath('0.valor', 3000);
        $this->getJson('/api/mis-proveedores')->assertForbidden();
    }

    public function test_documentos_de_despacho_por_parte(): void
    {
        $base = "/api/ordenes/{$this->orden->id}/documentos";
        $this->como($this->userComp);
        $this->getJson("{$base}/packing_list")->assertStatus(422);
        $this->despachar();
        foreach (['packing_list', 'factura_comercial', 'guia_remision'] as $doc) {
            $this->get("{$base}/{$doc}")->assertOk()->assertHeader('content-type', 'application/pdf');
        }
        // E68: la factura comercial lleva el RIF del comprador.
        $this->orden->comprador->update(['rif' => 'J-12345678-9']);
        $rif = null;
        View::composer('pdf.factura_comercial', function ($v) use (&$rif) {
            $rif = $v->getData()['o']->comprador->rif;
        });
        $this->get("{$base}/factura_comercial")->assertOk();
        $this->assertSame('J-12345678-9', $rif);
        $this->como($this->userFab);
        $this->get("{$base}/guia_remision")->assertOk();
        $this->getJson("{$base}/factura_comercial")->assertForbidden();
        $this->getJson("{$base}/packing_list")->assertForbidden();
    }
}

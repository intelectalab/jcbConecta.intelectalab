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
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** E4: órdenes TRADE PROTECT, ADVANCE CONTROL, recepción, documentos y calificación. */
class OrdenesTest extends TestCase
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

        // Cotización respondida y aceptada en modalidad B (12 %): 600 x 5 = 3000 + 360 = 3360.
        Sanctum::actingAs($this->userComp, ['acceso']);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        Sanctum::actingAs($this->userComp, ['acceso']);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'B'])->assertOk();
        $this->orden = Orden::firstOrFail();
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    private function registrarYVincularAnticipo(): Anticipo
    {
        $this->como($this->userComp);
        $id = $this->post('/api/anticipos', ['monto' => 1680, 'referencia' => 'TRF-001', 'fecha_pago' => today()->toDateString(),
            'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->create('voucher.pdf', 50, 'application/pdf')],
            ['Accept' => 'application/json'])->assertCreated()->json('id');
        $this->actuarComo('finanzas');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'verificar'])->assertOk();
        $this->actuarComo('gerencia');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'confirmar'])->assertOk();
        $this->getJson("/api/anticipos/{$id}/ordenes")->assertOk()->assertJsonPath('0.sugerida', true)->assertJsonPath('0.sugerido', 1680);
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'vincular', 'orden_id' => $this->orden->id])->assertOk();

        return Anticipo::findOrFail($id);
    }

    public function test_flujo_completo_desde_el_anticipo_hasta_la_calificacion(): void
    {
        $this->assertSame(6, $this->orden->hitos()->count(), 'Al aceptar la cotización se crea el plan de hitos.');

        $a = $this->registrarYVincularAnticipo();
        $this->assertSame('AN-0001', $a->codigo);
        $this->assertSame(Anticipo::COMPROMETIDO, $a->estado);
        $this->assertSame(1, $this->orden->fresh()->hito_actual);

        // Producción no se inicia sin los términos de ambas partes (P-19).
        $this->como($this->userFab);
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 2])->assertStatus(422)
            ->assertJsonPath('errors.numero.0', 'La producción no se inicia hasta que el comprador y el fabricante acepten los términos.');
        $this->postJson("/api/ordenes/{$this->orden->id}/terminos", ['acepto' => true])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/ordenes/{$this->orden->id}/terminos", ['acepto' => true])->assertOk();
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 2])->assertStatus(422)
            ->assertJsonPath('errors.numero.0', 'Este hito lo reporta el fabricante.');

        $this->como($this->userFab);
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 3])->assertStatus(422);
        foreach ([2, 3, 4] as $n) {
            $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => $n])->assertOk();
            if ($n === 2) {
                $this->post("/api/ordenes/{$this->orden->id}/evidencias", ['archivo' => UploadedFile::fake()->image('corte.jpg')], ['Accept' => 'application/json'])->assertCreated();
            }
        }
        // El hito 5 solo se registra con la recepción.
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 5])->assertStatus(422);

        $this->actuarComo('almacen');
        $this->getJson('/api/recepcion')->assertOk()->assertJsonPath('indicadores.por_recibir', 1);
        $ubicacion = Ubicacion::where('codigo', 'A-01')->value('id');
        $this->postJson("/api/recepcion/{$this->orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 12, 'peso_kg' => 170.5, 'puntos' => $this->puntosConformes(),
            'unidades' => 600, 'ubicacion_id' => $ubicacion])->assertCreated();
        $this->assertSame(600, $this->orden->fresh()->saldoAlmacen(), 'La recepción crea el ingreso al almacén (P-18).');
        $this->assertSame(5, $this->orden->fresh()->hito_actual);

        $this->actuarComo('finanzas');
        $this->postJson("/api/ordenes/{$this->orden->id}/saldo", ['referencia' => 'TRF-002', 'monto' => 1680])->assertOk();
        $this->confirmarSaldo($this->orden);

        $this->actuarComo();
        // La entrega solo se registra con la ficha de envío (P-20), después de despachar todo el saldo.
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 6])->assertStatus(422);
        $this->actuarComo('almacen');
        $ficha = ['bultos' => 12, 'peso_kg' => 170.5, 'consignatario' => 'Distribuidora', 'destino' => 'Caracas', 'via' => 'Aérea',
            'transportista' => 'Carga Uno', 'guia' => 'G-1', 'fecha_salida' => today()->toDateString()];
        $this->postJson("/api/envios/{$this->orden->id}", $ficha + ['fecha_entrega' => today()->toDateString()])->assertStatus(422)
            ->assertJsonPath('errors.fecha_entrega.0', 'Aún quedan 600 u. en el almacén: registra la salida a despacho antes de la entrega.');
        $this->postJson("/api/envios/{$this->orden->id}", $ficha)->assertOk();
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 600])->assertCreated();
        $this->postJson("/api/envios/{$this->orden->id}", $ficha + ['fecha_entrega' => today()->toDateString()])->assertOk();
        $this->assertSame(6, $this->orden->fresh()->hito_actual);
        $this->assertSame(Anticipo::APLICADO, $a->fresh()->estado, 'Al entregar, el anticipo comprometido pasa a Aplicado (regla 6).');

        $this->como($this->userComp);
        $this->postJson("/api/ordenes/{$this->orden->id}/calificacion", ['estrellas' => 5, 'comentario' => 'Muy buen acabado'])->assertOk();
        $this->postJson("/api/ordenes/{$this->orden->id}/calificacion", ['estrellas' => 4])->assertStatus(422);
        $this->getJson("/api/fabricantes-verificados/{$this->fab->id}")->assertOk()
            ->assertJsonPath('calificacion.promedio', 5)->assertJsonPath('calificacion.entregados', 1)->assertJsonPath('opiniones.0.comentario', 'Muy buen acabado');
        $this->getJson("/api/ordenes/{$this->orden->id}/documentos/constancia_entrega")->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    public function test_cada_parte_ve_solo_lo_suyo_y_los_montos_que_le_corresponden(): void
    {
        $otro = Comprador::create(['razon_social' => 'Otra', 'rif' => 'J-2', 'pais' => 'Venezuela', 'ciudad' => 'Valencia', 'contacto' => 'Ana',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $this->como($this->crearUsuario('comprador', ['comprador_id' => $otro->id]));
        $this->getJson('/api/ordenes')->assertOk()->assertJsonCount(0, 'ordenes');
        $this->getJson("/api/ordenes/{$this->orden->id}")->assertNotFound();
        $this->postJson('/api/anticipos', ['monto' => 10, 'referencia' => 'X', 'fecha_pago' => today()->toDateString(), 'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->image('v.jpg')])
            ->assertStatus(422)->assertJsonValidationErrors('orden_id');

        $this->como($this->userFab);
        $r = $this->getJson("/api/ordenes/{$this->orden->id}")->assertOk();
        $this->assertNull($r->json('montos.total_comprador'), 'El fabricante no ve lo que paga el comprador.');
        $this->assertNull($r->json('modalidad.monto_jcb'));
        $this->assertNull($r->json('costeo'));
        $this->assertSame(3000, $r->json('montos.valor_mercaderia'));
        $this->getJson('/api/ordenes')->assertJsonPath('indicadores.valor_en_curso', 3000);
        $this->getJson("/api/ordenes/{$this->orden->id}/documentos/proforma")->assertForbidden();
        $this->getJson('/api/anticipos')->assertForbidden();

        $this->como($this->userComp);
        $r = $this->getJson("/api/ordenes/{$this->orden->id}")->assertOk();
        $this->assertNull($r->json('montos.valor_mercaderia'), 'En modalidad B el margen de reventa es interno.');
        $this->assertNull($r->json('modalidad.monto_jcb'));
        $this->assertNull($r->json('auditoria'));
        $this->assertSame(3360, $r->json('montos.total_comprador'));
        $this->getJson("/api/ordenes/{$this->orden->id}/documentos/orden_compra")->assertForbidden();
        $this->getJson("/api/ordenes/{$this->orden->id}/documentos/proforma")->assertOk()->assertHeader('content-type', 'application/pdf');

        $this->actuarComo();
        $r = $this->getJson("/api/ordenes/{$this->orden->id}")->assertOk();
        $this->assertSame(360, $r->json('modalidad.monto_jcb'));
        $this->assertSame('Margen de trading JCB', $r->json('costeo.etiqueta_jcb'));
        $this->getJson('/api/ordenes')->assertJsonPath('indicadores.valor_en_curso', 3360)->assertJsonPath('ordenes.0.riesgo.tipo', 'anticipo');
    }

    public function test_reglas_de_anticipos_y_reclamos(): void
    {
        $this->como($this->userComp);
        $this->getJson('/api/anticipos')->assertOk()->assertJsonPath('ordenes_pendientes.0.sugerido', 1680);
        $this->postJson('/api/anticipos', ['monto' => 100, 'referencia' => 'T', 'fecha_pago' => today()->addDay()->toDateString(), 'comprobante' => UploadedFile::fake()->image('v.jpg')])
            ->assertStatus(422)->assertJsonPath('errors.fecha_pago.0', 'La fecha del pago no puede ser futura.');
        $this->post('/api/anticipos', ['monto' => 100, 'referencia' => 'T', 'fecha_pago' => today()->toDateString(),
            'comprobante' => UploadedFile::fake()->create('script.exe', 10, 'application/octet-stream')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('comprobante');
        $id = $this->postJson('/api/anticipos', ['monto' => 100, 'referencia' => 'T', 'fecha_pago' => today()->toDateString(), 'comprobante' => UploadedFile::fake()->image('v.jpg')])->assertCreated()->json('id');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'verificar'])->assertForbidden();

        // E6: no se acepta un segundo anticipo para una orden que ya tiene uno por verificar, ni para una orden iniciada.
        $this->postJson('/api/anticipos', ['monto' => 1680, 'referencia' => 'A', 'fecha_pago' => today()->toDateString(), 'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->image('v.jpg')])->assertCreated();
        $this->postJson('/api/anticipos', ['monto' => 1680, 'referencia' => 'B', 'fecha_pago' => today()->toDateString(), 'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->image('v.jpg')])
            ->assertStatus(422)->assertJsonValidationErrors('orden_id');
        $this->orden->update(['hito_actual' => 3]);
        Anticipo::where('referencia', 'A')->delete();
        $this->postJson('/api/anticipos', ['monto' => 1680, 'referencia' => 'C', 'fecha_pago' => today()->toDateString(), 'orden_id' => $this->orden->id, 'comprobante' => UploadedFile::fake()->image('v.jpg')])
            ->assertStatus(422)->assertJsonValidationErrors('orden_id');
        $this->orden->update(['hito_actual' => 0]);

        $this->actuarComo('finanzas');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'confirmar'])->assertStatus(422);
        $this->getJson('/api/anticipos')->assertJsonPath('indicadores.por_verificar', 100);

        // P-57: el reclamo (antes incidencia): el comprador lo abre, el fabricante responde, JCB lo cierra. Sin datos de contacto.
        $this->como($this->userComp);
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Reclamo', 'motivo' => 'Escríbeme a ventas@correo.com por favor'])->assertStatus(422);
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Reclamo', 'motivo' => 'Faltan 20 unidades talla M en la caja 3'])->assertCreated();
        $caso = $this->orden->casos()->firstOrFail();
        $this->getJson('/api/ordenes')->assertJsonPath('indicadores.con_reclamo', 1)->assertJsonPath('ordenes.0.riesgo.tipo', 'reclamo');
        $this->como($this->userFab);
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Cancelación', 'motivo' => 'El fabricante no cancela órdenes'])->assertStatus(422);
        $this->postJson("/api/casos/{$caso->id}/mensajes", ['texto' => 'Enviamos el faltante'])->assertCreated();
        $this->postJson("/api/casos/{$caso->id}/cerrar", ['estado' => 'Resuelto', 'resolucion' => 'Cerrado'])->assertForbidden();
        $this->actuarComo();
        $this->postJson("/api/casos/{$caso->id}/cerrar", ['estado' => 'Resuelto', 'resolucion' => 'Faltante repuesto'])->assertOk();
        $this->assertSame('Resuelto', $caso->fresh()->estado);
    }

    public function test_revision_anticipo_insuficiente_privacidad_y_plazo_de_incidencias(): void
    {
        // E12: un anticipo menor que el que pide la condición de pago (50 % = 1680) no se vincula.
        $this->como($this->userComp);
        $id = $this->postJson('/api/anticipos', ['monto' => 1000, 'referencia' => 'PARCIAL', 'fecha_pago' => today()->toDateString(), 'comprobante' => UploadedFile::fake()->image('v.jpg')])->assertCreated()->json('id');
        $this->actuarComo('finanzas');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'verificar'])->assertOk();
        $this->actuarComo('gerencia');
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'confirmar'])->assertOk();
        $this->getJson("/api/anticipos/{$id}/ordenes")->assertOk()->assertJsonPath('0.cubre', false);
        $this->postJson("/api/anticipos/{$id}/accion", ['accion' => 'vincular', 'orden_id' => $this->orden->id])->assertStatus(422)
            ->assertJsonPath('errors.orden_id.0', "El anticipo (US$ 1,000.00) no cubre lo que pide la condición de pago de {$this->orden->codigo} (US$ 1,680.00).");
        $this->assertSame(0, $this->orden->fresh()->hito_actual);

        // E7: el fabricante no ve el anticipo del comprador. E22: el plazo de incidencias sale de Configuración
        // y queda congelado en la orden: cambiarlo después no altera los términos ya aceptados.
        $this->registrarYVincularAnticipo();
        $this->como($this->userFab);
        $this->assertNull($this->getJson("/api/ordenes/{$this->orden->id}")->assertOk()->json('pagos.anticipo'));
        $this->actuarComo();
        $this->putJson('/api/configuracion', ['valores' => ['incidencia_horas' => 48]])->assertOk();
        $this->como($this->userComp);
        $r = $this->getJson("/api/ordenes/{$this->orden->id}")->assertOk()->assertJsonPath('terminos.horas_incidencia', 72);
        $this->assertStringContainsString('dentro de las 72 horas', implode(' ', $r->json('terminos.textos')));
    }

    public function test_planificacion_muestra_cronograma_y_capacidad_del_fabricante(): void
    {
        $this->registrarYVincularAnticipo();
        $this->como($this->userFab);
        $r = $this->getJson('/api/planificacion')->assertOk();
        $r->assertJsonPath('cronograma.0.codigo', $this->orden->codigo)->assertJsonPath('cronograma.0.comprador', null)
            ->assertJsonPath('capacidad.0.en_produccion', 600)->assertJsonCount(6, 'cronograma.0.hitos');
        $this->assertSame(Plan::inicial('fabricante')->capacidad_mensual, $r->json('capacidad.0.capacidad'));
    }
}

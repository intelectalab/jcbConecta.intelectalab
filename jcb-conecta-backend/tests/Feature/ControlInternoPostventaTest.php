<?php

namespace Tests\Feature;

use App\Models\Anticipo;
use App\Models\Caso;
use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Feriado;
use App\Models\Orden;
use App\Models\PagoFabricante;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\Rol;
use App\Models\SolicitudPagoFabricante;
use App\Models\User;
use App\Support\DiasHabiles;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-1: permisos por nivel (P-47), días hábiles (P-60), casos (P-57) y cancelación de órdenes (P-58). */
class ControlInternoPostventaTest extends TestCase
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

        // Orden B: 600 x 5 = 3000 + 12 % = 3360; anticipo sugerido 1680.
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'B'])->assertOk();
        $this->orden = Orden::firstOrFail();
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    /** Anticipo de 1680 comprometido a la orden (hito 1). */
    private function anticipoComprometido(): Anticipo
    {
        $a = Anticipo::create(['codigo' => 'AN-0001', 'comprador_id' => $this->comp->id, 'orden_id' => $this->orden->id, 'monto' => 1680,
            'referencia' => 'TRF-1', 'fecha_pago' => today(), 'estado' => Anticipo::COMPROMETIDO]);
        $this->orden->update(['hito_actual' => 1]);

        return $a;
    }

    private function pedirCancelacion(): Caso
    {
        $this->como($this->userComp);
        $id = $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Cancelación', 'motivo' => 'Cambiamos el plan de compras'])
            ->assertCreated()->json('id');

        return Caso::findOrFail($id);
    }

    public function test_p47_niveles_por_ruta_y_matriz_editable(): void
    {
        // Almacén con nivel "ver" en Órdenes: consulta, pero no registra hitos.
        $admin = $this->actuarComo();
        $almacen = Rol::where('clave', 'almacen')->firstOrFail();
        $this->putJson('/api/equipo/permisos', ['rol_id' => $almacen->id, 'modulo' => 'ordenes', 'nivel' => 'ver'])->assertOk();
        $this->putJson('/api/equipo/permisos', ['rol_id' => Rol::where('clave', 'administrador')->value('id'), 'modulo' => 'ordenes', 'nivel' => 'ver'])
            ->assertStatus(422);
        $this->putJson('/api/equipo/permisos', ['rol_id' => $almacen->id, 'modulo' => 'catalogo', 'nivel' => 'ver'])
            ->assertStatus(422)->assertJsonPath('errors.modulo.0', 'El módulo no es de uso interno.');
        $this->getJson('/api/equipo/permisos')->assertOk()->assertJsonPath('niveles', ['ver', 'editar', 'aprobar']);

        $this->actuarComo('almacen');
        $this->getJson('/api/ordenes')->assertOk();
        $this->postJson("/api/ordenes/{$this->orden->id}/hitos", ['numero' => 2])->assertForbidden()
            ->assertJsonPath('message', 'Tu nivel en este módulo es solo de consulta.');

        // Dar acceso a un módulo nuevo copia la sección del menú del Administrador; quitarlo lo saca del menú.
        Sanctum::actingAs($admin, ['acceso']);
        $this->putJson('/api/equipo/permisos', ['rol_id' => $almacen->id, 'modulo' => 'pagos_fabricante', 'nivel' => 'editar'])->assertOk();
        $this->actuarComo('almacen');
        $this->getJson('/api/menu')->assertOk();
        $this->assertTrue(User::latest('id')->first()->puede('pagos_fabricante', 'editar'));
        Sanctum::actingAs($admin, ['acceso']);
        $this->putJson('/api/equipo/permisos', ['rol_id' => $almacen->id, 'modulo' => 'pagos_fabricante', 'nivel' => null])->assertOk();
        $this->assertFalse(User::latest('id')->first()->puedeUsarModulo('pagos_fabricante'));

        // Reembolsar un anticipo es una aprobación: Compras y Finanzas quedan con «editar» y no pueden (D-31).
        $compras = Rol::where('clave', 'compras')->firstOrFail();
        $this->putJson('/api/equipo/permisos', ['rol_id' => $compras->id, 'modulo' => 'advance', 'nivel' => 'editar'])->assertOk();
        $a = Anticipo::create(['codigo' => 'AN-0009', 'comprador_id' => $this->comp->id, 'monto' => 100, 'referencia' => 'X', 'fecha_pago' => today(), 'estado' => Anticipo::CONFIRMADO]);
        $this->actuarComo('compras');
        $this->postJson("/api/anticipos/{$a->id}/accion", ['accion' => 'reembolsar'])->assertForbidden();
        $this->actuarComo('finanzas');
        $this->postJson("/api/anticipos/{$a->id}/accion", ['accion' => 'reembolsar'])->assertForbidden();
        $this->actuarComo('gerencia');
        $this->postJson("/api/anticipos/{$a->id}/accion", ['accion' => 'reembolsar'])->assertOk();
    }

    public function test_p60_dias_habiles_y_feriados(): void
    {
        // Viernes 04/12/2026 + 3 días hábiles: 07 (lun), 08 y 09 son feriados, 10 (jue), 11 (vie).
        $this->assertSame('2026-12-11', DiasHabiles::sumar(Carbon::parse('2026-12-04'), 3)->toDateString());

        $this->actuarComo();
        $this->postJson('/api/feriados', ['fecha' => '2026-12-08', 'descripcion' => 'Repetido'])->assertStatus(422)
            ->assertJsonPath('errors.fecha.0', 'Ya hay un feriado en esa fecha.');
        $id = Feriado::whereDate('fecha', '2026-12-09')->value('id');
        $this->deleteJson("/api/feriados/{$id}")->assertOk();
        $this->assertSame('2026-12-10', DiasHabiles::sumar(Carbon::parse('2026-12-04'), 3)->toDateString());
        $this->getJson('/api/papelera/feriados')->assertOk()->assertJsonPath('data.0.titulo', '09/12/2026 · Batalla de Ayacucho');
        $this->getJson('/api/feriados?anio=2026')->assertOk()->assertJsonCount(15, 'feriados');
        // E67: agregar otra vez ese día recupera el feriado quitado, con la nueva descripción.
        $this->postJson('/api/feriados', ['fecha' => '2026-12-09', 'descripcion' => 'Ayacucho'])->assertCreated()->assertJsonPath('id', $id);
        $this->getJson('/api/feriados?anio=2026')->assertJsonCount(16, 'feriados')->assertJsonFragment(['descripcion' => 'Ayacucho']);
    }

    public function test_p58_cancelacion_antes_de_la_produccion_reembolsa_todo(): void
    {
        $a = $this->anticipoComprometido();
        $caso = $this->pedirCancelacion();
        $this->assertSame(Caso::ABIERTO, $caso->estado);
        $this->assertTrue($caso->plazo_at->gt(today()));

        // Comercial tiene "editar" en casos: analiza, pero no aprueba.
        $this->actuarComo('comercial');
        $this->postJson("/api/casos/{$caso->id}/analizar")->assertOk();
        $this->postJson("/api/casos/{$caso->id}/cancelacion/aprobar", ['resolucion' => 'Aprobada'])->assertForbidden();
        $this->postJson("/api/casos/{$caso->id}/cerrar", ['estado' => 'Resuelto', 'resolucion' => 'Cerrado'])->assertStatus(422);

        $this->actuarComo('gerencia');
        $this->getJson("/api/casos/{$caso->id}")->assertOk()->assertJsonPath('reembolso.reembolso', 1680)
            ->assertJsonPath('acciones.aprobar_cancelacion', true);
        $this->postJson("/api/casos/{$caso->id}/cancelacion/aprobar", ['resolucion' => 'Cancelación aprobada sin costo'])->assertOk();

        $o = $this->orden->fresh();
        $this->assertNotNull($o->cancelada_at);
        $this->assertSame(Anticipo::REEMBOLSADO, $a->fresh()->estado);
        $this->assertSame('1680.00', $a->fresh()->monto_reembolsado);
        $this->assertSame(Caso::RESUELTO, $caso->fresh()->estado);
        // Una orden cancelada ya no tiene saldo por pagar al fabricante.
        $this->assertSame(0.0, $o->saldoFabricante());

        // La orden cancelada no avanza, no admite otra cancelación ni devolución, y se ve como Cancelada.
        $this->como($this->userFab);
        $this->postJson("/api/ordenes/{$o->id}/hitos", ['numero' => 2])->assertStatus(422)->assertJsonPath('errors.numero.0', 'La orden está cancelada.');
        $this->como($this->userComp);
        $this->postJson("/api/ordenes/{$o->id}/casos", ['tipo' => 'Cancelación', 'motivo' => 'Otra vez la misma orden'])->assertStatus(422);
        $this->getJson('/api/ordenes')->assertJsonPath('ordenes.0.etapa', 'Cancelada')->assertJsonPath('ordenes.0.riesgo.tipo', 'cancelada');
        $this->getJson('/api/estado-cuenta')->assertOk();
    }

    public function test_p58_con_produccion_iniciada_el_fabricante_acepta_y_se_descuenta_lo_pagado(): void
    {
        $a = $this->anticipoComprometido();
        $this->orden->update(['hito_actual' => 2]);
        PagoFabricante::create(['orden_id' => $this->orden->id, 'fecha' => today(), 'monto' => 500, 'referencia' => 'P-1', 'concepto' => 'Adelanto']);
        // F2-2: una solicitud de pago pendiente se rechaza sola al cancelar la orden.
        $pendiente = SolicitudPagoFabricante::create(['codigo' => 'SP-9001', 'orden_id' => $this->orden->id, 'concepto' => 'Saldo',
            'monto' => 400, 'estado' => 'Solicitado']);
        $caso = $this->pedirCancelacion();

        $this->actuarComo();
        $this->postJson("/api/casos/{$caso->id}/cancelacion/aprobar", ['resolucion' => 'Aprobada'])->assertStatus(422)
            ->assertJsonPath('errors.caso.0', 'La producción ya se inició: falta que el fabricante acepte la cancelación.');

        // El fabricante ve la solicitud, pero no el anticipo del comprador (E7).
        $this->como($this->userFab);
        $this->getJson("/api/casos/{$caso->id}")->assertOk()->assertJsonPath('reembolso', null)->assertJsonPath('acciones.responder_cancelacion', true);
        $this->postJson("/api/casos/{$caso->id}/cancelacion/responder", ['acepta' => true, 'comentario' => 'Entendido'])->assertOk();
        $this->postJson("/api/casos/{$caso->id}/cancelacion/responder", ['acepta' => false])->assertStatus(422);

        $this->actuarComo();
        $this->getJson("/api/casos/{$caso->id}")->assertJsonPath('reembolso.pagado_taller', 500)->assertJsonPath('reembolso.reembolso', 1180);
        $this->postJson("/api/casos/{$caso->id}/cancelacion/aprobar", ['resolucion' => 'Se descuenta el adelanto al taller'])->assertOk();
        $this->assertSame('1180.00', $a->fresh()->monto_reembolsado);
        $this->assertSame('1180.00', $caso->fresh()->monto_reembolso);
        $this->assertSame('Rechazado', $pendiente->fresh()->estado);
        $this->assertSame('La orden se canceló.', $pendiente->fresh()->motivo_rechazo);
    }

    public function test_v3_caso_con_asunto_prioridad_y_cantidad_y_v4_historial_por_parte(): void
    {
        $this->como($this->userComp);
        $base = ['tipo' => Caso::RECLAMO, 'motivo' => 'Media tonelada llegó dañada.'];
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", $base + ['asunto' => 'Inventado', 'cantidad_afectada' => $this->orden->cantidad + 1])
            ->assertStatus(422)->assertJsonValidationErrors(['asunto', 'cantidad_afectada']);
        $id = $this->postJson("/api/ordenes/{$this->orden->id}/casos", $base + ['asunto' => 'Producto dañado', 'prioridad' => 'Alta', 'cantidad_afectada' => 5])->assertCreated()->json('id');
        $this->getJson("/api/casos/{$id}")->assertJsonPath('asunto', 'Producto dañado')->assertJsonPath('prioridad', 'Alta')->assertJsonPath('cantidad_afectada', 5);

        // La app instalada no envía los datos nuevos: el caso se crea con prioridad Media.
        $this->como($this->userFab);
        $otro = $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => Caso::RECLAMO, 'motivo' => 'Falta la confirmación de tallas.'])->assertCreated()->json('id');
        $this->assertSame('Media', Caso::find($otro)->prioridad);
        $codigo = Caso::find($otro)->codigo;

        // V4: las partes ven el historial sin montos ni la bitácora; el comprador no ve el caso que abrió el fabricante.
        $r = $this->getJson("/api/ordenes/{$this->orden->id}")->assertOk()->assertJsonPath('auditoria', null);
        $this->assertStringContainsString($codigo, json_encode($r->json('historial')));
        $this->assertStringNotContainsString('US$', json_encode($r->json('historial')));
        $this->como($this->userComp);
        $h = json_encode($this->getJson("/api/ordenes/{$this->orden->id}")->json('historial'), JSON_UNESCAPED_UNICODE);
        $this->assertStringContainsString('Orden creada', $h);
        $this->assertStringNotContainsString($codigo, $h);

        // JCB puede abrir reclamos desde su pantalla y ve en la bitácora los casos de la orden.
        $this->actuarComo();
        $this->getJson('/api/casos')->assertJsonPath('puede_abrir', true);
        $this->assertStringContainsString($codigo, json_encode($this->getJson("/api/ordenes/{$this->orden->id}")->json('auditoria')));
    }

    public function test_p57_reglas_de_cada_tipo_y_privacidad(): void
    {
        // Antes del despacho no hay devolución; después del despacho no hay cancelación.
        $this->como($this->userComp);
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Devolución', 'motivo' => 'Quiero devolver la mercadería'])
            ->assertStatus(422)->assertJsonPath('errors.tipo.0', 'La devolución se solicita desde el despacho; antes, solicita la cancelación.');
        $this->orden->update(['hito_actual' => 4]);
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Cancelación', 'motivo' => 'Ya no la necesitamos'])
            ->assertStatus(422)->assertJsonPath('errors.tipo.0', 'La orden ya se despachó: no se cancela; solicita una devolución.');
        $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Devolución', 'motivo' => 'Llegaron tallas equivocadas'])->assertCreated();

        // El reclamo que abre el fabricante (por ejemplo, de un pago) es entre él y JCB: el comprador no lo ve.
        $this->como($this->userFab);
        $id = $this->postJson("/api/ordenes/{$this->orden->id}/casos", ['tipo' => 'Reclamo', 'motivo' => 'No recibimos el adelanto acordado'])
            ->assertCreated()->json('id');
        $this->como($this->userComp);
        $this->getJson("/api/casos/{$id}")->assertNotFound();
        $this->getJson('/api/casos')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.tipo', 'Devolución');

        // Un usuario con nivel "ver" en casos consulta, pero no escribe.
        $this->actuarComo('almacen');
        $this->getJson("/api/casos/{$id}")->assertOk()->assertJsonPath('acciones.responder', false);
        $this->postJson("/api/casos/{$id}/mensajes", ['texto' => 'Revisando'])->assertForbidden();
        $this->actuarComo('comercial');
        $this->postJson("/api/casos/{$id}/mensajes", ['texto' => 'Lo revisamos con Finanzas'])->assertCreated();
        $this->getJson('/api/casos?estado=en_curso')->assertOk()->assertJsonPath('resumen.en_curso', 2);
    }
}

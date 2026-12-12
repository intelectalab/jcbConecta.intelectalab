<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Cobro;
use App\Models\Comprador;
use App\Models\ContratacionPublicidad;
use App\Models\Cupon;
use App\Models\Fabricante;
use App\Models\Notificacion;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-5 Membresías y publicidad: cobros con voucher (D-6), plan pagado y vencimiento (D-7), cupones (D-9) y publicidad (D-11 a D-13). */
class MembresiasPublicidadTest extends TestCase
{
    private Comprador $comp;

    private User $userComp;

    private User $finanzas;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $this->comp = $this->comprador('Distribuidora Uno');
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $this->comp->id]);
        $this->finanzas = $this->crearUsuario('finanzas');
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    private function comprador(string $nombre): Comprador
    {
        return Comprador::create(['razon_social' => $nombre, 'rif' => 'J-'.random_int(1, 99999), 'pais' => 'Venezuela', 'ciudad' => 'Caracas',
            'contacto' => 'Luis', 'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
    }

    private function plan(string $nombre): Plan
    {
        return Plan::where('tipo', 'comprador')->where('nombre', $nombre)->firstOrFail();
    }

    private function voucher(): UploadedFile
    {
        return UploadedFile::fake()->create('voucher.pdf', 80, 'application/pdf');
    }

    private function pagar(array $datos): \Illuminate\Testing\TestResponse
    {
        return $this->post('/api/mi-membresia/pagos', $datos + ['referencia' => 'TRF-1', 'comprobante' => $this->voucher()], ['Accept' => 'application/json']);
    }

    public function test_paga_en_soles_con_cupon_y_finanzas_aprueba_el_plan_con_su_vigencia(): void
    {
        $business = $this->plan('Business');
        $business->update(['precio_mensual' => 49, 'precio_incluye_impuesto' => false]);
        Cupon::create(['codigo' => 'GAMARRA10', 'descripcion' => '10 % de bienvenida', 'porcentaje' => 10, 'aplica_a' => 'comprador', 'activo' => true]);

        // Sin tipo de cambio solo se paga en dólares (D-8).
        $this->como($this->userComp);
        $this->postJson('/api/mi-membresia/calcular', ['plan_id' => $business->id, 'meses' => 3, 'moneda' => 'PEN'])->assertUnprocessable()->assertJsonValidationErrors('moneda');
        $this->como($this->finanzas);
        $this->postJson('/api/membresias/tipos-cambio', ['fecha' => today()->toDateString(), 'valor' => 3.75])->assertOk();

        $this->como($this->userComp);
        $calculo = $this->postJson('/api/mi-membresia/calcular', ['plan_id' => $business->id, 'meses' => 3, 'moneda' => 'PEN', 'cupon' => 'gamarra10'])->assertOk()->json();
        $this->assertEquals([147.0, 14.7, 132.3, 3.75, 496.13], [$calculo['precio'], $calculo['descuento'], $calculo['monto'], $calculo['tipo_cambio'], $calculo['monto_moneda']]);

        // El plan gratis no se paga y los meses son 1, 3, 6 o 12.
        $this->postJson('/api/mi-membresia/calcular', ['plan_id' => Plan::inicial('comprador')->id, 'meses' => 1, 'moneda' => 'USD'])->assertUnprocessable();
        $this->postJson('/api/mi-membresia/calcular', ['plan_id' => $business->id, 'meses' => 2, 'moneda' => 'USD'])->assertUnprocessable();

        $this->pagar(['plan_id' => $business->id, 'meses' => 3, 'moneda' => 'PEN', 'cupon' => 'GAMARRA10'])->assertCreated();
        $cobro = Cobro::where('empresa_id', $this->comp->id)->where('concepto', 'membresia')->latest('id')->firstOrFail();
        $this->assertSame([Cobro::PENDIENTE, '132.30', 'PEN', '496.13'], [$cobro->estado, $cobro->monto, $cobro->moneda, $cobro->monto_moneda]);
        // Un pago por verificar a la vez.
        $this->pagar(['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD'])->assertUnprocessable();
        $this->getJson('/api/mi-membresia')->assertOk()->assertJsonPath('cobro_pendiente.codigo', $cobro->codigo);

        // La empresa no aprueba; Finanzas sí (nivel «Aprobar», D-10).
        $this->postJson("/api/membresias/cobros/{$cobro->id}/aprobar")->assertForbidden();
        $this->como($this->finanzas);
        $this->get("/api/cobros/{$cobro->id}/comprobante")->assertOk();
        $this->postJson("/api/membresias/cobros/{$cobro->id}/aprobar")->assertOk();

        $this->comp->refresh();
        $this->assertSame($business->id, $this->comp->plan_id);
        $this->assertSame(today()->addMonthsNoOverflow(3)->subDay()->toDateString(), $this->comp->plan_hasta->toDateString());
        $this->assertSame(Cobro::APROBADO, $cobro->fresh()->estado);
        $this->assertTrue(Notificacion::where('user_id', $this->userComp->id)->where('texto', 'like', "Confirmamos tu pago {$cobro->codigo}%")->exists());
        $this->postJson("/api/membresias/cobros/{$cobro->id}/rechazar", ['nota' => 'x'])->assertUnprocessable();
    }

    public function test_el_cupon_se_usa_una_vez_por_empresa_y_respeta_usos_y_tipo(): void
    {
        $business = $this->plan('Business');
        Cupon::create(['codigo' => 'UNO', 'descripcion' => 'Una empresa', 'porcentaje' => 20, 'usos_maximos' => 1, 'aplica_a' => 'ambos', 'activo' => true]);
        Cupon::create(['codigo' => 'FAB', 'descripcion' => 'Solo fabricantes', 'porcentaje' => 20, 'aplica_a' => 'fabricante', 'activo' => true]);
        Cupon::create(['codigo' => 'SIEMPRE', 'descripcion' => 'Todos los cobros', 'porcentaje' => 5, 'aplica_a' => 'ambos', 'todos_los_cobros' => true, 'activo' => true]);
        Cupon::create(['codigo' => 'VIEJO', 'descripcion' => 'Vencido', 'porcentaje' => 5, 'hasta' => today()->subDay(), 'aplica_a' => 'ambos', 'activo' => true]);
        $calcular = fn (string $cupon) => $this->postJson('/api/mi-membresia/calcular', ['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD', 'cupon' => $cupon]);

        $this->como($this->userComp);
        $calcular('FAB')->assertUnprocessable()->assertJsonPath('errors.cupon.0', 'El cupón no aplica a tu tipo de cuenta.');
        $calcular('VIEJO')->assertJsonPath('errors.cupon.0', 'El cupón no está vigente.');
        $this->pagar(['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD', 'cupon' => 'UNO'])->assertCreated();
        $calcular('UNO')->assertJsonPath('errors.cupon.0', 'Ya usaste este cupón.');

        // Otra empresa no lo puede usar: el único uso está tomado. Si el primer pago se anula, el uso se libera.
        $otro = $this->crearUsuario('comprador', ['comprador_id' => $this->comprador('Moda Dos')->id]);
        $this->como($otro);
        $calcular('UNO')->assertJsonPath('errors.cupon.0', 'El cupón ya alcanzó su número de usos.');
        $this->como($this->userComp);
        $cobro = Cobro::where('empresa_id', $this->comp->id)->latest('id')->first();
        $this->postJson("/api/mi-membresia/pagos/{$cobro->id}/anular")->assertOk();
        $this->como($otro);
        $calcular('UNO')->assertOk();

        // «Todos los cobros»: la misma empresa lo vuelve a usar.
        $this->como($this->userComp);
        $this->pagar(['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD', 'cupon' => 'SIEMPRE'])->assertCreated();
        $this->como($this->finanzas);
        $this->postJson('/api/membresias/cobros/'.Cobro::latest('id')->value('id').'/aprobar')->assertOk();
        $this->como($this->userComp);
        $calcular('SIEMPRE')->assertOk();

        // Un cupón usado no se borra ni cambia su descuento: se desactiva.
        $this->como($this->finanzas);
        $siempre = Cupon::where('codigo', 'SIEMPRE')->first();
        $this->deleteJson("/api/membresias/cupones/{$siempre->id}")->assertConflict();
        $this->putJson("/api/membresias/cupones/{$siempre->id}", ['codigo' => 'SIEMPRE', 'descripcion' => 'x', 'porcentaje' => 50, 'aplica_a' => 'ambos',
            'todos_los_cobros' => true, 'activo' => true])->assertUnprocessable();
        $this->putJson("/api/membresias/cupones/{$siempre->id}", ['codigo' => 'SIEMPRE', 'descripcion' => 'x', 'porcentaje' => 5, 'aplica_a' => 'ambos',
            'todos_los_cobros' => true, 'activo' => false])->assertOk();
        $this->assertFalse($siempre->fresh()->activo);
    }

    public function test_renovar_suma_desde_el_vencimiento_y_al_vencer_vuelve_al_plan_inicial(): void
    {
        $business = $this->plan('Business');
        $this->comp->update(['plan_id' => $business->id, 'plan_hasta' => today()->addDays(10)]);

        $this->como($this->userComp);
        $this->pagar(['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD'])->assertCreated();
        $this->como($this->finanzas);
        $this->postJson('/api/membresias/cobros/'.Cobro::latest('id')->value('id').'/aprobar')->assertOk();
        $hasta = today()->addDays(11)->addMonthsNoOverflow(1)->subDay();
        $this->assertSame($hasta->toDateString(), $this->comp->fresh()->plan_hasta->toDateString());

        // Aviso 7 días antes.
        $this->travelTo($hasta->copy()->subDays(7));
        $this->artisan('membresias:vencer')->assertSuccessful();
        $this->assertTrue(Notificacion::where('user_id', $this->userComp->id)->where('texto', 'like', 'Tu plan Business vence en 7 días%')->exists());

        // Al día siguiente del vencimiento vuelve al plan inicial, sin perder datos.
        $this->travelTo($hasta->copy()->addDay());
        $this->artisan('membresias:vencer')->assertSuccessful();
        $this->comp->refresh();
        $this->assertSame(Plan::inicial('comprador')->id, $this->comp->plan_id);
        $this->assertNull($this->comp->plan_hasta);
        $this->assertSame(Comprador::ACTIVO, $this->comp->estado);
    }

    public function test_con_premio_vigente_pagar_el_plan_base_mantiene_el_premio_y_uno_mayor_lo_termina(): void
    {
        $premium = $this->plan('Premium');
        $business = $this->plan('Business');
        $this->comp->update(['plan_id' => $business->id, 'plan_base_id' => Plan::inicial('comprador')->id, 'premio_hasta' => today()->addDays(20)]);

        // Paga Business (igual al del premio): el premio sigue y Business queda de base hasta su vencimiento.
        $this->como($this->userComp);
        $this->pagar(['plan_id' => $business->id, 'meses' => 1, 'moneda' => 'USD'])->assertCreated();
        $this->como($this->finanzas);
        $this->postJson('/api/membresias/cobros/'.Cobro::latest('id')->value('id').'/aprobar')->assertOk();
        $this->comp->refresh();
        $this->assertSame([$business->id, $business->id], [$this->comp->plan_id, $this->comp->plan_base_id]);
        $this->assertNotNull($this->comp->premio_hasta);

        // Renovar Business se suma desde su vencimiento; pagar Premium (mayor) termina el premio.
        $this->como($this->userComp->refresh());
        $this->getJson('/api/mi-membresia')->assertJsonPath('plan_pagado_id', $business->id);
        $this->pagar(['plan_id' => $premium->id, 'meses' => 1, 'moneda' => 'USD'])->assertCreated();
        $this->como($this->finanzas);
        $this->postJson('/api/membresias/cobros/'.Cobro::latest('id')->value('id').'/aprobar')->assertOk();
        $this->comp->refresh();
        $this->assertSame([$premium->id, null, null], [$this->comp->plan_id, $this->comp->plan_base_id, $this->comp->premio_hasta]);
    }

    public function test_si_tiene_un_premio_vigente_el_premio_sigue_y_luego_vuelve_al_plan_inicial(): void
    {
        $premium = $this->plan('Premium');
        $business = $this->plan('Business');
        $this->comp->update(['plan_id' => $premium->id, 'plan_base_id' => $business->id, 'premio_hasta' => today()->addDays(20), 'plan_hasta' => today()->subDay()]);
        $this->artisan('membresias:vencer')->assertSuccessful();
        $this->comp->refresh();
        $this->assertSame([$premium->id, Plan::inicial('comprador')->id, null], [$this->comp->plan_id, $this->comp->plan_base_id, $this->comp->plan_hasta]);
    }

    // ---------- Publicidad ----------

    /** Fabricante aprobado con un producto publicado en Polos. */
    private function fabricante(string $nombre): array
    {
        $f = Fabricante::create(['razon_social' => $nombre, 'ruc' => (string) random_int(10000, 99999), 'rubro' => 'Polos',
            'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $p = $f->productos()->create(['nombre' => "Polo {$nombre}", 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);

        return [$f, $this->crearUsuario('fabricante', ['fabricante_id' => $f->id]), $p];
    }

    private function solicitarPublicidad(string $ubicacion, array $extra = []): \Illuminate\Testing\TestResponse
    {
        $espacio = \App\Models\EspacioPublicidad::where('ubicacion', $ubicacion)->value('id');

        return $this->post('/api/mi-publicidad', $extra + ['espacio_id' => $espacio, 'desde' => today()->toDateString(), 'dias' => 7, 'moneda' => 'USD',
            'referencia' => 'TRF-9', 'comprobante' => $this->voucher()], ['Accept' => 'application/json']);
    }

    public function test_el_fabricante_contrata_el_banner_jcb_lo_aprueba_y_vence_solo(): void
    {
        [$f, $u] = $this->fabricante('Textiles Uno');
        $admin = $this->crearUsuario('administrador');

        $this->como($u);
        $calculo = $this->postJson('/api/mi-publicidad/calcular', ['espacio_id' => \App\Models\EspacioPublicidad::where('ubicacion', 'banner')->value('id'),
            'dias' => 15, 'moneda' => 'USD'])->assertOk()->json();
        $this->assertEquals(150.0, $calculo['monto']);
        $this->solicitarPublicidad('banner', ['dias' => 10])->assertUnprocessable()->assertJsonValidationErrors('dias');
        $this->solicitarPublicidad('banner')->assertCreated();
        $c = ContratacionPublicidad::where('fabricante_id', $f->id)->firstOrFail();
        $this->assertSame([ContratacionPublicidad::SOLICITADO, '70.00'], [$c->estado, $c->cobro->monto]);
        // No repite el mismo espacio en fechas que se cruzan.
        $this->solicitarPublicidad('banner')->assertUnprocessable()->assertJsonValidationErrors('desde');

        // Finanzas solo ve Publicidad; Administración aprueba (D-10).
        $this->como($this->finanzas);
        $this->getJson('/api/publicidad')->assertOk()->assertJsonPath('contrataciones.0.codigo', $c->codigo);
        $this->postJson("/api/publicidad/{$c->id}/aprobar")->assertForbidden();
        $this->como($admin);
        $this->postJson("/api/publicidad/{$c->id}/aprobar")->assertOk();
        $this->assertSame([ContratacionPublicidad::ACTIVO, Cobro::APROBADO], [$c->fresh()->estado, $c->cobro->fresh()->estado]);

        // El comprador ve la marca en el banner del catálogo, rotulada como publicidad.
        $this->como($this->userComp);
        $this->getJson('/api/catalogo')->assertOk()->assertJsonPath('publicidad.banner.0.razon_social', 'Textiles Uno');

        // Al terminar los 7 días, vence sola.
        $this->travelTo(today()->addDays(7));
        $this->artisan('membresias:vencer')->assertSuccessful();
        $this->assertSame(ContratacionPublicidad::VENCIDO, $c->fresh()->estado);
        $this->getJson('/api/catalogo')->assertJsonCount(0, 'publicidad.banner');
    }

    public function test_cupo_lleno_busqueda_primero_destacado_por_categoria_y_cancelar(): void
    {
        $admin = $this->crearUsuario('administrador');
        $polos = Categoria::where('nombre', 'Polos')->value('id');
        [$f1, $u1] = $this->fabricante('Alfa');
        [$f2, $u2] = $this->fabricante('Zeta');
        [, , $pSinPublicidad] = $this->fabricante('Beta');

        // Destacado por categoría: 1 marca. La segunda no tiene cupo.
        $this->como($u1);
        $this->solicitarPublicidad('categoria')->assertUnprocessable()->assertJsonValidationErrors('categoria_id');
        $this->solicitarPublicidad('categoria', ['categoria_id' => $polos])->assertCreated();
        $this->como($admin);
        $this->postJson('/api/publicidad/'.ContratacionPublicidad::latest('id')->value('id').'/aprobar')->assertOk();
        $this->como($u2);
        $this->solicitarPublicidad('categoria', ['categoria_id' => $polos])->assertUnprocessable()->assertJsonValidationErrors('desde');

        // Primeros resultados de búsqueda para Zeta.
        $this->solicitarPublicidad('busqueda')->assertCreated();
        $this->como($admin);
        $this->postJson('/api/publicidad/'.ContratacionPublicidad::latest('id')->value('id').'/aprobar')->assertOk();

        $this->como($this->userComp);
        $r = $this->getJson('/api/catalogo?q=Polo')->assertOk();
        $this->assertSame(['Polo Zeta', true], [$r->json('productos.0.nombre'), $r->json('productos.0.publicidad')]);
        $this->assertFalse(collect($r->json('productos'))->firstWhere('id', $pSinPublicidad->id)['publicidad']);
        // Con otro orden, la búsqueda no cambia por la publicidad.
        $this->assertFalse(collect($this->getJson('/api/catalogo?q=Polo&orden=precio_asc')->json('productos'))->contains('publicidad', true));
        $this->getJson("/api/catalogo?categoria_id={$polos}")->assertJsonPath('publicidad.categoria.razon_social', 'Alfa');

        // El fabricante cancela una solicitud pendiente: el cobro queda anulado.
        $this->como($u1);
        $this->solicitarPublicidad('banner')->assertCreated();
        $c = ContratacionPublicidad::latest('id')->first();
        $this->como($u2);
        $this->postJson("/api/mi-publicidad/{$c->id}/cancelar")->assertForbidden();
        $this->get("/api/cobros/{$c->cobro_id}/comprobante")->assertForbidden();
        $this->como($u1);
        $this->postJson("/api/mi-publicidad/{$c->id}/cancelar")->assertOk();
        $this->assertSame([ContratacionPublicidad::CANCELADO, Cobro::ANULADO], [$c->fresh()->estado, $c->cobro->fresh()->estado]);
    }
}

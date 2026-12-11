<?php

namespace Tests\Feature;

use App\Models\AjusteFabricante;
use App\Models\AlmacenMovimiento;
use App\Models\Caso;
use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\PuntoControl;
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-3 Almacén: inspección con puntos de control (P-53), Kardex por variante y lote (P-54), ajustes y reversos (P-47). */
class AlmacenKardexTest extends TestCase
{
    private Orden $orden;

    private User $almacenero;

    private User $gerente;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $comp = Comprador::create(['razon_social' => 'Distribuidora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $fab->id]);
        $userComp = $this->crearUsuario('comprador', ['comprador_id' => $comp->id]);
        $prod = $fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
        Sanctum::actingAs($userComp, ['acceso']);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        Sanctum::actingAs($userFab, ['acceso']);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        Sanctum::actingAs($userComp, ['acceso']);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'A'])->assertOk();
        $this->orden = Orden::firstOrFail();
        // Dos variantes: 300 M y 300 L, despachada desde Gamarra.
        $this->orden->cotizacion->variantes()->delete();
        $this->orden->cotizacion->variantes()->createMany([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 300]]);
        $this->orden->update(['hito_actual' => 4]);
        $this->almacenero = $this->crearUsuario('almacen');
        $this->gerente = $this->crearUsuario('gerencia');
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    private function recibir(array $variantes, ?array $puntos = null): \Illuminate\Testing\TestResponse
    {
        $this->como($this->almacenero);

        return $this->postJson("/api/recepcion/{$this->orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 10, 'peso_kg' => 168,
            'ubicacion_id' => Ubicacion::where('codigo', 'B-01')->value('id'), 'variantes' => $variantes, 'puntos' => $puntos ?? $this->puntosConformes()]);
    }

    private function kardex(): array
    {
        return collect($this->getJson('/api/almacen')->assertOk()->json('kardex'))->keyBy('variante')->all();
    }

    public function test_recepcion_conforme_crea_lote_e_ingreso_por_variante(): void
    {
        $this->como($this->almacenero);
        $this->getJson('/api/recepcion')->assertOk()->assertJsonCount(4, 'puntos_control')->assertJsonPath('ordenes.0.variantes.1.talla', 'L');
        // Con dos variantes no basta el total.
        $this->postJson("/api/recepcion/{$this->orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 10, 'peso_kg' => 168, 'unidades' => 600,
            'ubicacion_id' => Ubicacion::where('codigo', 'B-01')->value('id'), 'puntos' => $this->puntosConformes()])
            ->assertStatus(422)->assertJsonPath('errors.unidades.0', 'Indica las unidades de cada variante (talla y color).');

        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 300]])
            ->assertCreated()->assertJsonPath('message', "Recepción de {$this->orden->codigo} registrada (lote LT-0001, Conforme).");

        $this->assertSame(5, $this->orden->fresh()->hito_actual);
        $this->getJson('/api/recepcion')->assertJsonPath('ordenes.0.inspeccion.estado', 'Conforme')->assertJsonPath('ordenes.0.inspeccion.diferencia', 0)
            ->assertJsonPath('ordenes.0.inspeccion.caso', null)->assertJsonPath('ordenes.0.recepcion.lote', 'LT-0001');
        $k = $this->kardex();
        $this->assertSame(300, $k['Azul · M']['saldo']);
        $this->assertSame('LT-0001', $k['Azul · L']['lote']);
        $this->assertNull($k['Azul · L']['valor'], 'Modalidad A: sin valorización (P-54).');
        $this->assertSame(0, Caso::count());
    }

    public function test_inspeccion_con_observaciones_propone_ajuste_y_abre_reclamo(): void
    {
        $etiquetas = PuntoControl::where('nombre', 'Etiquetas')->value('id');
        $conEtiquetas = fn (array $resultado) => array_map(fn ($p) => $p['punto_control_id'] === $etiquetas ? ['punto_control_id' => $etiquetas] + $resultado : $p,
            $this->puntosConformes());
        $sinNota = $conEtiquetas(['conforme' => false]);
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 290]], $sinNota)
            ->assertStatus(422)->assertJsonPath('errors.puntos.0', 'Describe qué no es conforme en «Etiquetas».');
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300]], array_slice($this->puntosConformes(), 1))
            ->assertStatus(422)->assertJsonPath('errors.puntos.0', 'Indica el resultado de «Costuras».');
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 301]])->assertStatus(422)->assertJsonPath('errors.unidades.0', 'De Azul · M se pidieron 300 u.');

        $puntos = $conEtiquetas(['conforme' => false, 'nota' => 'Sin etiqueta de composición']);
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 290]], $puntos)->assertCreated();

        $ajuste = AjusteFabricante::sole();
        $this->assertSame(AjusteFabricante::INSPECCION, $ajuste->origen);
        $this->assertSame(AjusteFabricante::SOLICITADO, $ajuste->estado);
        $this->assertEquals(-50.0, (float) $ajuste->monto, 'Faltan 10 u. a US$ 5 (P-53).');
        $caso = Caso::sole();
        $this->assertSame(['Reclamo', 'jcb'], [$caso->tipo, $caso->abierto_por]);
        $this->assertSame($caso->id, $ajuste->caso_id);
        $this->assertStringContainsString('llegaron 590 de 600 u. (faltan 10); Etiquetas no conforme: Sin etiqueta de composición', $caso->motivo);
        $this->getJson('/api/recepcion')->assertJsonPath('ordenes.0.recepcion.estado', 'Con observaciones')
            ->assertJsonPath('ordenes.0.inspeccion.diferencia', -10)->assertJsonPath('ordenes.0.inspeccion.no_conformes', ['Etiquetas'])
            ->assertJsonPath('ordenes.0.inspeccion.ajuste.monto', -50)->assertJsonPath('ordenes.0.inspeccion.caso.codigo', $caso->codigo);
        $this->assertSame(290, $this->kardex()['Azul · L']['saldo']);
    }

    public function test_ajuste_y_reverso_esperan_la_aprobacion_de_otra_persona(): void
    {
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 300]])->assertCreated();
        $base = ['orden_id' => $this->orden->id, 'color' => 'Azul', 'talla' => 'M'];

        $this->postJson('/api/almacen/ajustes', $base + ['cantidad' => -301, 'motivo' => 'Merma por humedad'])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'El ajuste deja el saldo de Azul · M por debajo de cero (saldo 300 u.).');
        $this->postJson('/api/almacen/ajustes', $base + ['cantidad' => 0, 'motivo' => 'Merma por humedad'])->assertStatus(422);
        $this->postJson('/api/almacen/ajustes', $base + ['cantidad' => -5, 'motivo' => 'Merma por humedad'])->assertCreated();
        $ajuste = AlmacenMovimiento::where('tipo', AlmacenMovimiento::AJUSTE)->sole();
        $this->assertSame(AlmacenMovimiento::POR_APROBAR, $ajuste->estado);
        $this->assertSame(300, $this->kardex()['Azul · M']['saldo'], 'Por aprobar no cuenta en el saldo.');
        $this->getJson('/api/almacen')->assertJsonPath('indicadores.por_aprobar', 1)->assertJsonPath('puede_aprobar', false);

        // Almacén tiene «Editar»: no aprueba.
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/aprobar")->assertForbidden();
        $this->como($this->gerente);
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/aprobar")->assertOk();
        $this->assertSame(295, $this->kardex()['Azul · M']['saldo']);
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/aprobar")->assertStatus(422)->assertJsonPath('errors.movimiento.0', 'Ya se decidió: está «Aplicado».');

        // Quien pide no aprueba, aunque tenga «Aprobar».
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/revertir", ['motivo' => 'El conteo estaba mal'])->assertCreated();
        $reverso = AlmacenMovimiento::where('tipo', AlmacenMovimiento::REVERSO)->sole();
        $this->postJson("/api/almacen/movimientos/{$reverso->id}/aprobar")->assertStatus(422)
            ->assertJsonPath('errors.movimiento.0', 'No puedes aprobar ni rechazar lo que tú pediste.');
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/revertir", ['motivo' => 'Otra vez'])->assertStatus(422)
            ->assertJsonPath('errors.motivo.0', "{$ajuste->codigo} ya tiene un reverso registrado o por aprobar.");
        $this->postJson("/api/almacen/movimientos/{$reverso->id}/revertir", ['motivo' => 'Revertir el reverso'])->assertStatus(422);

        $admin = $this->crearUsuario('administrador');
        $this->como($admin);
        $this->postJson("/api/almacen/movimientos/{$reverso->id}/rechazar", ['motivo' => 'Se confirmó la merma'])->assertOk();
        $this->assertSame(295, $this->kardex()['Azul · M']['saldo']);
        $this->postJson("/api/almacen/movimientos/{$ajuste->id}/revertir", ['motivo' => 'Recuento final'])->assertCreated();
        $otro = AlmacenMovimiento::where('tipo', AlmacenMovimiento::REVERSO)->latest('id')->first();
        $this->como($this->gerente);
        $this->postJson("/api/almacen/movimientos/{$otro->id}/aprobar")->assertOk();
        $fila = $this->kardex()['Azul · M'];
        $this->assertSame(300, $fila['saldo']);
        $this->assertSame($otro->codigo, collect($fila['movimientos'])->firstWhere('codigo', $ajuste->codigo)['revertido_por']);
    }

    public function test_salida_por_variante_y_valor_de_la_mercaderia_de_jcb(): void
    {
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 300]])->assertCreated();
        $this->orden->envio()->create(['bultos' => 10, 'peso_kg' => 168, 'estado' => 'Embalada']);
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['cantidad' => 100])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'Indica las unidades de cada variante (talla y color).');
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['lineas' => [['color' => 'Azul', 'talla' => 'M', 'cantidad' => 301]]])->assertStatus(422)
            ->assertJsonPath('errors.cantidad.0', 'La salida de Azul · M supera su saldo (300 u.).');
        $this->postJson("/api/almacen/{$this->orden->id}/salida", ['lineas' => [['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 100]]])
            ->assertCreated();
        $k = $this->kardex();
        $this->assertSame([0, 200], [$k['Azul · M']['saldo'], $k['Azul · L']['saldo']]);

        // P-54: valor solo para la mercadería de JCB (modalidad B con «Propiedad de JCB»).
        $this->orden->update(['modalidad' => 'B']);
        $this->orden->ordenCompraNacional()->create(['codigo' => 'ON-0001', 'monto' => 3000, 'emitida_at' => now(), 'propiedad_at' => now()]);
        $this->assertEquals(1000.0, $this->kardex()['Azul · L']['valor']);
        $this->getJson('/api/almacen')->assertJsonPath('indicadores.valor_jcb', 1000);
    }

    public function test_puntos_de_control_se_configuran(): void
    {
        $this->como($this->crearUsuario('administrador'));
        $this->postJson('/api/puntos-control', ['nombre' => 'Color', 'descripcion' => 'Tono igual a la muestra'])->assertCreated();
        $this->postJson('/api/puntos-control', ['nombre' => 'Color'])->assertStatus(422)->assertJsonPath('errors.nombre.0', 'Ya hay un punto de control con ese nombre.');
        $color = PuntoControl::where('nombre', 'Color')->value('id');
        $this->patchJson("/api/puntos-control/{$color}", ['mover' => 'arriba'])->assertOk();
        $this->assertSame(['Costuras', 'Tallas', 'Etiquetas', 'Color', 'Empaque'], $this->getJson('/api/puntos-control')->json('*.nombre'));
        foreach (PuntoControl::whereKeyNot($color)->pluck('id') as $id) {
            $this->patchJson("/api/puntos-control/{$id}", ['activo' => false])->assertOk();
        }
        $this->patchJson("/api/puntos-control/{$color}", ['activo' => false])->assertStatus(422)
            ->assertJsonPath('message', 'Debe quedar al menos un punto de control activo.');
        // La inspección pide solo los puntos activos.
        $this->recibir([['color' => 'Azul', 'talla' => 'M', 'cantidad' => 300], ['color' => 'Azul', 'talla' => 'L', 'cantidad' => 300]],
            [['punto_control_id' => $color, 'conforme' => true]])->assertCreated();

        $this->como($this->almacenero);
        $this->getJson('/api/puntos-control')->assertForbidden();
    }
}

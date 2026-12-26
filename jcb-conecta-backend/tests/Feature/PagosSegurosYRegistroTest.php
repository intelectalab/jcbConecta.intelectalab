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
use App\Models\TipoDocumento;
use App\Models\User;
use App\Notifications\AvisoCorreo;
use App\Notifications\EnlaceContrasena;
use App\Services\AccesoService;
use App\Services\AnticipoService;
use App\Services\FiltroContactoService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** E52 a E61 y D-31 a D-33: pagos seguros, documentos obligatorios, filtro del chat, avisos y enlace de primer acceso. */
class PagosSegurosYRegistroTest extends TestCase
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

    private function pago(float $monto, string $referencia, array $extra = []): TestResponse
    {
        $this->como($this->userComp);

        return $this->postJson('/api/anticipos', $extra + ['monto' => $monto, 'referencia' => $referencia, 'fecha_pago' => today()->toDateString(),
            'comprobante' => UploadedFile::fake()->image('voucher.jpg')]);
    }

    private function confirmado(float $monto, string $referencia = 'TR-1'): Anticipo
    {
        $a = Anticipo::findOrFail($this->pago($monto, $referencia)->assertCreated()->json('id'));
        $a->update(['estado' => Anticipo::CONFIRMADO]);

        return $a;
    }

    private function accion(Anticipo|int $a, string $accion, array $extra = []): TestResponse
    {
        return $this->postJson('/api/anticipos/'.(is_int($a) ? $a : $a->id).'/accion', ['accion' => $accion] + $extra);
    }

    private function vincular(float $monto): Anticipo
    {
        return app(AnticipoService::class)->ejecutar($this->confirmado($monto), 'vincular', $this->orden->id, $this->actuarComo('gerencia'));
    }

    private function solicitar(float $monto): TestResponse
    {
        $this->actuarComo('compras');

        return $this->postJson("/api/pagos-fabricante/{$this->orden->id}/solicitudes", ['monto' => $monto, 'concepto' => 'Adelanto al taller']);
    }

    public function test_e52_un_anticipo_no_habilita_dos_ordenes_ni_se_reembolsa_ya_vinculado(): void
    {
        $q2 = Cotizacion::first()->replicate()->fill(['codigo' => 'CT-DEMO-2']);
        $q2->save();
        $o2 = $this->orden->replicate()->fill(['codigo' => 'OC-DEMO-2', 'cotizacion_id' => $q2->id]);
        $o2->save();
        $a = $this->confirmado(1590);
        $gerente = $this->actuarComo('gerencia');
        // Tres personas abrieron el anticipo antes de que la primera terminara.
        [$x, $y, $z] = [Anticipo::find($a->id), Anticipo::find($a->id), Anticipo::find($a->id)];
        $servicio = app(AnticipoService::class);
        $servicio->ejecutar($x, 'vincular', $this->orden->id, $gerente);
        foreach ([fn () => $servicio->ejecutar($y, 'vincular', $o2->id, $gerente), fn () => $servicio->ejecutar($z, 'reembolsar', null, $gerente)] as $intento) {
            try {
                $intento();
                $this->fail('Se aceptó una segunda acción sobre el mismo anticipo.');
            } catch (ValidationException $e) {
                $this->assertSame('El anticipo está «Comprometido».', $e->errors()['accion'][0]);
            }
        }
        $this->assertSame([1, 0], [$this->orden->fresh()->hito_actual, $o2->fresh()->hito_actual]);
        $this->assertSame([Anticipo::COMPROMETIDO, $gerente->id], [$a->fresh()->estado, $a->fresh()->vinculado_por]);
    }

    public function test_e53_no_se_paga_al_fabricante_mas_de_lo_que_pago_el_comprador(): void
    {
        $this->vincular(1590);
        $this->aceptarTerminos($this->orden);
        $this->solicitar(1590.01)->assertStatus(422)
            ->assertJsonPath('errors.monto.0', 'Supera lo que el comprador ya pagó por esta orden: hoy puedes solicitar hasta US$ 1,590.00.');
        $this->solicitar(1590)->assertCreated();
        $this->getJson("/api/pagos-fabricante/{$this->orden->id}")->assertJsonPath('disponible', 0)->assertJsonPath('cobrado', 1590);

        // Al pagar se comprueba otra vez: el anticipo pudo cambiar después de aprobar la solicitud.
        $s = SolicitudPagoFabricante::firstOrFail();
        $this->actuarComo('finanzas');
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/aprobar")->assertOk();
        $this->orden->anticipo()->update(['estado' => Anticipo::REEMBOLSADO]);
        $this->postJson("/api/pagos-fabricante/solicitudes/{$s->id}/pago", ['fecha' => today()->toDateString(), 'referencia' => 'B-1'])->assertStatus(422)->assertJsonValidationErrors('solicitud');

        // Con el saldo pagado se puede pagar el resto.
        $this->orden->anticipo()->update(['estado' => Anticipo::COMPROMETIDO]);
        $this->orden->update(['hito_actual' => 4]);
        $this->postJson("/api/ordenes/{$this->orden->id}/saldo", ['referencia' => 'TR-2', 'monto' => 1590])->assertOk();
        $this->confirmarSaldo($this->orden);
        $this->solicitar(1410.01)->assertStatus(422)->assertJsonPath('errors.monto.0', 'Supera lo que queda por solicitar para esta orden (US$ 1,410.00).');
        $this->solicitar(1410)->assertCreated();
    }

    public function test_e54_pagar_exige_terminos_de_ambas_partes_y_orden_de_compra_nacional(): void
    {
        $this->vincular(1590);
        $this->solicitar(100)->assertStatus(422)->assertJsonPath('errors.monto.0', 'Se paga al fabricante cuando él y el comprador aceptaron los términos de la orden.');
        $this->getJson("/api/pagos-fabricante/{$this->orden->id}")->assertJsonPath('disponible', 0)
            ->assertJsonPath('motivo_no_pagable', 'Se paga al fabricante cuando él y el comprador aceptaron los términos de la orden.');
        $this->aceptarTerminos($this->orden);
        $this->orden->update(['modalidad' => 'B']);
        $this->solicitar(100)->assertStatus(422)->assertJsonPath('errors.monto.0', 'En modalidad B, emite primero la orden de compra nacional al fabricante.');
        $this->actuarComo('exportaciones');
        $this->postJson("/api/trading/{$this->orden->id}/emitir")->assertCreated();
        $this->solicitar(100)->assertCreated();
    }

    public function test_e55_el_saldo_descuenta_el_anticipo_real_y_se_registra_el_monto_recibido(): void
    {
        $this->vincular(2000); // total 3180; la condición pide 1590
        $this->orden->update(['hito_actual' => 4]);
        $this->assertSame(1180.0, $this->orden->fresh()->montoSaldo());
        $url = "/api/ordenes/{$this->orden->id}/saldo";
        $this->actuarComo('finanzas');
        $this->postJson($url, ['referencia' => 'TR-2'])->assertStatus(422)->assertJsonValidationErrors('monto');
        $this->postJson($url, ['referencia' => 'TR-2', 'monto' => 1179.99])->assertStatus(422)->assertJsonPath('errors.monto.0', 'El monto recibido no cubre el saldo de US$ 1,180.00.');
        $this->postJson($url, ['referencia' => 'tr 1', 'monto' => 1180])->assertStatus(422)->assertJsonValidationErrors('referencia');
        $this->postJson($url, ['referencia' => 'TR-2', 'monto' => 1200])->assertOk();
        $this->postJson($url, ['referencia' => 'TR-3', 'monto' => 1200])->assertStatus(422);
        $this->confirmarSaldo($this->orden);
        $o = $this->orden->fresh();
        $this->assertSame([1200.0, 3200.0, 0.0], [$o->montoSaldo(), $o->cobrado(), $o->pendienteComprador()]);
        $this->como($this->userComp);
        $this->getJson("/api/ordenes/{$o->id}")->assertJsonPath('pagos.pendiente', 0)->assertJsonPath('pagos.a_favor', 20);
    }

    public function test_e55_un_anticipo_que_cubre_todo_no_deja_saldo(): void
    {
        $this->vincular(3180);
        $this->orden->update(['hito_actual' => 4]);
        $this->assertSame(0.0, $this->orden->fresh()->montoSaldo());
        $this->actuarComo('finanzas');
        $this->getJson("/api/ordenes/{$this->orden->id}")->assertJsonPath('permisos.registrar_saldo', false)->assertJsonPath('pagos.filas.1.estado', 'Pagado');
        $this->postJson("/api/ordenes/{$this->orden->id}/saldo", ['referencia' => 'TR-9', 'monto' => 1])->assertStatus(422)
            ->assertJsonPath('errors.monto.0', 'La orden no tiene saldo pendiente: el anticipo cubrió el total.');
    }

    public function test_e56_comprobante_obligatorio_y_numero_de_operacion_unico(): void
    {
        $this->pago(10, 'A', ['comprobante' => null])->assertStatus(422)->assertJsonPath('errors.comprobante.0', 'Adjunta el comprobante del pago.');
        $id = $this->pago(10, 'Op. 123-45')->assertCreated()->json('id');
        $this->pago(20, 'OP 12345')->assertStatus(422)->assertJsonValidationErrors('referencia');
        $this->pago(20, '---')->assertStatus(422)->assertJsonValidationErrors('referencia');

        // «Pedir corrección» exige el motivo, avisa al comprador y libera el número.
        $this->actuarComo('finanzas');
        $this->accion($id, 'observar')->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->accion($id, 'observar', ['motivo' => 'El monto no coincide.'])->assertOk();
        $this->accion($id, 'verificar')->assertStatus(422);
        $this->pago(20, 'OP 12345')->assertCreated();
        $this->getJson('/api/anticipos')->assertJsonPath('anticipos.1.estado', 'Observado')->assertJsonPath('anticipos.1.motivo_observacion', 'El monto no coincide.');
        $this->assertTrue($this->userComp->notificaciones()->where('texto', 'like', '%El monto no coincide.%')->exists());
        $this->artisan('pagos:repetidos')->expectsOutput('No hay números de operación repetidos.')->assertSuccessful();
    }

    public function test_e56_finanzas_verifica_y_gerencia_confirma(): void
    {
        $esperado = ['finanzas' => [200, 403], 'compras' => [403, 403], 'gerencia' => [403, 422], 'administrador' => [200, 200]];
        foreach ($esperado as $rol => $codigos) {
            $id = $this->pago(10, "R-{$rol}")->json('id');
            $this->actuarComo($rol);
            $this->assertSame($codigos, [$this->accion($id, 'verificar')->status(), $this->accion($id, 'confirmar')->status()], $rol);
        }
        $this->assertDatabaseHas('bitacora', ['accion' => 'ADVANCE CONTROL · AN-0004 → Confirmado. Verificó y habilitó la misma persona']);

        // Gerencia confirma lo que verificó Finanzas, y cada uno ve solo sus acciones.
        $id = Anticipo::where('estado', Anticipo::EN_VERIFICACION)->value('id');
        $gerente = $this->actuarComo('gerencia');
        $fila = collect($this->getJson('/api/anticipos')->json('anticipos'))->firstWhere('id', $id);
        $this->assertSame(['confirmar', 'observar'], array_keys($fila['acciones']));
        $this->accion($id, 'confirmar')->assertOk();
        $this->assertSame($gerente->id, Anticipo::find($id)->confirmado_por);
        // Quien verificó no confirma, aunque después reciba el nivel «Aprobar».
        $id = $this->pago(10, 'R-X')->json('id');
        Anticipo::find($id)->update(['estado' => Anticipo::EN_VERIFICACION, 'verificado_por' => $gerente->id]);
        $this->como($gerente);
        $this->accion($id, 'confirmar')->assertForbidden()->assertJsonPath('message', 'Verificaste este pago: debe confirmarlo y vincularlo otra persona.');
    }

    public function test_e58_documentos_obligatorios_antes_de_aprobar_y_empresas_anteriores(): void
    {
        $nuevo = fn (array $d) => Comprador::create($d + ['pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'X',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::PENDIENTE, 'fecha_alta' => today()]);
        $c = $nuevo(['razon_social' => 'Nuevo', 'rif' => 'J-2']);
        // Se registró antes de que JCB pidiera la carta: no se le exige.
        $antiguo = $nuevo(['razon_social' => 'Antiguo', 'rif' => 'J-3']);
        TipoDocumento::where('clave', 'carta_comprador')->update(['created_at' => now()->subDay()]);
        TipoDocumento::where('clave', '!=', 'carta_comprador')->update(['created_at' => now()->subMonth()]);
        Comprador::whereKey($antiguo->id)->update(['created_at' => now()->subWeek()]);
        $this->assertCount(3, $c->fresh()->obligatoriosSinVerificar());
        $this->assertCount(2, $antiguo->fresh()->obligatoriosSinVerificar());
        $this->actuarComo();
        $this->patchJson("/api/compradores/{$c->id}/estado", ['accion' => 'aprobar'])->assertStatus(422)->assertJsonValidationErrors('accion');

        // «Reactivar» no sirve para saltarse la evaluación de un fabricante rechazado; sí para uno suspendido.
        $this->fab->update(['estado' => Fabricante::SUSPENDIDO]);
        $this->patchJson("/api/fabricantes/{$this->fab->id}/estado", ['accion' => 'reactivar'])->assertOk();
        $this->fab->update(['estado' => Fabricante::RECHAZADO]);
        $this->patchJson("/api/fabricantes/{$this->fab->id}/estado", ['accion' => 'reactivar'])->assertStatus(422);
    }

    public function test_e59_filtro_de_contacto_con_los_casos_entregados(): void
    {
        $filtro = app(FiltroContactoService::class);
        $casos = json_decode(file_get_contents(base_path('tests/Fixtures/casos-filtro.json')), true);
        $this->assertCount(26, $casos);
        foreach ($casos as $c) {
            $this->assertSame($c['retener'], $filtro->detectar($c['texto']) !== null, $c['texto']);
            $this->assertSame($c['publicado'] ?? $c['texto'], $filtro->ocultar($c['texto']));
        }
        foreach (['Compro una arroba de algodón', 'Tallas 28/30/32/34/36', 'Entrega del 15/01/2027 al 20/01/2027', 'Me gusta la tela.me la quedo', 'Unidades: 100, 200, 300, 400'] as $texto) {
            $this->assertNull($filtro->detectar($texto), $texto);
        }
    }

    public function test_e60_un_anticipo_aplicado_y_cerrado_sigue_contando_como_pagado(): void
    {
        $a = $this->vincular(1590);
        foreach ([Anticipo::APLICADO, Anticipo::CERRADO] as $estado) {
            $a->update(['estado' => $estado]);
            $this->assertSame(1590.0, $this->orden->fresh()->cobrado());
            $this->como($this->userComp);
            $this->getJson('/api/estado-cuenta')->assertJsonPath('indicadores.anticipos_confirmados', 1590)->assertJsonPath('indicadores.saldo_por_pagar', 1590);
        }
        // Devuelto por una cancelación: deja de contar aunque se cierre.
        $a->update(['monto_reembolsado' => 1590]);
        $this->assertSame(0.0, $this->orden->fresh()->cobrado());
    }

    public function test_e61_las_solicitudes_de_cotizacion_avisan_por_correo_y_abren_la_cotizacion(): void
    {
        Notification::assertSentTo($this->userFab, AvisoCorreo::class);
        $id = Cotizacion::value('id');
        $this->assertDatabaseHas('notificaciones', ['user_id' => $this->userFab->id, 'evento' => 'solicitud_cotizacion', 'enlace' => "/solicitudes?abrir={$id}"]);
        $this->assertDatabaseHas('plantillas_whatsapp', ['evento' => 'solicitud_cotizacion', 'activo' => false]);
    }

    public function test_d33_el_enlace_de_primer_acceso_dura_72_horas_y_el_de_recuperar_60_minutos(): void
    {
        $token = null;
        $usar = function () use (&$token) {
            return $this->postJson('/api/auth/restablecer', ['token' => $token, 'correo' => $this->userComp->email,
                'password' => 'Otra-Clave-9182', 'password_confirmation' => 'Otra-Clave-9182']);
        };
        $ultimo = function (string $tipo) use (&$token) {
            Notification::assertSentTo($this->userComp, EnlaceContrasena::class, function ($n) use (&$token, $tipo) {
                return $n->tipo === $tipo && ($token = $n->token);
            });
        };
        app(AccesoService::class)->enviarEnlaceCreacion($this->userComp);
        $ultimo(EnlaceContrasena::CREAR);
        $this->travel(71)->hours();
        $usar()->assertOk();
        $usar()->assertStatus(422);

        app(AccesoService::class)->enviarEnlaceCreacion($this->userComp);
        $ultimo(EnlaceContrasena::CREAR);
        $this->travel(73)->hours();
        $usar()->assertStatus(422);

        $this->postJson('/api/auth/recuperar', ['correo' => $this->userComp->email])->assertOk();
        $ultimo(EnlaceContrasena::RECUPERAR);
        $this->travel(61)->minutes();
        $usar()->assertStatus(422);
    }
}

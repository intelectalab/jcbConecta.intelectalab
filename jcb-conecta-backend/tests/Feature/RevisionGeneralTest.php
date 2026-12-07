<?php

namespace Tests\Feature;

use App\Models\Bitacora;
use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Cotizacion;
use App\Models\EmpresaDocumento;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Models\FabricanteEvaluacion;
use App\Models\Plan;
use App\Models\PrimerPaso;
use App\Models\Producto;
use App\Models\ProductoImagen;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Support\Descarga;
use App\Support\Formato;
use App\Support\Reglas;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Correcciones de la revisión general (E21 a E33). */
class RevisionGeneralTest extends TestCase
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
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    public function test_e21_las_evaluaciones_se_borran_y_restauran_con_el_fabricante(): void
    {
        $ev = FabricanteEvaluacion::create(['fabricante_id' => $this->fab->id, 'criterio_id' => EvaluacionCriterio::value('id'), 'puntaje' => 4]);
        $this->fab->delete();
        $this->assertSoftDeleted($ev);
        $this->fab->restore();
        $this->assertNotSoftDeleted($ev->fresh());
    }

    public function test_e22_umbrales_se_leen_de_configuracion(): void
    {
        $this->assertSame(72, Reglas::valor('incidencia_horas'));
        $this->assertSame('medio', Reglas::nivelCapacidad(70));

        $this->actuarComo();
        $this->putJson('/api/configuracion', ['valores' => ['incidencia_horas' => 48, 'capacidad_umbral_medio' => 75]])->assertOk();
        $this->assertSame(48, Reglas::valor('incidencia_horas'));
        $this->assertSame('normal', Reglas::nivelCapacidad(70));

        // El umbral medio debe quedar por debajo del alto (85).
        $this->putJson('/api/configuracion', ['valores' => ['capacidad_umbral_medio' => 90]])->assertStatus(422)
            ->assertJsonValidationErrors(['valores.capacidad_umbral_medio' => '«Uso de capacidad medio (%)» debe ser menor que «Uso de capacidad alto (%)».']);
        $this->putJson('/api/configuracion', ['valores' => ['capacidad_umbral_alto' => 70]])->assertStatus(422)->assertJsonValidationErrors('valores.capacidad_umbral_alto');

        $this->como($this->userComp);
        $faq = collect($this->getJson('/api/ayuda')->assertOk()->json('faq'))->pluck('respuesta')->implode(' ');
        $this->assertStringContainsString('48 horas', $faq);
    }

    public function test_e23_el_estado_de_la_empresa_habilita_o_bloquea_a_sus_usuarios(): void
    {
        $this->userFab->createToken('prueba', ['acceso']);
        $this->actuarComo();
        $this->patchJson("/api/fabricantes/{$this->fab->id}/estado", ['accion' => 'suspender'])->assertOk();
        $this->assertFalse($this->userFab->fresh()->activo);
        $this->assertSame(0, $this->userFab->tokens()->count());

        $this->patchJson("/api/fabricantes/{$this->fab->id}/estado", ['accion' => 'reactivar'])->assertOk();
        $this->assertTrue($this->userFab->fresh()->activo);

        // El evento también actúa fuera del servicio: cualquier cambio de estado recalcula el acceso.
        $this->comp->update(['estado' => Comprador::SUSPENDIDO]);
        $this->assertFalse($this->userComp->fresh()->activo);
    }

    public function test_e25_formato_unico_de_montos(): void
    {
        $this->assertSame('US$ 12,500.00', Formato::monto(12500));
        $this->assertSame('10,000', Formato::numero(10000));
    }

    public function test_e26_un_duplicado_en_la_base_responde_422_en_espanol(): void
    {
        Route::middleware('api')->get('/api/prueba-duplicado', fn () => throw new UniqueConstraintViolationException('mysql', 'insert', [], new \Exception('Duplicate entry')));
        $this->getJson('/api/prueba-duplicado')->assertStatus(422)
            ->assertJsonPath('message', 'Esta acción ya se registró. Actualiza la pantalla para ver el estado actual.');
    }

    public function test_e27_el_total_no_puede_superar_el_maximo(): void
    {
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 10000000])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 1000]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])
            ->assertStatus(422)->assertJsonValidationErrors('escalas');
    }

    public function test_e28_nombre_de_archivo_con_tildes(): void
    {
        $cabecera = Descarga::disposicion('Constancia de exportación ñ.pdf');
        $this->assertStringStartsWith('inline; filename="Constancia de exportacion n.pdf"', $cabecera);
        $this->assertStringContainsString("filename*=utf-8''Constancia%20de%20exportaci%C3%B3n%20%C3%B1.pdf", $cabecera);
    }

    public function test_e30_leer_una_conversacion_queda_en_la_bitacora(): void
    {
        $this->como($this->userComp);
        $hilo = $this->postJson('/api/chat/hilos', ['fabricante_id' => $this->fab->id])->assertOk()->json('id');
        $this->actuarComo();
        $this->getJson("/api/chat-revision/hilos/{$hilo}")->assertOk();
        $this->assertTrue(Bitacora::where('accion', 'like', 'Revisó la conversación Distribuidora · Textiles Uno%')->exists());
    }

    public function test_e31_la_recomendacion_no_revela_si_la_empresa_esta_registrada(): void
    {
        $this->como($this->userComp);
        $this->postJson('/api/recomienda', ['nombre' => 'Textiles Uno', 'tipo' => 'Fabricante'])->assertStatus(422)
            ->assertJsonPath('errors.nombre.0', 'No es posible registrar esta recomendación. Revisa el nombre o recomienda otra empresa.');
    }

    public function test_e33_papelera_de_fotos_y_documentos_y_primeros_pasos(): void
    {
        $foto = ProductoImagen::create(['producto_id' => $this->prod->id, 'ruta' => 'productos/x.jpg', 'mime' => 'image/jpeg', 'orden' => 1]);
        $foto->delete();
        $this->actuarComo();
        $this->getJson('/api/papelera/fotos_producto?texto=piqué')->assertOk()->assertJsonPath('data.0.titulo', 'Foto 1 de «Polo piqué»');
        $this->postJson("/api/papelera/fotos_producto/{$foto->id}/restaurar")->assertOk();
        $this->assertNotSoftDeleted($foto->fresh());

        // Si su posición ya la ocupa otra foto vigente, la restaurada pasa al final.
        $foto->delete();
        ProductoImagen::create(['producto_id' => $this->prod->id, 'ruta' => 'productos/y.jpg', 'mime' => 'image/jpeg', 'orden' => 1]);
        $this->postJson("/api/papelera/fotos_producto/{$foto->id}/restaurar")->assertOk();
        $this->assertSame(2, $foto->fresh()->orden);

        $tipo = TipoDocumento::where('aplica_a', 'fabricante')->firstOrFail();
        $datos = ['tipo_documento_id' => $tipo->id, 'ruta' => 'documentos/a.pdf', 'mime' => 'application/pdf', 'tamano' => 10];
        $viejo = $this->fab->documentos()->create($datos + ['nombre_original' => 'viejo.pdf']);
        $viejo->delete();
        $this->fab->documentos()->create($datos + ['nombre_original' => 'nuevo.pdf']);
        $this->getJson('/api/papelera/documentos_empresa')->assertOk()->assertJsonPath('data.0.detalle', 'Textiles Uno');
        $this->postJson("/api/papelera/documentos_empresa/{$viejo->id}/restaurar")->assertStatus(422)
            ->assertJsonPath('errors.id.0', 'La empresa ya tiene un documento vigente de este tipo.');
        $this->assertSoftDeleted(EmpresaDocumento::withTrashed()->find($viejo->id));

        // Primeros pasos: marcar y desmarcar no borra la fila.
        $this->como($this->userComp);
        $this->postJson('/api/ayuda/pasos/1')->assertOk();
        $this->postJson('/api/ayuda/pasos/1')->assertOk();
        $this->assertNull(PrimerPaso::where('user_id', $this->userComp->id)->where('paso', 1)->firstOrFail()->completado_at);
        $this->assertFalse($this->getJson('/api/ayuda')->json('primeros_pasos.0.completado'));
    }
}

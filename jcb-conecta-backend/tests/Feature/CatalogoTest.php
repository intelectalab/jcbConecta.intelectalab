<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\ProductoVista;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CatalogoTest extends TestCase
{
    private Fabricante $fab;

    private User $userFab;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Notification::fake();
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
    }

    /** Simula la lectura de duración en el servidor (Q2): usa el valor del nombre del archivo, p. ej. "v-90s.mp4". */
    private function fingirDuraciones(): void
    {
        $this->app->instance(\App\Services\DuracionVideoService::class, new class extends \App\Services\DuracionVideoService
        {
            public function segundos(UploadedFile $archivo): ?int
            {
                return preg_match('/(\d+)s\./', $archivo->getClientOriginalName(), $m) ? (int) $m[1] : null;
            }
        });
    }

    private function datosProducto(array $extra = []): array
    {
        return $extra + ['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'), 'precio_unitario' => '4.80',
            'precio_incluye_impuesto' => '0', 'pedido_minimo' => '120', 'tallas' => 'S–XXL'];
    }

    private function subir(array $extra = []): \Illuminate\Testing\TestResponse
    {
        Sanctum::actingAs($this->userFab, ['acceso']);

        return $this->post('/api/mis-productos', $this->datosProducto($extra), ['Accept' => 'application/json']);
    }

    private function publicado(array $extra = []): Producto
    {
        return $this->fab->productos()->create($this->datosProducto($extra) + ['estado' => Producto::PUBLICADO]);
    }

    private function comprador(): User
    {
        $c = Comprador::create(['razon_social' => 'Compradora', 'rif' => 'J-1', 'pais' => 'Venezuela', 'ciudad' => 'Caracas', 'contacto' => 'x',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);

        return $this->crearUsuario('comprador', ['comprador_id' => $c->id]);
    }

    public function test_subir_producto_queda_en_revision_con_fotos_variantes_y_aviso(): void
    {
        $admin = $this->crearUsuario();
        $this->subir([
            'imagenes' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.png')],
            'variantes' => [['color' => 'Negro', 'talla' => 'M', 'stock' => 100], ['color' => 'Blanco', 'talla' => 'M', 'stock' => 0]],
        ])->assertCreated();

        $p = Producto::firstOrFail();
        $this->assertSame(Producto::EN_REVISION, $p->estado);
        $this->assertSame(2, $p->imagenes()->count());
        $this->assertSame(2, $p->variantes()->count());
        Storage::disk('local')->assertExists($p->imagenes()->first()->ruta);
        $this->assertTrue($admin->notificaciones()->where('texto', 'like', '%Polo piqué%')->exists());
    }

    public function test_limites_del_plan_precio_y_video(): void
    {
        $this->fingirDuraciones(); // antes de la primera petición: el controlador se reutiliza entre peticiones

        $this->subir(['precio_unitario' => '0'])->assertStatus(422)->assertJsonValidationErrors('precio_unitario');

        // Plan Básico: video hasta 60 s. La duración la mide el servidor (Q2), aunque el navegador informe otra.
        $this->subir(['video' => UploadedFile::fake()->create('v-90s.mp4', 500, 'video/mp4'), 'video_duracion_segundos' => 30])
            ->assertStatus(422)->assertJsonPath('errors.video.0', 'Tu plan Básico permite videos de hasta 1:00 min. Tu video dura 1:30 min.');
        $this->subir(['video' => UploadedFile::fake()->create('sin-duracion.mp4', 500, 'video/mp4')])
            ->assertStatus(422)->assertJsonPath('errors.video.0', 'No se pudo leer la duración del video. Exporta el archivo como MP4 e inténtalo de nuevo.');
        $this->subir(['video' => UploadedFile::fake()->create('v-45s.mp4', 500, 'video/mp4')])->assertCreated();
        $this->assertSame(45, Producto::latest('id')->first()->video_duracion_segundos);

        // Límite de 10 productos del plan Básico.
        for ($i = 0; $i < 9; $i++) {
            $this->publicado(['nombre' => "P{$i}"]);
        }
        $this->subir()->assertStatus(422)->assertJsonPath('errors.nombre.0', 'Llegaste al límite de 10 productos del plan Básico.');
    }

    public function test_moderacion_publica_y_el_comprador_lo_ve(): void
    {
        $this->subir()->assertCreated();
        $p = Producto::firstOrFail();

        $comprador = $this->comprador();
        Sanctum::actingAs($comprador, ['acceso']);
        $this->getJson('/api/catalogo')->assertOk()->assertJsonCount(0, 'productos');
        $this->getJson("/api/catalogo/{$p->id}")->assertStatus(404);

        $this->actuarComo('comercial');
        $this->getJson('/api/catalogo-admin')->assertOk()->assertJsonCount(1, 'pendientes');
        $this->patchJson("/api/catalogo-admin/{$p->id}/moderar", ['decision' => 'publicar'])->assertOk();
        $this->patchJson("/api/catalogo-admin/{$p->id}/moderar", ['decision' => 'publicar'])->assertStatus(422);

        Sanctum::actingAs($comprador, ['acceso']);
        $this->getJson('/api/catalogo')->assertOk()->assertJsonCount(1, 'productos')->assertJsonPath('productos.0.nombre', 'Polo piqué');
        $this->getJson("/api/catalogo/{$p->id}")->assertOk()->assertJsonPath('escalas.0.desde', 120)->assertJsonPath('escalas.1.desde', 360);
        $this->assertSame(1, ProductoVista::count());
    }

    public function test_fabricante_suspendido_oculta_sus_productos(): void
    {
        $p = $this->publicado();
        Sanctum::actingAs($this->comprador(), ['acceso']);
        $this->getJson('/api/catalogo')->assertJsonCount(1, 'productos');
        $this->fab->update(['estado' => Fabricante::SUSPENDIDO]);
        $this->getJson('/api/catalogo')->assertJsonCount(0, 'productos');
        $this->getJson("/api/catalogo/{$p->id}")->assertStatus(404);
    }

    public function test_filtros_orden_y_favoritos(): void
    {
        $this->publicado(['nombre' => 'Barato', 'precio_unitario' => 3]);
        $caro = $this->publicado(['nombre' => 'Caro', 'precio_unitario' => 12]);
        Sanctum::actingAs($this->comprador(), ['acceso']);

        $this->getJson('/api/catalogo?orden=precio_desc')->assertJsonPath('productos.0.nombre', 'Caro');
        $this->getJson('/api/catalogo?precio_max=5')->assertJsonCount(1, 'productos')->assertJsonPath('productos.0.nombre', 'Barato');
        $this->getJson('/api/catalogo?q=car')->assertJsonCount(1, 'productos');

        $this->postJson("/api/favoritos/{$caro->id}")->assertOk()->assertJsonPath('favorito', true);
        $this->getJson('/api/catalogo?solo_favoritos=1')->assertJsonCount(1, 'productos');
        $this->getJson('/api/favoritos')->assertJsonCount(1);
        $this->postJson("/api/favoritos/{$caro->id}")->assertJsonPath('favorito', false);
    }

    public function test_pausar_reactivar_editar_y_eliminar(): void
    {
        $p = $this->publicado();
        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->patchJson("/api/mis-productos/{$p->id}/pausa")->assertOk()->assertJsonPath('estado', Producto::PAUSADO);
        $this->patchJson("/api/mis-productos/{$p->id}/pausa")->assertOk()->assertJsonPath('estado', Producto::EN_REVISION);

        // Editar un producto publicado sin cambiar fotos mantiene la publicación (P-30).
        $p->refresh()->update(['estado' => Producto::PUBLICADO]);
        $this->post("/api/mis-productos/{$p->id}", $this->datosProducto(['precio_unitario' => '5.10']), ['Accept' => 'application/json'])->assertOk();
        $this->assertSame(Producto::PUBLICADO, $p->fresh()->estado);
        // Con una foto nueva vuelve a revisión.
        $this->post("/api/mis-productos/{$p->id}", $this->datosProducto(['imagenes' => [UploadedFile::fake()->image('n.jpg')]]), ['Accept' => 'application/json'])->assertOk();
        $this->assertSame(Producto::EN_REVISION, $p->fresh()->estado);

        $this->deleteJson("/api/mis-productos/{$p->id}")->assertOk();
        $this->assertSoftDeleted($p);
        $this->assertSame(0, $p->imagenes()->count(), 'Las fotos se borran con el producto.');
    }

    public function test_un_fabricante_no_toca_productos_ajenos(): void
    {
        $otro = Fabricante::create(['razon_social' => 'Otro', 'rubro' => 'x', 'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $ajeno = $otro->productos()->create($this->datosProducto() + ['estado' => Producto::EN_REVISION]);
        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->getJson("/api/mis-productos/{$ajeno->id}")->assertStatus(404);
        $this->deleteJson("/api/mis-productos/{$ajeno->id}")->assertStatus(404);
        $this->getJson("/api/catalogo/{$ajeno->id}")->assertStatus(404);
    }

    public function test_media_solo_con_url_firmada(): void
    {
        $this->subir(['imagenes' => [UploadedFile::fake()->image('a.jpg')]])->assertCreated();
        $p = Producto::firstOrFail();
        $img = $p->imagenes()->first();

        $this->get("/api/media/imagenes/{$img->id}")->assertStatus(403);
        $this->get(app(\App\Services\MediaService::class)->urlImagen($img))->assertOk();
    }

    public function test_recomendaciones_usan_los_pesos_configurados(): void
    {
        $this->publicado();
        $pro = Fabricante::create(['razon_social' => 'Premium SAC', 'rubro' => 'x', 'plan_id' => Plan::deTipo('fabricante')->where('nombre', 'Premium')->value('id'),
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $pro->productos()->create($this->datosProducto(['nombre' => 'De premium']) + ['estado' => Producto::PUBLICADO]);
        $this->comprador();

        $this->actuarComo();
        $r = $this->getJson('/api/recomendaciones')->assertOk();
        // Premium (nivel 3/3) queda primero. Puntaje = 100 x (40x0,35 + 30x1 + 20x0 + 10x1) / 100 = 54.
        $r->assertJsonPath('vista_previa.0.nombre', 'De premium')->assertJsonPath('vista_previa.0.puntaje', 54);

        $this->putJson('/api/recomendaciones', ['valores' => ['peso_plan' => 0]])->assertOk();
        $this->getJson('/api/recomendaciones')->assertJsonPath('vista_previa.0.puntaje', 34);
    }

    public function test_busqueda_global_respeta_lo_que_cada_rol_puede_ver(): void
    {
        $this->fab->productos()->create($this->datosProducto(['nombre' => 'Polo oculto']) + ['estado' => Producto::EN_REVISION]);
        $this->publicado(['nombre' => 'Polo visible']);

        Sanctum::actingAs($this->comprador(), ['acceso']);
        $r = $this->getJson('/api/buscar?q=Polo')->assertOk();
        $this->assertSame(['Polo visible'], collect($r->json('productos'))->pluck('titulo')->all());
        $this->assertArrayNotHasKey('compradores', $r->json());

        $this->actuarComo();
        $this->assertCount(2, $this->getJson('/api/buscar?q=Polo')->json('productos'));
    }

    // ---- Correcciones E3 y E4 ----

    public function test_e3_registro_ofrece_los_documentos_del_fabricante(): void
    {
        $r = $this->getJson('/api/registro/opciones')->assertOk();
        $this->assertCount(11, $r->json('fabricante.documentos'));
        $this->assertSame(4, collect($r->json('fabricante.documentos'))->where('obligatorio', true)->count());
    }

    public function test_e3_fabricante_en_revision_solo_accede_a_verificacion_y_cuenta(): void
    {
        $this->fab->update(['estado' => Fabricante::EN_REVISION]);
        Sanctum::actingAs($this->userFab, ['acceso']);
        $claves = collect($this->getJson('/api/menu')->json('secciones'))->flatMap(fn ($s) => collect($s['items'])->pluck('clave'))->sort()->values()->all();
        $this->assertSame(['cuenta', 'verificacion'], $claves);
        $this->getJson('/api/mis-productos')->assertStatus(403);
        $this->getJson('/api/mi-empresa/verificacion')->assertOk();
    }

    public function test_e3_pedir_informacion_habilita_el_ingreso_y_avisa(): void
    {
        $this->fab->update(['estado' => Fabricante::EN_REVISION]);
        $this->userFab->update(['activo' => false]);
        $this->actuarComo();
        $this->postJson("/api/evaluacion/{$this->fab->id}/decision", ['decision' => 'pedir_informacion'])->assertOk();
        $this->assertTrue($this->userFab->fresh()->activo);
        $this->assertTrue($this->userFab->notificaciones()->where('enlace', '/mi-verificacion')->exists());
    }

    public function test_e4_punto_de_produccion_en_registro_y_mi_cuenta(): void
    {
        $this->post('/api/registro', ['tipo' => 'fabricante', 'razon_social' => 'Nuevo', 'identificador' => '20999999999', 'telefono' => '+51 987654321', 'rubro' => 'Jeans',
            'ciudad' => 'Lima', 'contacto' => 'Ana', 'correo' => 'ana@n.test', 'acepta' => '1',
            'documentos' => ['ficha_ruc' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'), 'documento_representante' => UploadedFile::fake()->create('b.pdf', 10, 'application/pdf')]],
            ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('punto_produccion');

        Sanctum::actingAs($this->userFab, ['acceso']);
        $this->putJson('/api/mi-empresa', ['contacto' => 'Ana', 'ciudad' => 'Lima', 'punto_produccion' => 'Jr. Gamarra 100'])->assertOk();
        $this->assertSame('Jr. Gamarra 100', $this->fab->fresh()->punto_produccion);
    }
}

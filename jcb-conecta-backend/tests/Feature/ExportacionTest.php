<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Comprador;
use App\Models\Consolidado;
use App\Models\Cotizacion;
use App\Models\Fabricante;
use App\Models\Notificacion;
use App\Models\Orden;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\TramoExportacion;
use App\Models\Ubicacion;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** F2-4 Exportación: consolidados (P-55), documentos y tramos por vía (P-56), seguimiento del comprador. */
class ExportacionTest extends TestCase
{
    private Fabricante $fab;

    private User $userFab;

    private Producto $prod;

    private User $exportador;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Storage::fake('local');
        $this->fab = Fabricante::create(['razon_social' => 'Textiles Uno', 'ruc' => '20111', 'rubro' => 'Polos', 'plan_id' => Plan::inicial('fabricante')->id,
            'estado' => Fabricante::APROBADO, 'fecha_alta' => today()]);
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id]);
        $this->prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
        $this->exportador = $this->crearUsuario('exportaciones');
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    /** Comprador con una orden aceptada; si $recibir, la orden queda recibida en JCB con su ingreso al almacén. */
    private function compradorConOrden(string $nombre, string $ciudad, bool $recibir = true): array
    {
        $comp = Comprador::create(['razon_social' => $nombre, 'rif' => 'J-'.random_int(1, 99999), 'pais' => 'Venezuela', 'ciudad' => $ciudad, 'contacto' => 'Luis',
            'plan_id' => Plan::inicial('comprador')->id, 'estado' => Comprador::ACTIVO, 'fecha_alta' => today()]);
        $user = $this->crearUsuario('comprador', ['comprador_id' => $comp->id]);
        $this->como($user);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($user);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'A'])->assertOk();
        $orden = Orden::where('comprador_id', $comp->id)->firstOrFail();
        $orden->update(['hito_actual' => 4]);
        if ($recibir) {
            $this->como($this->crearUsuario('almacen'));
            $this->postJson("/api/recepcion/{$orden->id}", ['fecha' => today()->toDateString(), 'bultos' => 10, 'peso_kg' => 168, 'unidades' => 600,
                'ubicacion_id' => Ubicacion::where('codigo', 'A-01')->value('id'), 'puntos' => $this->puntosConformes()])->assertCreated();
        }

        return [$orden->fresh(), $user];
    }

    public function test_crea_un_consolidado_con_ordenes_del_mismo_destino(): void
    {
        [$o1] = $this->compradorConOrden('Distribuidora Uno', 'Caracas');
        [$o2] = $this->compradorConOrden('Moda Dos', ' caracas ');
        [$o3] = $this->compradorConOrden('Tienda Tres', 'Maracaibo');
        [$o4] = $this->compradorConOrden('Sin Recibir', 'Caracas', false);

        $this->como($this->exportador);
        $this->getJson('/api/exportacion')->assertOk()->assertJsonCount(3, 'disponibles')->assertJsonPath('tramos.Terrestre.4', 'Entregado al comprador');
        $base = ['via' => 'Terrestre', 'destino' => 'Caracas'];
        $this->postJson('/api/exportacion', $base + ['ordenes' => [$o1->id, $o3->id]])->assertStatus(422)
            ->assertJsonPath('errors.ordenes.0', "{$o3->codigo} va a Maracaibo, no a Caracas: un consolidado lleva un solo destino.");
        $this->postJson('/api/exportacion', $base + ['ordenes' => [$o4->id]])->assertStatus(422)
            ->assertJsonPath('errors.ordenes.0', 'Una de las órdenes ya no está disponible: debe estar recibida en JCB y sin otro consolidado ni envío propio.');
        $this->postJson('/api/exportacion', $base + ['ordenes' => [$o1->id, $o2->id]])->assertCreated()
            ->assertJsonPath('message', 'Consolidado C-0001 creado con 2 orden(es).');

        $c = Consolidado::sole();
        $this->assertSame(TramoExportacion::deVia('Terrestre'), $c->tramos);
        $this->assertSame(Consolidado::EN_PREPARACION, $c->estado);
        $this->getJson('/api/exportacion')->assertJsonCount(1, 'disponibles')->assertJsonPath('consolidados.0.historial.0.nombre', 'Preparación en Lima')
            ->assertJsonPath('consolidados.0.documentos.1.cargado', true);
        // Una orden no viaja en dos consolidados.
        $this->postJson('/api/exportacion', $base + ['ordenes' => [$o1->id]])->assertStatus(422);
        // Mientras se prepara, las órdenes cambian y el consolidado se puede eliminar.
        $this->patchJson("/api/exportacion/{$c->id}", ['ordenes' => [$o1->id]])->assertOk();
        $this->assertSame([$o1->id], $c->ordenes()->pluck('ordenes.id')->all());
        $this->deleteJson("/api/exportacion/{$c->id}")->assertOk();
        $this->getJson('/api/exportacion')->assertJsonCount(3, 'disponibles');
    }

    public function test_salida_y_entrega_con_el_consolidado(): void
    {
        [$o1, $comp1] = $this->compradorConOrden('Distribuidora Uno', 'Caracas');
        [$o2] = $this->compradorConOrden('Moda Dos', 'Caracas');
        $this->como($this->exportador);
        $id = $this->postJson('/api/exportacion', ['via' => 'Aérea', 'destino' => 'Caracas', 'ordenes' => [$o1->id, $o2->id]])->assertCreated()->json('id');

        $hoy = today()->toDateString();
        $this->cobrar($o1);
        $this->cobrar($o2, 1590);
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => $hoy])->assertStatus(422)
            ->assertJsonPath('errors.tramo.0', 'Para la salida completa en el consolidado: bultos, peso, transportista, guía.');
        $this->patchJson("/api/exportacion/{$id}", ['bultos' => 20, 'peso_kg' => 336, 'volumen_m3' => 2.4, 'transportista' => 'Copa Cargo', 'guia' => '230-1234'])->assertOk();
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => today()->addDay()->toDateString()])->assertStatus(422);
        // E57: una orden con saldo pendiente detiene la salida de todo el consolidado.
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => $hoy])->assertStatus(422)
            ->assertJsonPath('errors.tramo.0', "La orden {$o2->codigo} tiene un saldo pendiente de US$ 1,590.00. Registra su pago antes de continuar.");
        $this->assertSame(600, $o1->fresh()->saldoAlmacen(), 'No sale ninguna orden si una falla.');
        $o2->update(['saldo_pagado_at' => now(), 'saldo_monto' => 1590]);
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => $hoy, 'nota' => 'Vuelo CM-201'])->assertOk()
            ->assertJsonPath('message', 'Tracking de C-0001 actualizado: Salida del aeropuerto de Lima.');

        $c = Consolidado::find($id);
        $this->assertSame(Consolidado::EN_TRANSITO, $c->estado);
        foreach ([$o1, $o2] as $o) {
            $o->refresh();
            $this->assertSame(0, $o->saldoAlmacen(), 'La salida despacha todo el saldo del almacén.');
            $this->assertSame(['Aérea', 'Copa Cargo', '230-1234', $hoy], [$o->envio->via, $o->envio->transportista, $o->envio->guia, $o->envio->fecha_salida->toDateString()]);
        }
        $this->assertTrue(Notificacion::where('user_id', $comp1->id)->where('texto', "{$o1->codigo} · exportación: Salida del aeropuerto de Lima")->exists());
        // Las órdenes ya no se cambian, el tracking no retrocede y la ficha de envío no registra la entrega por su cuenta.
        $this->patchJson("/api/exportacion/{$id}", ['ordenes' => [$o1->id]])->assertStatus(422);
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => $hoy])->assertStatus(422)
            ->assertJsonPath('errors.tramo.0', 'Elige un tramo posterior al actual: el tracking solo avanza.');
        $this->deleteJson("/api/exportacion/{$id}")->assertStatus(422);
        $this->postJson("/api/envios/{$o1->id}", ['fecha_salida' => $hoy, 'fecha_entrega' => $hoy, 'consignatario' => 'X', 'destino' => 'Caracas', 'via' => 'Aérea',
            'transportista' => 'X', 'guia' => 'X', 'bultos' => 1, 'peso_kg' => 1])->assertStatus(422)
            ->assertJsonPath('errors.fecha_salida.0', 'La orden viaja en el consolidado C-0001: su salida y su entrega se registran en «Consolidación y exportación».');

        // Saltar al final registra los tramos intermedios y la entrega de cada orden (hito 6).
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 4, 'fecha' => $hoy])->assertOk();
        $this->assertSame(Consolidado::ENTREGADO, $c->fresh()->estado);
        $this->assertSame(5, $c->historial()->count());
        $this->assertSame([6, 6], [$o1->fresh()->hito_actual, $o2->fresh()->hito_actual]);
        $this->assertSame($hoy, $o1->fresh()->envio->fecha_entrega->toDateString());
    }

    public function test_el_comprador_sigue_solo_sus_ordenes(): void
    {
        [$o1, $comp1] = $this->compradorConOrden('Distribuidora Uno', 'Caracas');
        [$o2] = $this->compradorConOrden('Moda Dos', 'Caracas');
        [$o3] = $this->compradorConOrden('Distribuidora Uno bis', 'Caracas', false);
        $o3->update(['comprador_id' => $o1->comprador_id]);
        $this->como($this->exportador);
        $this->postJson('/api/exportacion', ['via' => 'Terrestre', 'destino' => 'Caracas', 'ordenes' => [$o1->id, $o2->id]])->assertCreated();

        $this->como($comp1);
        $r = $this->getJson('/api/seguimiento-exportacion')->assertOk();
        $this->assertEqualsCanonicalizing([$o1->codigo, $o3->codigo], collect($r->json('ordenes'))->pluck('codigo')->all());
        $this->assertStringNotContainsString($o2->codigo, $r->getContent());
        $this->assertStringNotContainsString('Moda Dos', $r->getContent());
        $fila = collect($r->json('ordenes'))->firstWhere('codigo', $o1->codigo);
        $this->assertSame(['C-0001', 0, 'Preparación en Lima'], [$fila['consolidado']['codigo'], $fila['consolidado']['tramo_actual'], $fila['consolidado']['tramos'][0]['nombre']]);
        $this->assertNull(collect($r->json('ordenes'))->firstWhere('codigo', $o3->codigo)['consolidado']);
        $this->assertSame('Por consolidar', collect($r->json('ordenes'))->firstWhere('codigo', $o3->codigo)['estado']);
        // Una orden que viajó con su propio envío no aparece como «por consolidar».
        $o3->update(['hito_actual' => 5]);
        $o3->envio()->create(['consignatario' => 'X', 'destino' => 'Caracas', 'via' => 'Terrestre', 'transportista' => 'Andes', 'guia' => 'T-1', 'fecha_salida' => today()]);
        $fila3 = collect($this->getJson('/api/seguimiento-exportacion')->json('ordenes'))->firstWhere('codigo', $o3->codigo);
        $this->assertSame(['En tránsito', 'Terrestre'], [$fila3['estado'], $fila3['envio_propio']['via']]);
        $this->getJson('/api/exportacion')->assertForbidden();
    }

    public function test_documentos_y_packing_list(): void
    {
        [$o1] = $this->compradorConOrden('Distribuidora Uno', 'Caracas');
        $this->como($this->exportador);
        $id = $this->postJson('/api/exportacion', ['via' => 'Marítima', 'destino' => 'Caracas', 'ordenes' => [$o1->id]])->assertCreated()->json('id');
        $this->get("/api/exportacion/{$id}/documentos/packing_list")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->get("/api/exportacion/{$id}/documentos/certificado_origen")->assertNotFound();
        $this->post("/api/exportacion/{$id}/documentos/certificado_origen", ['archivo' => UploadedFile::fake()->create('cert.pdf', 100, 'application/pdf'),
            'numero' => 'CO-77', 'fecha' => today()->toDateString()], ['Accept' => 'application/json'])->assertOk();
        $this->post("/api/exportacion/{$id}/documentos/certificado_origen", ['archivo' => UploadedFile::fake()->create('cert.exe', 10)], ['Accept' => 'application/json'])
            ->assertStatus(422);
        $this->get("/api/exportacion/{$id}/documentos/certificado_origen")->assertOk();
        $this->getJson('/api/exportacion')->assertJsonPath('consolidados.0.documentos.4.numero', 'CO-77');

        // Almacén tiene «Ver»: consulta, pero no crea ni sube.
        $this->como($this->crearUsuario('almacen'));
        $this->getJson('/api/exportacion')->assertOk();
        $this->postJson("/api/exportacion/{$id}/tramo", ['tramo' => 1, 'fecha' => today()->toDateString()])->assertForbidden();
    }

    public function test_tramos_por_via_se_configuran(): void
    {
        $this->como($this->crearUsuario('administrador'));
        $this->getJson('/api/tramos-exportacion')->assertOk()->assertJsonPath('final', 'Entregado al comprador')->assertJsonCount(4, 'vias.1.tramos');
        $this->postJson('/api/tramos-exportacion', ['via' => 'Aérea', 'nombre' => 'Aduana en Maiquetía'])->assertCreated();
        $this->postJson('/api/tramos-exportacion', ['via' => 'Aérea', 'nombre' => 'Entregado al comprador'])->assertStatus(422);
        $this->postJson('/api/tramos-exportacion', ['via' => 'Aérea', 'nombre' => 'Aduana en Maiquetía'])->assertStatus(422);
        $aduana = TramoExportacion::where('nombre', 'Aduana en Maiquetía')->value('id');
        $this->patchJson("/api/tramos-exportacion/{$aduana}", ['mover' => 'arriba'])->assertOk();
        $this->assertSame(['Preparación en Lima', 'Salida del aeropuerto de Lima', 'Tránsito por tercer país (Panamá)', 'Aduana en Maiquetía', 'Llegada a Venezuela',
            'Entregado al comprador'], TramoExportacion::deVia('Aérea'));
        foreach (TramoExportacion::where('via', 'Terrestre')->get() as $i => $t) {
            $this->patchJson("/api/tramos-exportacion/{$t->id}", ['activo' => false])->assertStatus($i < 3 ? 200 : 422);
        }
    }
}

<?php

namespace Tests\Feature;

use App\Models\Comprador;
use App\Models\EmpresaDocumento;
use App\Models\EvaluacionCriterio;
use App\Models\Fabricante;
use App\Models\Invitacion;
use App\Models\Notificacion;
use App\Models\Plan;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Notifications\EnlaceContrasena;
use App\Notifications\InvitacionFabricante;
use App\Services\DocumentoService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EmpresasTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Notification::fake();
    }

    private function pdf(string $nombre = 'doc.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($nombre, 200, 'application/pdf');
    }

    private function registrarFabricante(array $extra = []): TestResponse
    {
        return $this->post('/api/registro', $this->datosRegistro('fabricante', $extra + ['invitacion' => $this->invitacion($extra['razon_social'] ?? 'Textiles Prueba SAC'),
            'documentos' => ['ficha_ruc' => $this->pdf(), 'documento_representante' => $this->pdf(), 'fotos_taller' => $this->pdf(), 'carta_responsabilidad' => $this->pdf()],
        ]), ['Accept' => 'application/json']);
    }

    /** Un fabricante solo se registra con la invitación de JCB (D-32). Devuelve la clave del enlace. */
    private function invitacion(string $nombre): string
    {
        $f = Fabricante::where('estado', Fabricante::INVITADO)->first() ?? Fabricante::create(['razon_social' => $nombre, 'rubro' => 'Por definir',
            'plan_id' => Plan::inicial('fabricante')->id, 'estado' => Fabricante::INVITADO, 'fecha_alta' => today()]);
        $clave = Str::random(40);
        Invitacion::create(['fabricante_id' => $f->id, 'correo' => 'invitado@prueba.test', 'token_hash' => hash('sha256', $clave), 'vence_at' => now()->addDay()]);

        return $clave;
    }

    private function registrarComprador(array $extra = []): TestResponse
    {
        return $this->post('/api/registro', $this->datosRegistro('comprador', $extra + [
            'documentos' => ['registro_mercantil' => $this->pdf(), 'cedula_representante' => $this->pdf(), 'carta_comprador' => $this->pdf()],
        ]), ['Accept' => 'application/json']);
    }

    public function test_registro_de_fabricante_crea_empresa_usuario_inactivo_documentos_y_aviso(): void
    {
        $admin = $this->crearUsuario();
        $this->registrarFabricante()->assertCreated();

        $f = Fabricante::where('ruc', '20999999991')->firstOrFail();
        $this->assertSame(Fabricante::EN_REVISION, $f->estado);
        $this->assertSame('Básico', $f->plan->nombre);
        $user = User::where('email', 'rosa@textiles.test')->firstOrFail();
        $this->assertFalse($user->activo);
        $this->assertSame($f->id, $user->fabricante_id);
        $this->assertSame(4, $f->documentos()->count());
        Storage::disk('local')->assertExists($f->documentos()->first()->ruta);
        $this->assertSame(3, $user->consentimientos()->count());
        $this->assertTrue(Notificacion::where('user_id', $admin->id)->where('texto', 'like', '%Textiles Prueba SAC%')->exists());

        // Mientras está en evaluación no puede ingresar, y el mensaje lo explica.
        $user->update(['password' => 'Clave-Prueba-123']);
        $this->postJson('/api/auth/login', ['correo' => 'rosa@textiles.test', 'password' => 'Clave-Prueba-123'])
            ->assertStatus(403)->assertJsonPath('message', 'Tu solicitud está en evaluación por JCB. Te avisaremos por correo cuando tu cuenta esté activa.');
    }

    public function test_registro_exige_documentos_obligatorios_terminos_e_identificador_unico(): void
    {
        $this->registrarComprador(['acepta_terminos' => '', 'acepta_veracidad' => ''])
            ->assertStatus(422)->assertJsonValidationErrors(['acepta_terminos', 'acepta_veracidad']);
        $this->registrarComprador(['documentos' => ['registro_mercantil' => $this->pdf()]])->assertStatus(422)->assertJsonValidationErrors(['documentos']);

        $this->registrarFabricante()->assertCreated();
        $this->registrarFabricante(['correo' => 'otro@textiles.test'])->assertStatus(422)->assertJsonValidationErrors(['identificador']);
    }

    public function test_d32_registro_pide_los_datos_personales_y_de_la_empresa_que_indico_jcb(): void
    {
        // Persona y empresa: solo el rubro es opcional.
        $vacios = array_fill_keys(['contacto_documento', 'contacto_nombres', 'contacto_apellidos', 'contacto_cargo', 'telefono', 'razon_social', 'direccion', 'banco', 'cuenta_numero', 'cuenta_detracciones'], '');
        $this->registrarFabricante($vacios)->assertStatus(422)->assertJsonValidationErrors(array_keys($vacios));
        $this->registrarFabricante(['identificador' => '123', 'telefono' => 'llámame', 'contacto_documento' => '123', 'cuenta_cci' => '12'])->assertStatus(422)
            ->assertJsonValidationErrors(['identificador', 'telefono', 'contacto_documento', 'cuenta_cci'])->assertJsonPath('errors.contacto_documento.0', 'El DNI tiene 8 dígitos.');
        // Un documento de otro país no se acepta.
        $this->registrarFabricante(['contacto_tipo_documento' => 'Cédula'])->assertStatus(422)->assertJsonValidationErrors('contacto_tipo_documento');
        $this->registrarFabricante(['documentos' => ['ficha_ruc' => $this->pdf(), 'documento_representante' => $this->pdf()]])
            ->assertStatus(422)->assertJsonFragment(['message' => 'Adjunta los documentos obligatorios: Foto del local o fábrica, Carta de responsabilidad de servicios.']);

        $this->registrarFabricante(['rubro' => '', 'cuenta_detracciones' => '', 'sin_detracciones' => '1', 'cuenta_cci' => '00219100000000000001'])->assertCreated();
        $f = Fabricante::firstOrFail();
        $this->assertSame(['Rosa Pérez Quispe', '45678912', 'Jr. Gamarra 1', 'Por definir', null], [$f->contacto, $f->contacto_documento, $f->punto_produccion, $f->rubro, $f->cuenta_detracciones]);
        $this->assertSame(['Gerente', '+51 987 654 321', '191-0000000-0-00', 'Textiles Prueba SAC'], [$f->contacto_cargo, $f->telefono, $f->cuenta_numero, $f->cuenta_titular]);
        // La cuenta y el documento de identidad no salen al serializar el modelo (lo reciben compradores en otras pantallas).
        $this->assertArrayNotHasKey('cuenta_numero', $f->toArray());
        $this->assertArrayNotHasKey('contacto_documento', $f->toArray());

        // El comprador no da cuenta bancaria.
        $this->registrarComprador(['rubro' => 'Ropa urbana'])->assertCreated();
        $c = Comprador::firstOrFail();
        $this->assertSame(['Luis Rojas Díaz', 'V-12345678', 'Av. Bolívar 20', 'Ropa urbana'], [$c->contacto, $c->contacto_documento, $c->direccion, $c->rubro]);

        $r = $this->get('/api/registro/carta-responsabilidad')->assertOk();
        $this->assertStringStartsWith('%PDF', $r->getContent());

        $this->actuarComo();
        $this->getJson("/api/evaluacion/{$f->id}")->assertOk()->assertJsonPath('fabricante.cuenta.banco', 'BCP')->assertJsonPath('fabricante.telefono', '+51 987 654 321')
            ->assertJsonPath('fabricante.persona.contacto_documento', '45678912');
        $this->getJson("/api/compradores/{$c->id}/documentos")->assertOk()->assertJsonPath('persona.contacto_documento', 'V-12345678')->assertJsonPath('direccion', 'Av. Bolívar 20');
    }

    public function test_d32_carta_con_los_datos_escritos_y_terminos_en_pdf(): void
    {
        foreach (['fabricante', 'comprador'] as $tipo) {
            $pdf = $this->postJson('/api/registro/carta', $this->datosRegistro($tipo))->assertOk();
            $this->assertStringStartsWith('%PDF', $pdf->getContent());
        }
        $this->postJson('/api/registro/carta', $this->datosRegistro('comprador', ['contacto_nombres' => '']))->assertStatus(422)->assertJsonValidationErrors('contacto_nombres');
        $this->assertSame(0, User::count() + Comprador::count() + Fabricante::count(), 'Descargar la carta no guarda nada.');
        $this->assertStringStartsWith('%PDF', $this->get('/api/registro/terminos')->assertOk()->getContent());
        $html = view('pdf.carta_responsabilidad', ['titulo' => 'Carta', 'subtitulo' => '', 'jcb' => config('jcb.empresa'), 'd' => $this->datosRegistro('fabricante')])->render();
        foreach (['Rosa Pérez Quispe', 'DNI n.º 45678912', 'RUC n.º 20999999991', 'Jr. Gamarra 1, Lima'] as $dato) {
            $this->assertStringContainsString($dato, preg_replace('/\s+/', ' ', $html));
        }
    }

    public function test_d30_cada_documento_dice_que_debe_tener_y_los_que_redacta_la_empresa_tienen_formato(): void
    {
        $docs = collect(['fabricante', 'comprador'])->flatMap(fn ($t) => app(DocumentoService::class)->tipos($t)->map(
            fn ($x) => ['clave' => $x->clave, ...app(DocumentoService::class)->guia($x->clave)]));
        $this->assertCount(16, $docs);
        $docs->each(fn ($d) => $this->assertNotEmpty($d['indicaciones'], $d['clave']));
        $conFormato = $docs->whereNotNull('modelo');
        $this->assertEqualsCanonicalizing(['carta_responsabilidad', 'carta_comprador', 'registro_marca', 'muestras_producto', 'referencias_fabricante', 'declaracion_cumplimiento', 'referencias_comprador'],
            $conFormato->pluck('clave')->all());
        foreach ($conFormato as $d) {
            $pdf = $this->get('/api'.$d['modelo'])->assertOk();
            $this->assertStringStartsWith('%PDF', $pdf->getContent());
            $this->assertStringContainsString('.pdf', $pdf->headers->get('content-disposition'));
        }
        // Los que emite otra entidad no tienen formato.
        $this->getJson('/api/registro/plantillas/ficha_ruc')->assertNotFound();
        $this->getJson('/api/registro/plantillas/no_existe')->assertNotFound();

        // Descargar muchos formatos no gasta el límite del registro.
        foreach (range(1, 10) as $i) {
            $this->getJson('/api/registro/plantillas/no_existe')->assertNotFound();
        }

        // La empresa y JCB ven lo mismo en el expediente.
        $this->registrarFabricante()->assertCreated();
        $this->actuarComo();
        $this->getJson('/api/evaluacion/'.Fabricante::firstOrFail()->id)->assertOk()
            ->assertJsonPath('documentos.3.modelo', '/registro/plantillas/carta_responsabilidad')->assertJsonCount(3, 'documentos.0.indicaciones');
    }

    public function test_v1_cambiar_la_cuenta_avisa_a_quien_paga(): void
    {
        $finanzas = $this->crearUsuario('finanzas');
        $this->registrarFabricante()->assertCreated();
        $u = User::where('email', 'rosa@textiles.test')->firstOrFail();
        $u->update(['activo' => true]);
        Sanctum::actingAs($u, ['acceso']);
        $base = ['contacto' => 'Rosa Pérez', 'ciudad' => 'Lima', 'punto_produccion' => 'Jr. Gamarra 1', 'telefono' => '+51 987 654 321'];
        $this->putJson('/api/mi-empresa', $base)->assertOk();
        $this->assertDatabaseMissing('notificaciones', ['user_id' => $finanzas->id, 'enlace' => '/pagos-fabricante']);
        $this->putJson('/api/mi-empresa', $base + ['banco' => 'BBVA', 'cuenta_titular' => 'Textiles', 'cuenta_numero' => '0011-0000', 'cuenta_moneda' => 'USD'])->assertOk();
        $this->assertDatabaseHas('notificaciones', ['user_id' => $finanzas->id, 'enlace' => '/pagos-fabricante']);
        $this->getJson('/api/mi-empresa')->assertJsonPath('cuenta.banco', 'BBVA');
    }

    public function test_archivo_con_tipo_no_permitido_se_rechaza(): void
    {
        $this->registrarFabricante(['documentos' => [
            'ficha_ruc' => UploadedFile::fake()->create('virus.exe', 10, 'application/octet-stream'),
            'documento_representante' => $this->pdf(),
        ]])->assertStatus(422)->assertJsonValidationErrors(['documentos.ficha_ruc']);
    }

    public function test_aprobar_exige_cuatro_documentos_y_puntaje_y_luego_envia_acceso(): void
    {
        $this->registrarFabricante()->assertCreated();
        $f = Fabricante::firstOrFail();
        $this->actuarComo();

        $this->postJson("/api/evaluacion/{$f->id}/decision", ['decision' => 'aprobar'])->assertStatus(422)
            ->assertJsonPath('errors.accion.0', 'Falta verificar: Ficha RUC vigente (SUNAT), Documento del representante, Foto del local o fábrica, Carta de responsabilidad de servicios.');

        // Se agregan y verifican 4 documentos.
        foreach (['fotos_taller', 'muestras_producto'] as $tipo) {
            app(DocumentoService::class)->guardar($f, TipoDocumento::where('clave', $tipo)->first(), $this->pdf());
        }
        foreach ($f->documentos()->get() as $d) {
            $this->patchJson("/api/evaluacion/{$f->id}/documentos/{$d->id}", ['verificado' => true])->assertOk();
        }
        $this->postJson("/api/evaluacion/{$f->id}/decision", ['decision' => 'aprobar'])->assertStatus(422)
            ->assertJsonPath('errors.accion.0', 'Evalúa los 4 criterios antes de aprobar.');

        $bajos = EvaluacionCriterio::pluck('id')->mapWithKeys(fn ($id) => [$id => 2])->all();
        $this->putJson("/api/evaluacion/{$f->id}/puntajes", ['puntajes' => $bajos])->assertOk()->assertJsonPath('puntaje', 2);
        $this->postJson("/api/evaluacion/{$f->id}/decision", ['decision' => 'aprobar'])->assertStatus(422)
            ->assertJsonPath('errors.accion.0', 'El puntaje promedio debe ser de al menos 3.0.');

        $buenos = EvaluacionCriterio::pluck('id')->mapWithKeys(fn ($id) => [$id => 4])->all();
        $this->putJson("/api/evaluacion/{$f->id}/puntajes", ['puntajes' => $buenos])->assertOk();
        $this->postJson("/api/evaluacion/{$f->id}/decision", ['decision' => 'aprobar'])->assertOk();

        $this->assertSame(Fabricante::APROBADO, $f->fresh()->estado);
        $user = User::where('fabricante_id', $f->id)->first();
        $this->assertTrue($user->activo);
        Notification::assertSentTo($user, EnlaceContrasena::class, fn ($n) => $n->tipo === EnlaceContrasena::CREAR);
    }

    public function test_rechazar_y_suspender_bloquean_el_acceso(): void
    {
        $this->registrarFabricante()->assertCreated();
        $f = Fabricante::firstOrFail();
        $this->actuarComo();
        $this->postJson("/api/evaluacion/{$f->id}/decision", ['decision' => 'rechazar'])->assertOk();
        $this->assertSame(Fabricante::RECHAZADO, $f->fresh()->estado);
        // Un rechazado no puede suspenderse.
        $this->patchJson("/api/fabricantes/{$f->id}/estado", ['accion' => 'suspender'])->assertStatus(422);
        // E65: el rubro es opcional. E64: un texto en el plan se rechaza, no da error del servidor.
        $id = $this->postJson('/api/fabricantes/invitar', ['nombre' => 'Sin Rubro', 'correo' => 'sin@prueba.test'])->assertCreated()->json('id');
        $this->assertSame('Por definir', Fabricante::find($id)->rubro);
        $this->patchJson("/api/fabricantes/{$id}/plan", ['plan_id' => 'abc'])->assertStatus(422)->assertJsonValidationErrors('plan_id');
    }

    public function test_invitacion_crea_fabricante_invitado_y_el_registro_la_usa(): void
    {
        $this->actuarComo();
        $this->postJson('/api/fabricantes/invitar', ['nombre' => 'Uniformes Prueba', 'rubro' => 'Uniformes', 'correo' => 'uni@prueba.test'])->assertCreated();
        $f = Fabricante::where('razon_social', 'Uniformes Prueba')->firstOrFail();
        $this->assertSame(Fabricante::INVITADO, $f->estado);

        $token = null;
        Notification::assertSentOnDemand(InvitacionFabricante::class, function ($n) use (&$token) {
            $token = $n->token;

            return true;
        });
        $this->getJson("/api/registro/invitacion/{$token}")->assertOk()->assertJsonPath('rubro', 'Uniformes');

        $this->postJson('/api/registro', $this->datosRegistro('fabricante'))->assertStatus(422)
            ->assertJsonPath('errors.invitacion.0', 'Para registrarte como fabricante necesitas la invitación de JCB. Ábrela desde el enlace de tu correo.');
        $this->registrarFabricante(['invitacion' => 'inventada'])->assertStatus(422)->assertJsonValidationErrors('invitacion');
        $this->registrarFabricante(['invitacion' => $token, 'razon_social' => 'Uniformes Prueba SAC'])->assertCreated();
        $this->assertSame(1, Fabricante::count(), 'El registro completa al fabricante invitado; no crea otro.');
        $this->assertSame(Fabricante::EN_REVISION, $f->fresh()->estado);
        $this->getJson("/api/registro/invitacion/{$token}")->assertStatus(404);
    }

    public function test_comprador_aprobado_activo_suspendido(): void
    {
        $this->registrarComprador()->assertCreated();
        $c = Comprador::firstOrFail();
        $this->assertSame(Comprador::PENDIENTE, $c->estado);
        $this->assertSame('Venezuela', $c->pais);

        $this->actuarComo();
        $this->patchJson("/api/compradores/{$c->id}/estado", ['accion' => 'suspender'])->assertStatus(422);
        // E58: sin los documentos verificados no se aprueba.
        $docs = $c->documentos()->get();
        $this->patchJson("/api/compradores/{$c->id}/documentos/{$docs[0]->id}", ['verificado' => true])->assertOk();
        $this->patchJson("/api/compradores/{$c->id}/estado", ['accion' => 'aprobar'])->assertStatus(422)
            ->assertJsonPath('errors.accion.0', 'Falta verificar: '.$docs->slice(1)->map(fn ($d) => $d->tipo->nombre)->implode(', ').'.');
        // JCB reemplaza un documento que el comprador envió mal: vuelve a quedar por verificar.
        $this->post("/api/compradores/{$c->id}/documentos", ['tipo' => 'registro_mercantil', 'archivo' => $this->pdf()], ['Accept' => 'application/json'])->assertOk();
        $this->assertSame(0, $c->documentos()->where('estado', EmpresaDocumento::VERIFICADO)->count());
        foreach ($c->documentos()->get() as $d) {
            $this->patchJson("/api/compradores/{$c->id}/documentos/{$d->id}", ['verificado' => true])->assertOk();
        }
        $this->patchJson("/api/compradores/{$c->id}/estado", ['accion' => 'aprobar'])->assertOk();
        $this->assertTrue(User::where('comprador_id', $c->id)->first()->activo);
        $this->patchJson("/api/compradores/{$c->id}/estado", ['accion' => 'suspender'])->assertOk();
        $this->assertFalse(User::where('comprador_id', $c->id)->first()->activo);
    }

    public function test_documentos_solo_los_ve_la_empresa_duena_o_jcb(): void
    {
        $this->registrarFabricante()->assertCreated();
        $doc = EmpresaDocumento::firstOrFail();
        $duena = User::where('email', 'rosa@textiles.test')->first();
        $duena->update(['activo' => true]);

        Sanctum::actingAs($duena, ['acceso']);
        $this->get("/api/archivos/documentos/{$doc->id}")->assertOk();

        $otro = $this->crearUsuario('comprador');
        Sanctum::actingAs($otro, ['acceso']);
        $this->getJson("/api/archivos/documentos/{$doc->id}")->assertStatus(403);

        Sanctum::actingAs($this->crearUsuario('almacen'), ['acceso']);
        $this->getJson("/api/archivos/documentos/{$doc->id}")->assertStatus(403);

        Sanctum::actingAs($this->crearUsuario('comercial'), ['acceso']);
        $this->get("/api/archivos/documentos/{$doc->id}")->assertOk();
    }

    public function test_portal_usa_la_empresa_del_usuario_y_no_ids_externos(): void
    {
        $plan = Plan::inicial('comprador');
        $a = Comprador::create(['razon_social' => 'A', 'rif' => 'J-A', 'pais' => 'Venezuela', 'ciudad' => 'X', 'contacto' => 'a', 'plan_id' => $plan->id, 'estado' => 'Activo', 'fecha_alta' => today()]);
        $b = Comprador::create(['razon_social' => 'B', 'rif' => 'J-B', 'pais' => 'Venezuela', 'ciudad' => 'X', 'contacto' => 'b', 'plan_id' => $plan->id, 'estado' => 'Activo', 'fecha_alta' => today()]);
        $dirB = $b->direcciones()->create(['nombre' => 'Almacén B', 'principal' => true]);

        $userA = $this->crearUsuario('comprador', ['comprador_id' => $a->id]);
        Sanctum::actingAs($userA, ['acceso']);
        $this->getJson('/api/mi-empresa')->assertOk()->assertJsonPath('razon_social', 'A');
        $this->postJson('/api/mi-empresa/direcciones', ['nombre' => 'Almacén principal'])->assertCreated();
        $this->getJson('/api/mi-empresa/direcciones')->assertOk()->assertJsonCount(1)->assertJsonPath('0.principal', true);
        $this->patchJson("/api/mi-empresa/direcciones/{$dirB->id}/principal")->assertStatus(404);
        // E66: marcar la que ya era principal no la deja sin marca.
        $this->patchJson('/api/mi-empresa/direcciones/'.$a->direcciones()->value('id').'/principal')->assertOk();
        $this->getJson('/api/mi-empresa/direcciones')->assertJsonPath('0.principal', true);

        // Un fabricante no tiene direcciones de entrega.
        $fab = Fabricante::create(['razon_social' => 'F', 'rubro' => 'x', 'plan_id' => Plan::inicial('fabricante')->id, 'estado' => 'Aprobado', 'fecha_alta' => today()]);
        Sanctum::actingAs($this->crearUsuario('fabricante', ['fabricante_id' => $fab->id]), ['acceso']);
        $this->getJson('/api/mi-empresa/direcciones')->assertStatus(403);
    }

    /** F2-5 reemplazó la solicitud de la Fase 1 por el pago con voucher: el plan cambia cuando JCB aprueba el cobro. */
    public function test_pago_de_plan_y_aprobacion_por_jcb(): void
    {
        $plan = Plan::inicial('comprador');
        $business = Plan::deTipo('comprador')->where('nombre', 'Business')->first();
        $c = Comprador::create(['razon_social' => 'C', 'rif' => 'J-C', 'pais' => 'Venezuela', 'ciudad' => 'X', 'contacto' => 'c', 'plan_id' => $plan->id, 'estado' => 'Activo', 'fecha_alta' => today()]);
        Sanctum::actingAs($this->crearUsuario('comprador', ['comprador_id' => $c->id]), ['acceso']);
        $pagar = fn (int $planId) => $this->post('/api/mi-membresia/pagos', ['plan_id' => $planId, 'meses' => 1, 'moneda' => 'USD', 'referencia' => 'Transf. 123',
            'comprobante' => UploadedFile::fake()->create('voucher.pdf', 50, 'application/pdf')], ['Accept' => 'application/json']);

        $pagar(Plan::inicial('fabricante')->id)->assertStatus(422);
        $pagar($business->id)->assertCreated();
        $pagar($business->id)->assertStatus(422);
        $this->assertSame('Starter', $c->fresh()->plan->nombre, 'El plan no cambia hasta que JCB apruebe el pago.');

        $this->actuarComo('finanzas');
        $id = collect($this->getJson('/api/membresias/cobros')->assertOk()->json('cobros'))->firstWhere('empresa', 'C')['id'];
        $this->postJson("/api/membresias/cobros/{$id}/rechazar", [])->assertStatus(422);
        $this->postJson("/api/membresias/cobros/{$id}/aprobar")->assertOk();
        $this->assertSame('Business', $c->fresh()->plan->nombre);
    }

    public function test_actualizar_plan_valida_campos_por_tipo(): void
    {
        $this->actuarComo();
        $pro = Plan::deTipo('fabricante')->where('nombre', 'Pro')->first();
        $this->putJson("/api/membresias/planes/{$pro->id}", ['precio_mensual' => 45, 'precio_incluye_impuesto' => false,
            'video_max_segundos' => 240, 'nivel_recomendacion' => 2, 'limite_productos' => 60, 'capacidad_mensual' => 5000])->assertOk();
        $this->assertSame(240, $pro->fresh()->video_max_segundos);
        $this->putJson("/api/membresias/planes/{$pro->id}", ['precio_mensual' => 45, 'precio_incluye_impuesto' => false,
            'video_max_segundos' => 240, 'nivel_recomendacion' => 2, 'limite_cotizaciones_mes' => 5])->assertStatus(422);
    }
}

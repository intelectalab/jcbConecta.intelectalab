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
use App\Models\User;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** APP-6 (P-79 a P-81): eliminar la cuenta y política de privacidad pública. */
class EliminarCuentaTest extends TestCase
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
        $this->userFab = $this->crearUsuario('fabricante', ['fabricante_id' => $this->fab->id, 'password' => 'Clave-Segura-1']);
        $this->userComp = $this->crearUsuario('comprador', ['comprador_id' => $this->comp->id, 'password' => 'Clave-Segura-1']);
        $this->prod = $this->fab->productos()->create(['nombre' => 'Polo piqué', 'categoria_id' => Categoria::where('nombre', 'Polos')->value('id'),
            'precio_unitario' => 5, 'pedido_minimo' => 100, 'estado' => Producto::PUBLICADO]);
    }

    private function como(User $u): void
    {
        Sanctum::actingAs($u, ['acceso']);
    }

    private function crearOrden(): Orden
    {
        $this->como($this->userComp);
        $id = $this->postJson('/api/cotizaciones', ['producto_id' => $this->prod->id, 'cantidad' => 600])->assertCreated()->json('id');
        $this->como($this->userFab);
        $this->postJson("/api/cotizaciones/{$id}/responder", ['escalas' => [['desde' => 100, 'precio' => 5]], 'plazo_dias' => 24,
            'validez_dias' => 15, 'condicion_pago' => Cotizacion::CONDICIONES_PAGO[0], 'precio_incluye_impuesto' => false])->assertOk();
        $this->como($this->userComp);
        $this->postJson("/api/cotizaciones/{$id}/aceptar", ['modalidad' => 'A'])->assertOk();

        return Orden::latest('id')->firstOrFail();
    }

    public function test_politica_de_privacidad_publica(): void
    {
        $this->getJson('/api/publico/privacidad')->assertOk()
            ->assertJsonPath('borrador', true)
            ->assertJsonStructure(['titulo', 'actualizada', 'responsable', 'secciones' => [['titulo', 'parrafos']]]);
    }

    public function test_pide_contrasena_y_la_palabra_eliminar(): void
    {
        $this->como($this->userComp);
        $this->deleteJson('/api/cuenta', ['password' => 'otra', 'confirmacion' => 'ELIMINAR'])->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'La contraseña no es correcta.');
        $this->deleteJson('/api/cuenta', ['password' => 'Clave-Segura-1', 'confirmacion' => 'eliminar'])->assertUnprocessable()
            ->assertJsonPath('errors.confirmacion.0', 'Escribe ELIMINAR para confirmar.');
        $this->assertNotSoftDeleted($this->comp);
    }

    public function test_con_orden_en_curso_no_se_elimina_y_dice_que_falta(): void
    {
        $orden = $this->crearOrden();
        Anticipo::create(['codigo' => 'ANT-T1', 'comprador_id' => $this->comp->id, 'monto' => 100, 'referencia' => 'OP-1', 'fecha_pago' => today(), 'estado' => Anticipo::EN_VERIFICACION]);

        $this->como($this->userComp);
        $this->getJson('/api/cuenta/eliminar')->assertOk()->assertJsonPath('puede', false)
            ->assertJsonFragment(['clave' => 'ordenes', 'cantidad' => 1])
            ->assertJsonFragment(['clave' => 'anticipos', 'cantidad' => 1]);
        $this->deleteJson('/api/cuenta', ['password' => 'Clave-Segura-1', 'confirmacion' => 'ELIMINAR'])->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'No puedes eliminar tu cuenta todavía. Primero cierra: 1 orden en curso, 1 anticipo sin aplicar ni devolver.');

        $this->como($this->userFab);
        $this->getJson('/api/cuenta/eliminar')->assertOk()->assertJsonPath('puede', false)->assertJsonFragment(['clave' => 'ordenes', 'cantidad' => 1]);

        // Cancelada, deja de contar.
        $orden->update(['cancelada_at' => now()]);
        $this->getJson('/api/cuenta/eliminar')->assertOk()->assertJsonPath('puede', true)->assertJsonPath('pendientes', []);
    }

    public function test_elimina_con_borrado_logico_y_conserva_los_trabajos(): void
    {
        $orden = $this->crearOrden();
        $orden->update(['cancelada_at' => now()]);
        $this->userFab->createToken('app', ['acceso']);

        $this->como($this->userFab);
        $this->getJson('/api/cuenta/eliminar')->assertOk()->assertJsonPath('puede', true);
        $this->deleteJson('/api/cuenta', ['password' => 'Clave-Segura-1', 'confirmacion' => 'ELIMINAR'])->assertOk()
            ->assertJsonPath('message', 'Tu cuenta fue eliminada. Se cerraron todas tus sesiones.');

        $this->assertSoftDeleted($this->fab);
        $this->assertSoftDeleted($this->userFab);
        $this->assertSame(0, $this->userFab->tokens()->count());
        $this->assertDatabaseHas('ordenes', ['id' => $orden->id, 'fabricante_id' => $this->fab->id]);
        $this->assertDatabaseHas('bitacora', ['accion' => 'Eliminó su cuenta (Fabricante Textiles Uno)']);

        // Ya no puede ingresar y sus productos no se ven en el catálogo.
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['email' => $this->userFab->email, 'password' => 'Clave-Segura-1'])->assertUnprocessable();
        $this->como($this->userComp);
        $this->getJson('/api/catalogo')->assertOk()->assertJsonMissing(['nombre' => 'Polo piqué']);
    }

    public function test_el_personal_de_jcb_no_se_elimina_desde_aqui(): void
    {
        $admin = $this->crearUsuario(\App\Models\Rol::ADMINISTRADOR, ['password' => 'Clave-Segura-1']);
        $this->como($admin);
        $this->deleteJson('/api/cuenta', ['password' => 'Clave-Segura-1', 'confirmacion' => 'ELIMINAR'])->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'La cuenta del personal de JCB la da de baja el administrador.');
        $this->assertNotSoftDeleted($admin);
    }

    public function test_la_cuenta_eliminada_se_restaura_desde_la_papelera(): void
    {
        $this->como($this->userFab);
        $this->deleteJson('/api/cuenta', ['password' => 'Clave-Segura-1', 'confirmacion' => 'ELIMINAR'])->assertOk();

        $this->actuarComo(\App\Models\Rol::ADMINISTRADOR);
        // El usuario solo no vuelve: primero la empresa.
        $this->postJson("/api/papelera/usuarios/{$this->userFab->id}/restaurar")->assertStatus(422)
            ->assertJsonPath('errors.id.0', 'Su empresa está eliminada: restaura el fabricante en «Fabricantes» y vuelve con sus usuarios.');
        $this->getJson('/api/papelera/fabricantes')->assertOk()->assertJsonPath('data.0.titulo', 'Textiles Uno');
        $this->postJson("/api/papelera/fabricantes/{$this->fab->id}/restaurar")->assertOk();

        $this->assertNotSoftDeleted($this->fab);
        $this->assertNotSoftDeleted($this->userFab);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['correo' => $this->userFab->email, 'password' => 'Clave-Segura-1'])->assertOk();
    }
}

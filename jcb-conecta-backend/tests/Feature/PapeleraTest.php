<?php

namespace Tests\Feature;

use App\Exceptions\RegistroNoBorrableException;
use App\Models\Concerns\BorradoLogicoEnCascada;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class PruebaPadre extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'prueba_padres';
    protected $guarded = [];
    protected array $relacionesEnCascada = ['hijos'];

    public function hijos()
    {
        return $this->hasMany(PruebaHijo::class, 'padre_id');
    }
}

class PruebaHijo extends Model
{
    use BorradoLogicoEnCascada;

    protected $table = 'prueba_hijos';
    protected $guarded = [];

    public function motivoNoBorrable(): ?string
    {
        return $this->cerrado ? 'El registro está en un documento cerrado.' : null;
    }
}

class PapeleraTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Schema::create('prueba_padres', function (Blueprint $t) {
            $t->id(); $t->string('nombre'); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('prueba_hijos', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('padre_id'); $t->boolean('cerrado')->default(false); $t->timestamps(); $t->softDeletes();
        });
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('prueba_hijos');
        Schema::dropIfExists('prueba_padres');
        parent::tearDown();
    }

    public function test_borrar_padre_borra_hijos_con_la_misma_fecha_y_restaurar_los_devuelve(): void
    {
        $padre = PruebaPadre::create(['nombre' => 'P']);
        $h1 = $padre->hijos()->create();
        $h2 = $padre->hijos()->create();
        $previo = $padre->hijos()->create();
        $this->travel(-1)->days();
        $previo->delete(); // borrado antes, por separado
        $this->travelBack();

        $padre->delete();
        $fecha = $padre->fresh() ?? PruebaPadre::withTrashed()->find($padre->id);
        $this->assertEquals($fecha->deleted_at, PruebaHijo::withTrashed()->find($h1->id)->deleted_at);
        $this->assertEquals($fecha->deleted_at, PruebaHijo::withTrashed()->find($h2->id)->deleted_at);

        PruebaPadre::withTrashed()->find($padre->id)->restore();
        $this->assertNull(PruebaHijo::find($h1->id)?->deleted_at);
        $this->assertNotNull(PruebaHijo::find($h2->id));
        $this->assertNull(PruebaHijo::find($previo->id), 'El hijo borrado por separado no debe volver.');
    }

    public function test_no_se_borra_si_un_hijo_esta_en_documento_cerrado(): void
    {
        $padre = PruebaPadre::create(['nombre' => 'P']);
        $padre->hijos()->create(['cerrado' => true]);
        $this->expectException(RegistroNoBorrableException::class);
        $padre->delete();
    }

    public function test_api_lista_y_restaura_usuarios(): void
    {
        $this->actuarComo();
        $borrado = $this->crearUsuario('compras', ['name' => 'Usuario borrado']);
        $borrado->delete();

        $this->getJson('/api/papelera')->assertOk()->assertJsonFragment(['clave' => 'usuarios']);
        $this->getJson('/api/papelera/usuarios')->assertOk()->assertJsonPath('data.0.titulo', 'Usuario borrado');
        $this->postJson("/api/papelera/usuarios/{$borrado->id}/restaurar")->assertOk();
        $this->assertNotNull(\App\Models\User::find($borrado->id));
    }
}

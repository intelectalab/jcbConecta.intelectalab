<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\EmpresaDocumento;
use App\Models\Fabricante;
use App\Models\TipoDocumento;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Documentos de verificación de empresas (regla 8): se validan tipo y tamaño,
 * se guardan en el disco privado y solo se entregan a quien tiene permiso.
 */
class DocumentoService
{
    /** Tipos permitidos y tamaño máximo en KB (aprobado: PDF hasta 10 MB, imágenes hasta 5 MB). */
    public const MIMES = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];
    public const MAX_KB_PDF = 10240;
    public const MAX_KB_IMAGEN = MediaService::MAX_KB_IMAGEN; // un solo límite para imágenes (E34)

    /** Módulos internos que pueden ver documentos de empresas. */
    public const MODULOS_LECTURA = ['evaluacion', 'fabricantes', 'compradores'];

    public function __construct(private readonly BitacoraService $bitacora) {}

    /** Reglas de validación de un archivo de documento. */
    public static function reglasArchivo(): array
    {
        return ['file', 'mimes:'.implode(',', self::MIMES), 'max:'.self::MAX_KB_PDF, function ($atributo, $archivo, $fallar) {
            if ($archivo instanceof UploadedFile && str_starts_with((string) $archivo->getMimeType(), 'image/')
                && $archivo->getSize() > self::MAX_KB_IMAGEN * 1024) {
                $fallar('Las imágenes no deben pesar más de '.(self::MAX_KB_IMAGEN / 1024).' MB.');
            }
        }];
    }

    public function tipos(string $aplicaA): Collection
    {
        return TipoDocumento::where('aplica_a', $aplicaA)->orderBy('orden')->get();
    }

    /** D-30: qué debe tener el documento y el formato para llenarlo, si lo redacta la empresa. */
    public static function guia(string $clave): array
    {
        $p = config("documentos_empresa.$clave", []);
        $formato = $p['formato'] ?? null;

        return ['indicaciones' => $p['indicaciones'] ?? [], 'modelo' => $formato ? "/registro/plantillas/$clave" : null, 'modelo_nombre' => $formato];
    }

    /** Guarda el archivo de un tipo de documento. Si ya había uno de ese tipo, el anterior va a la papelera. */
    public function guardar(Comprador|Fabricante $empresa, TipoDocumento $tipo, UploadedFile $archivo): EmpresaDocumento
    {
        if ($tipo->aplica_a !== $empresa->tipoEmpresa()) {
            throw ValidationException::withMessages(['tipo' => 'El tipo de documento no corresponde a la empresa.']);
        }

        // E29: la extensión sale del tipo detectado por el contenido, no de la que declara el cliente.
        $ruta = $archivo->storeAs(
            "documentos/{$empresa->tipoEmpresa()}/{$empresa->id}",
            Str::uuid().'.'.($archivo->extension() ?: 'bin'),
            'local'
        );

        return DB::transaction(function () use ($empresa, $tipo, $archivo, $ruta) {
            $empresa->documentos()->where('tipo_documento_id', $tipo->id)->get()->each->delete();

            $doc = $empresa->documentos()->create([
                'tipo_documento_id' => $tipo->id,
                'ruta' => $ruta,
                'nombre_original' => mb_substr($archivo->getClientOriginalName(), 0, 200),
                'mime' => $archivo->getMimeType(),
                'tamano' => $archivo->getSize(),
                'estado' => EmpresaDocumento::PENDIENTE,
            ]);
            $this->bitacora->registrar("Adjuntó «{$tipo->nombre}» de «{$empresa->razon_social}»", 'Documentos', $doc);

            return $doc;
        });
    }

    public function marcar(EmpresaDocumento $doc, bool $verificado, User $actor): EmpresaDocumento
    {
        $doc->update($verificado
            ? ['estado' => EmpresaDocumento::VERIFICADO, 'verificado_por' => $actor->id, 'verificado_at' => now()]
            : ['estado' => EmpresaDocumento::PENDIENTE, 'verificado_por' => null, 'verificado_at' => null]);
        $this->bitacora->registrar(($verificado ? 'Verificó' : 'Marcó como pendiente').
            " «{$doc->tipo->nombre}» de «{$doc->documentable->razon_social}»", 'Documentos', $doc);

        return $doc;
    }

    /** Expediente: todos los tipos de la empresa con su documento vigente (o null). */
    public function expediente(Comprador|Fabricante $empresa): Collection
    {
        $docs = $empresa->documentos()->get()->keyBy('tipo_documento_id');

        return $this->tipos($empresa->tipoEmpresa())->map(fn (TipoDocumento $t) => [
            'tipo_id' => $t->id,
            'tipo' => $t->nombre,
            'clave' => $t->clave,
            'documento' => isset($docs[$t->id]) ? [
                'id' => $docs[$t->id]->id,
                'nombre' => $docs[$t->id]->nombre_original,
                'estado' => $docs[$t->id]->estado,
                'subido_at' => $docs[$t->id]->created_at,
            ] : null,
        ] + self::guia($t->clave));
    }

    /** El personal con módulo de empresas o un usuario de la misma empresa. */
    public function puedeVer(User $user, EmpresaDocumento $doc): bool
    {
        if ($user->esInterno()) {
            return collect(self::MODULOS_LECTURA)->contains(fn ($m) => $user->puedeUsarModulo($m));
        }
        $empresa = $user->empresa();

        return $empresa !== null && $doc->documentable_type === $empresa->getMorphClass() && $doc->documentable_id === $empresa->id;
    }

    public function contenido(EmpresaDocumento $doc): ?string
    {
        return Storage::disk('local')->exists($doc->ruta) ? Storage::disk('local')->path($doc->ruta) : null;
    }
}

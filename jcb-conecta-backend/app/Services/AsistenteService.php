<?php

namespace App\Services;

use App\Models\Comprador;
use App\Models\Conocimiento;
use App\Models\ConsultaAsistente;
use App\Models\Fabricante;
use App\Models\Plan;
use App\Models\User;
use App\Support\Reglas;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Asistente de ayuda (F2-6, P-49, D-15 a D-17): busca por palabras clave en la base de conocimiento, sin servicios
 * externos. Si no encuentra respuesta, ofrece «Hablar con un asesor», que crea un ticket de soporte.
 */
class AsistenteService
{
    /** Palabras que no aportan a la búsqueda. */
    private const VACIAS = ['a', 'al', 'algo', 'como', 'con', 'cual', 'cuando', 'cuanto', 'de', 'del', 'donde', 'el', 'en', 'es', 'esta', 'hay',
        'la', 'las', 'le', 'lo', 'los', 'me', 'mi', 'mis', 'necesito', 'no', 'o', 'para', 'por', 'puedo', 'que', 'quiero', 'se', 'si', 'sin',
        'su', 'sus', 'tengo', 'tu', 'un', 'una', 'uno', 'y', 'ya', 'hola', 'buenas', 'buenos', 'dias', 'tardes', 'gracias', 'favor', 'hacer', 'hago'];

    public function __construct(private readonly SoporteService $soporte) {}

    /** Palabras de un texto: minúsculas, sin tildes ni signos, sin palabras vacías. */
    public static function palabras(string $texto): array
    {
        $limpio = preg_replace('/[^a-z0-9ñ ]+/u', ' ', mb_strtolower(Str::ascii(str_replace(['ñ', 'Ñ'], 'n', $texto))));

        return array_values(array_unique(array_filter(explode(' ', $limpio), fn ($p) => mb_strlen($p) > 1 && ! in_array($p, self::VACIAS, true))));
    }

    /** Terminaciones que se quitan para comparar raíces: «cancelo», «cancelar» y «cancelación» dan «cancel». La más larga primero. */
    private const TERMINACIONES = ['aciones', 'iciones', 'amientos', 'imientos', 'amiento', 'imiento', 'acion', 'icion', 'ando', 'iendo', 'aron',
        'ieron', 'amos', 'emos', 'imos', 'ados', 'idos', 'adas', 'idas', 'ada', 'ado', 'ida', 'ido', 'ar', 'er', 'ir', 'as', 'es', 'os', 'an',
        'en', 'a', 'e', 'o', 's'];

    /** Raíz de una palabra: sin la terminación más larga que deje al menos 4 letras (D-23). */
    public static function raiz(string $palabra): string
    {
        foreach (self::TERMINACIONES as $t) {
            if (str_ends_with($palabra, $t) && mb_strlen($palabra) - mb_strlen($t) >= 4) {
                return mb_substr($palabra, 0, mb_strlen($palabra) - mb_strlen($t));
            }
        }

        return $palabra;
    }

    /** Tipo de usuario para filtrar la base: comprador, fabricante o null (JCB ve todo). */
    public function tipo(User $user): ?string
    {
        return match (true) {
            $user->empresa() instanceof Comprador => 'comprador',
            $user->empresa() instanceof Fabricante => 'fabricante',
            default => null,
        };
    }

    /**
     * Mejor entrada para la pregunta. Una palabra coincide con una clave si son iguales o si una empieza por la otra
     * (desde 4 letras: «anticipos» y «anticipo») o si tienen la misma raíz (desde 5 letras: «cancelo» y «cancelar»). Cada palabra pesa menos cuantos más temas la tienen, así una palabra
     * propia de un tema («cancelar») decide más que una común a varios («pedido»).
     */
    public function buscar(string $pregunta, ?string $tipo): ?Conocimiento
    {
        $palabras = self::palabras($pregunta);
        if (! $palabras) {
            return null;
        }
        $coincide = fn (string $p, string $k) => $k === $p || (mb_strlen($p) >= 4 && mb_strlen($k) >= 4 && (str_starts_with($p, $k) || str_starts_with($k, $p)))
            || (mb_strlen($p) >= 5 && mb_strlen($k) >= 5 && self::raiz($p) === self::raiz($k));
        $base = Conocimiento::para($tipo)->orderBy('orden')->orderBy('id')->get()->map(fn ($c) => [$c, self::palabras($c->palabras_clave)]);
        $temas = collect($palabras)->mapWithKeys(fn ($p) => [$p => $base->filter(fn ($x) => collect($x[1])->contains(fn ($k) => $coincide($p, $k)))->count()]);
        $mejor = null;
        $puntaje = 0.0;
        foreach ($base as [$c, $claves]) {
            $n = collect($palabras)->filter(fn ($p) => collect($claves)->contains(fn ($k) => $coincide($p, $k)))->sum(fn ($p) => 1 / max(1, $temas[$p]));
            if ($n > $puntaje + 0.0001) {
                [$mejor, $puntaje] = [$c, $n];
            }
        }

        return $mejor;
    }

    /** Respuesta con los datos vigentes: {videos} (límites de los planes) y {horas_reclamo}. */
    public function respuesta(Conocimiento $c): string
    {
        $texto = $c->respuesta;
        if (str_contains($texto, '{videos}')) {
            $videos = Plan::deTipo('fabricante')->get()->map(fn (Plan $p) => $p->nombre.': '.($p->video_max_segundos
                ? 'hasta '.intdiv($p->video_max_segundos, 60).':'.str_pad((string) ($p->video_max_segundos % 60), 2, '0', STR_PAD_LEFT).' min' : 'sin video'))->implode('; ');
            $texto = str_replace('{videos}', $videos, $texto);
        }

        return str_replace('{horas_reclamo}', (string) (int) Reglas::valor('incidencia_horas'), $texto);
    }

    /** Temas sugeridos (las preguntas de la base) para el tipo de usuario. */
    public function temas(User $user): Collection
    {
        return Conocimiento::para($this->tipo($user))->orderBy('orden')->orderBy('id')->get(['id', 'pregunta']);
    }

    /** Responde y registra la consulta (D-16). Con $conocimientoId, el usuario eligió un tema sugerido. */
    public function preguntar(User $user, ?string $pregunta, ?int $conocimientoId = null): array
    {
        $tipo = $this->tipo($user);
        $c = $conocimientoId ? Conocimiento::para($tipo)->find($conocimientoId) : $this->buscar((string) $pregunta, $tipo);
        $e = $user->empresa();
        $consulta = ConsultaAsistente::create(['user_id' => $user->id, 'empresa_type' => $e?->getMorphClass(), 'empresa_id' => $e?->id,
            'pregunta' => mb_substr(trim($pregunta ?: ($c?->pregunta ?? '')), 0, 500), 'conocimiento_id' => $c?->id]);

        return ['consulta_id' => $consulta->id, 'encontrada' => $c !== null, 'pregunta' => $c?->pregunta,
            'respuesta' => $c ? $this->respuesta($c) : 'No encontré una respuesta para eso. Prueba con otras palabras o habla con un asesor de JCB.'];
    }

    public function valorar(ConsultaAsistente $c, User $user, bool $util): void
    {
        $this->asegurarPropia($c, $user);
        $c->update(['util' => $util]);
    }

    /** «Hablar con un asesor» (D-17): crea un ticket de soporte con la pregunta y lo enlaza a la consulta. */
    public function derivar(ConsultaAsistente $c, User $user, ?string $detalle): \App\Models\Ticket
    {
        $this->asegurarPropia($c, $user);
        if ($c->ticket_id) {
            throw ValidationException::withMessages(['consulta' => "Esta consulta ya está en el ticket {$c->ticket->codigo}."]);
        }
        $mensaje = "Pregunta al asistente: {$c->pregunta}\n"
            .($c->conocimiento ? "El asistente respondió: «{$c->conocimiento->pregunta}»." : 'El asistente no encontró respuesta.')
            .($detalle ? "\n\n{$detalle}" : '');
        $t = $this->soporte->abrir($user, 'Consulta del asistente: '.Str::limit($c->pregunta, 120), $mensaje);
        $c->update(['ticket_id' => $t->id]);

        return $t;
    }

    private function asegurarPropia(ConsultaAsistente $c, User $user): void
    {
        if ($c->user_id !== $user->id) {
            throw new AccessDeniedHttpException('Esa consulta no es tuya.');
        }
    }
}

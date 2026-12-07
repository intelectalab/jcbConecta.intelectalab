<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Canje;
use App\Models\Comprador;
use App\Models\Fabricante;
use App\Models\Premio;
use App\Models\Referido;
use App\Services\ConfiguracionService;
use App\Services\ReferidoService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/** Programa de referidos (JCB) y Recomienda y gana (comprador y fabricante). */
class ReferidoController extends Controller
{
    public function __construct(private readonly ReferidoService $referidos) {}

    // ---------------- JCB ----------------

    public function index(): JsonResponse
    {
        $lista = Referido::with(['referente', 'empresa'])->latest('id')->get();
        $canjes = Canje::with('empresa')->latest('id')->get();
        $referentes = $lista->groupBy(fn ($r) => $r->referente_type.':'.$r->referente_id)->map(function ($l) {
            $e = $l->first()->referente;

            return ['empresa' => $e->razon_social, 'tipo' => $e instanceof Comprador ? 'Comprador' : 'Fabricante',
                'nivel' => $this->referidos->nivel($e), 'puntos' => $this->referidos->puntos($e)];
        })->sortByDesc(fn ($x) => [$x['nivel']['calificados'], $x['puntos']])->values();
        $calificados = $lista->where('estado', Referido::CALIFICADO)->count();

        return response()->json([
            'indicadores' => [
                'recomendadas' => $lista->count(), 'calificadas' => $calificados,
                'conversion' => $lista->count() ? (int) round($calificados / $lista->count() * 100) : 0,
                'por_evaluar' => $lista->whereIn('estado', [Referido::REGISTRADO, Referido::EN_EVALUACION])->count(),
                'puntos_entregados' => (int) $lista->sum('puntos'), 'canjes' => $canjes->count(),
            ],
            'referidos' => $lista->map(fn ($r) => $this->fila($r) + [
                'referente' => $r->referente->razon_social, 'referente_tipo' => $r->referente instanceof Comprador ? 'Comprador' : 'Fabricante',
                'empresa_registrada' => $r->empresa?->razon_social, 'siguientes' => Referido::TRANSICIONES[$r->estado] ?? [],
            ]),
            'canjes' => $canjes->map(fn ($c) => ['id' => $c->id, 'empresa' => $c->empresa->razon_social, 'premio' => $c->premio_nombre,
                'puntos' => $c->puntos, 'fecha' => $c->created_at->toDateString(), 'vigente_hasta' => $c->vigente_hasta?->toDateString(), 'estado' => $c->estado]),
            'ranking' => $referentes,
            'configuracion' => app(ConfiguracionService::class)->agrupada('referidos'),
            'premios' => Premio::orderBy('orden')->get(['id', 'nombre', 'puntos', 'tipo', 'meses', 'dias', 'para']),
        ]);
    }

    public function avanzar(Request $request, int $id): JsonResponse
    {
        $r = Referido::find($id) ?? throw new NotFoundHttpException('El referido no existe.');
        $d = $request->validate(['estado' => ['required', Rule::in(Referido::ESTADOS)]]);
        $this->referidos->avanzar($r, $d['estado']);

        return response()->json(['message' => "Referido «{$r->nombre}»: {$r->estado}."]);
    }

    /** Puntos por referido, vencimiento y puntos de cada premio. */
    public function configurar(Request $request, ConfiguracionService $config): JsonResponse
    {
        $d = $request->validate([
            'valores' => ['nullable', 'array'],
            'premios' => ['nullable', 'array'],
            'premios.*.id' => ['required', 'integer', 'exists:premios,id'],
            'premios.*.puntos' => ['required', 'integer', 'min:1', 'max:1000000'],
        ], [], ['premios.*.puntos' => 'puntos del premio']);
        $valores = array_intersect_key($d['valores'] ?? [], array_flip(['ref_puntos_comprador', 'ref_puntos_fabricante', 'ref_vencimiento_meses']));
        DB::transaction(function () use ($valores, $d, $config, $request) {
            if ($valores) {
                $config->actualizar($valores, $request->user()->id);
            }
            foreach ($d['premios'] ?? [] as $p) {
                Premio::whereKey($p['id'])->update(['puntos' => $p['puntos']]);
            }
        });

        return response()->json(['message' => 'Configuración del programa guardada.']);
    }

    // ---------------- Empresa ----------------

    public function mio(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $tipo = $e instanceof Comprador ? 'comprador' : 'fabricante';
        $puntos = $this->referidos->puntos($e);
        $premios = Premio::where('activo', true)->orderBy('orden')->get()->filter(fn ($p) => $p->aplicaA($tipo))->values();

        return response()->json([
            'codigo' => $e->codigo_referido,
            'enlace' => rtrim(explode(',', (string) config('jcb.frontend_url'))[0], '/').'/registro?ref='.$e->codigo_referido,
            'puntos' => $puntos, 'nivel' => $this->referidos->nivel($e),
            'puntos_comprador' => $this->referidos->puntosPorTipo('Comprador'), 'puntos_fabricante' => $this->referidos->puntosPorTipo('Fabricante'),
            'vencimiento_meses' => $this->referidos->mesesVencimiento(),
            'plan' => $e->plan->nombre, 'plan_base' => $e->planBase?->nombre, 'premio_hasta' => $e->premio_hasta?->toDateString(),
            'referidos' => $e->referidos()->latest('id')->get()->map(fn ($r) => $this->fila($r)),
            'premios' => $premios->map(fn ($p) => $p->only('id', 'nombre', 'puntos', 'tipo', 'meses', 'dias')),
            'canjes' => $e->canjes()->latest('id')->get()->map(fn ($c) => ['id' => $c->id, 'premio' => $c->premio_nombre, 'puntos' => $c->puntos,
                'fecha' => $c->created_at->toDateString(), 'vigente_hasta' => $c->vigente_hasta?->toDateString(), 'estado' => $c->estado]),
        ]);
    }

    public function invitar(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $d = $request->validate(['nombre' => ['required', 'string', 'max:160'], 'tipo' => ['required', Rule::in(['Comprador', 'Fabricante'])],
            'contacto' => ['nullable', 'string', 'max:160']], [], ['nombre' => 'nombre de la empresa']);
        $this->referidos->invitar($e, $d, $request->user());

        return response()->json(['message' => 'Recomendación enviada. Te avisaremos cuando avance.'], 201);
    }

    public function canjear(Request $request): JsonResponse
    {
        $e = $this->empresa($request);
        $d = $request->validate(['premio_id' => ['required', 'integer']]);
        $premio = Premio::find($d['premio_id']) ?? throw new NotFoundHttpException('El premio no existe.');
        $c = $this->referidos->canjear($e, $premio, $request->user());
        $e->refresh();

        return response()->json(['message' => $premio->tipo === 'upgrade'
            ? "Listo: ahora tienes el plan {$e->plan->nombre} hasta el {$c->vigente_hasta->format('d/m/Y')}."
            : "Premio aplicado hasta el {$c->vigente_hasta->format('d/m/Y')}."]);
    }

    private function fila(Referido $r): array
    {
        return ['id' => $r->id, 'nombre' => $r->nombre, 'tipo' => $r->tipo, 'contacto' => $r->contacto, 'estado' => $r->estado,
            'puntos' => $r->puntos, 'fecha' => $r->created_at->toDateString()];
    }

    private function empresa(Request $request): Model
    {
        $e = $request->user()->empresa();

        return $e instanceof Comprador || $e instanceof Fabricante ? $e : throw new AccessDeniedHttpException('El programa es para compradores y fabricantes.');
    }
}

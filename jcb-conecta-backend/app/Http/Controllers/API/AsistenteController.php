<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Conocimiento;
use App\Models\ConsultaAsistente;
use App\Services\AsistenteService;
use App\Services\BitacoraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Asistente de ayuda (F2-6): preguntas de las empresas y, para JCB, la base de conocimiento y las consultas. */
class AsistenteController extends Controller
{
    public function __construct(private readonly AsistenteService $asistente, private readonly BitacoraService $bitacora) {}

    // ---------- Comprador y fabricante (dentro de «Ayuda y soporte») ----------

    public function temas(Request $request): JsonResponse
    {
        return response()->json(['temas' => $this->asistente->temas($request->user())]);
    }

    public function preguntar(Request $request): JsonResponse
    {
        $d = $request->validate([
            'pregunta' => ['required_without:conocimiento_id', 'nullable', 'string', 'max:500'],
            'conocimiento_id' => ['nullable', 'integer'],
        ], [], ['pregunta' => 'pregunta']);

        return response()->json($this->asistente->preguntar($request->user(), $d['pregunta'] ?? null, $d['conocimiento_id'] ?? null));
    }

    public function valorar(Request $request, ConsultaAsistente $consulta): JsonResponse
    {
        $d = $request->validate(['util' => ['required', 'boolean']]);
        $this->asistente->valorar($consulta, $request->user(), (bool) $d['util']);

        return response()->json(['message' => $d['util'] ? 'Gracias por tu respuesta.' : 'Gracias. Si quieres, habla con un asesor.']);
    }

    public function derivar(Request $request, ConsultaAsistente $consulta): JsonResponse
    {
        $d = $request->validate(['detalle' => ['nullable', 'string', 'max:2000']]);
        $t = $this->asistente->derivar($consulta, $request->user(), $d['detalle'] ?? null);

        return response()->json(['message' => "Listo: abrimos el ticket {$t->codigo}. Un asesor de JCB te responderá en «Ayuda y soporte».", 'ticket_id' => $t->id], 201);
    }

    // ---------- JCB: «Asistente de ayuda» ----------

    public function base(): JsonResponse
    {
        $usos = ConsultaAsistente::whereNotNull('conocimiento_id')->selectRaw('conocimiento_id, count(*) as total, sum(case when util then 1 else 0 end) as utiles, sum(case when not util then 1 else 0 end) as no_utiles')
            ->groupBy('conocimiento_id')->get()->keyBy('conocimiento_id');

        return response()->json(Conocimiento::orderBy('orden')->orderBy('id')->get()->map(fn (Conocimiento $c) => $c->only('id', 'pregunta', 'palabras_clave', 'respuesta', 'aplica_a', 'activo', 'orden') + [
            'consultas' => (int) ($usos[$c->id]->total ?? 0), 'utiles' => (int) ($usos[$c->id]->utiles ?? 0), 'no_utiles' => (int) ($usos[$c->id]->no_utiles ?? 0),
        ]));
    }

    public function consultas(): JsonResponse
    {
        return response()->json(ConsultaAsistente::with(['usuario:id,name', 'empresa', 'conocimiento:id,pregunta', 'ticket:id,codigo,estado'])->latest('id')->limit(300)->get()
            ->map(fn (ConsultaAsistente $c) => [
                'id' => $c->id, 'pregunta' => $c->pregunta, 'fecha' => $c->created_at, 'usuario' => $c->usuario?->name,
                'empresa' => $c->empresa?->razon_social, 'tipo' => match ($c->empresa_type) { 'comprador' => 'Comprador', 'fabricante' => 'Fabricante', default => 'JCB' },
                'respuesta' => $c->conocimiento?->pregunta, 'util' => $c->util, 'ticket' => $c->ticket?->codigo, 'ticket_id' => $c->ticket_id, 'ticket_estado' => $c->ticket?->estado,
            ]));
    }

    /** Prueba de la base (no registra la consulta). */
    public function probar(Request $request): JsonResponse
    {
        $d = $request->validate(['pregunta' => ['required', 'string', 'max:500'], 'aplica_a' => ['nullable', Rule::in(['comprador', 'fabricante'])]]);
        $c = $this->asistente->buscar($d['pregunta'], $d['aplica_a'] ?? null);

        return response()->json(['encontrada' => $c !== null, 'id' => $c?->id, 'pregunta' => $c?->pregunta, 'respuesta' => $c ? $this->asistente->respuesta($c) : null]);
    }

    public function crear(Request $request): JsonResponse
    {
        $c = Conocimiento::create($this->validar($request));
        $this->bitacora->registrar("Agregó a la base del asistente: {$c->pregunta}", 'Asistente de ayuda', $c);

        return response()->json(['message' => 'Respuesta agregada.'], 201);
    }

    public function actualizar(Request $request, Conocimiento $conocimiento): JsonResponse
    {
        $conocimiento->update($this->validar($request));
        $this->bitacora->registrar("Editó en la base del asistente: {$conocimiento->pregunta}", 'Asistente de ayuda', $conocimiento);

        return response()->json(['message' => 'Respuesta guardada.']);
    }

    public function eliminar(Conocimiento $conocimiento): JsonResponse
    {
        $conocimiento->delete();
        $this->bitacora->registrar("Eliminó de la base del asistente: {$conocimiento->pregunta}", 'Asistente de ayuda', $conocimiento);

        return response()->json(['message' => 'Respuesta eliminada. La puedes recuperar desde la Papelera.']);
    }

    private function validar(Request $request): array
    {
        $d = $request->validate([
            'pregunta' => ['required', 'string', 'max:200'],
            'palabras_clave' => ['required', 'string', 'max:500', function ($a, $v, $fallar) {
                if (! AsistenteService::palabras($v)) {
                    $fallar('Escribe al menos una palabra clave que no sea un artículo o una preposición.');
                }
            }],
            'respuesta' => ['required', 'string', 'max:3000'],
            'aplica_a' => ['required', Rule::in(['comprador', 'fabricante', 'ambos'])],
            'activo' => ['required', 'boolean'],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
        ], [], ['palabras_clave' => 'palabras clave', 'aplica_a' => 'a quién aplica']);

        return ['orden' => (int) ($d['orden'] ?? 0)] + $d;
    }
}

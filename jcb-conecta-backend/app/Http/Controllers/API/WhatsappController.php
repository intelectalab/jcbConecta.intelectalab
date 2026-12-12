<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\MensajeWhatsapp;
use App\Models\PlantillaWhatsapp;
use App\Models\User;
use App\Services\BitacoraService;
use App\Services\NotificacionService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** WhatsApp Business (JCB, F2-6, D-19 a D-21): plantillas por evento, mensaje de prueba e historial. */
class WhatsappController extends Controller
{
    public function __construct(private readonly WhatsAppService $wa, private readonly BitacoraService $bitacora) {}

    public function index(NotificacionService $avisos): JsonResponse
    {
        $eventos = $avisos->eventos();

        return response()->json([
            'canal' => ['modo' => $this->wa->modo(), 'configurado' => $this->wa->configurado(),
                'usuarios_con_whatsapp' => User::whereNotNull('whatsapp_aceptado_at')->where('activo', true)->count()],
            'plantillas' => PlantillaWhatsapp::orderBy('id')->get()->map(fn (PlantillaWhatsapp $p) => $p->only('id', 'evento', 'nombre_meta', 'idioma', 'texto', 'activo')
                + ['etiqueta' => $eventos[$p->evento] ?? $p->evento, 'vista_previa' => $p->componer('Ana', 'Tu cotización CT-0004 fue respondida.')]),
            'mensajes' => MensajeWhatsapp::with(['usuario:id,name', 'enviadoPor:id,name'])->latest('id')->limit(300)->get()->map(fn (MensajeWhatsapp $m) => [
                'id' => $m->id, 'fecha' => $m->created_at, 'usuario' => $m->usuario?->name, 'telefono' => $m->telefono,
                'evento' => $eventos[$m->evento] ?? $m->evento, 'texto' => $m->texto, 'estado' => $m->estado, 'error' => $m->error,
                'prueba' => $m->prueba, 'enviado_por' => $m->enviadoPor?->name,
            ]),
        ]);
    }

    public function actualizar(Request $request, PlantillaWhatsapp $plantilla): JsonResponse
    {
        $d = $request->validate([
            'nombre_meta' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9_]+$/'],
            'idioma' => ['required', 'string', 'max:10'],
            'texto' => ['required', 'string', 'max:1000'],
            'activo' => ['required', 'boolean'],
        ], ['nombre_meta.regex' => 'El nombre en Meta lleva solo minúsculas, números y guion bajo.'], ['nombre_meta' => 'nombre en Meta']);
        if (! str_contains($d['texto'], '{aviso}')) {
            throw ValidationException::withMessages(['texto' => 'El texto debe incluir {aviso}: es el contenido del aviso.']);
        }
        $plantilla->update($d + ['updated_by' => $request->user()->id]);
        $this->bitacora->registrar("Actualizó la plantilla de WhatsApp «{$plantilla->evento}»", 'WhatsApp Business', $plantilla);

        return response()->json(['message' => 'Plantilla guardada.'.($this->wa->modo() === 'meta' ? ' Si cambiaste el texto, Meta debe aprobarlo antes de usarlo.' : '')]);
    }

    /** «Enviar mensaje de prueba» a un número, con la plantilla elegida (queda en el historial). */
    public function prueba(Request $request): JsonResponse
    {
        $d = $request->validate(['telefono' => ['required', 'string', 'max:25'], 'plantilla_id' => ['required', 'integer', 'exists:plantillas_whatsapp,id']],
            [], ['telefono' => 'número']);
        $telefono = WhatsAppService::normalizar($d['telefono']);
        if (! preg_match(WhatsAppService::FORMATO, $telefono)) {
            throw ValidationException::withMessages(['telefono' => 'Escribe el número con el código de país, por ejemplo +51 987 654 321.']);
        }
        if ($this->wa->modo() === 'apagado') {
            throw ValidationException::withMessages(['telefono' => 'WhatsApp está apagado en el servidor (WHATSAPP_MODO=apagado).']);
        }
        $m = $this->wa->enviar($telefono, PlantillaWhatsapp::findOrFail($d['plantilla_id']), strtok($request->user()->name, ' ') ?: $request->user()->name,
            'Este es un mensaje de prueba de JCB CONECTA.', null, true, $request->user());
        $this->bitacora->registrar("Envió un WhatsApp de prueba a {$telefono}", 'WhatsApp Business', $m);

        return response()->json(['message' => $m->estado === MensajeWhatsapp::SIMULADO
            ? 'Mensaje registrado en modo prueba: no se envió porque falta la cuenta de Meta.' : 'Mensaje enviado. Revisa el historial en unos segundos.']);
    }
}

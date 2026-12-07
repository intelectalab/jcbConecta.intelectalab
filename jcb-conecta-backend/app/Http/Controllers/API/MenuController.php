<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\MenuService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MenuController extends Controller
{
    public function index(Request $request, MenuService $menu): JsonResponse
    {
        return response()->json($menu->para($request->user()->loadMissing('rol')));
    }
}

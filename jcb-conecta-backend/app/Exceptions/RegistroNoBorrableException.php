<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** Se lanza cuando un registro no puede borrarse (por ejemplo, porque ya está en un documento cerrado). */
class RegistroNoBorrableException extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], 409);
    }
}

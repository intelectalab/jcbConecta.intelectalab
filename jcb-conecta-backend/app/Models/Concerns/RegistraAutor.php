<?php

namespace App\Models\Concerns;

use Illuminate\Support\Facades\Auth;

/** Completa created_by y updated_by con el usuario autenticado. */
trait RegistraAutor
{
    public static function bootRegistraAutor(): void
    {
        static::creating(function ($modelo) {
            $id = Auth::id();
            if ($id && empty($modelo->created_by)) {
                $modelo->created_by = $id;
            }
            if ($id) {
                $modelo->updated_by = $id;
            }
        });
        static::updating(function ($modelo) {
            if ($id = Auth::id()) {
                $modelo->updated_by = $id;
            }
        });
    }
}

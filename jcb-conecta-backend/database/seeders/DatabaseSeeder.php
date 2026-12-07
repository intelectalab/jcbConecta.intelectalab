<?php

namespace Database\Seeders;

use App\Models\Rol;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Crea el administrador inicial con los datos de ADMIN_INICIAL_* del .env.
 * No crea datos de ejemplo: todo lo demás se registra desde el sistema.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $correo = env('ADMIN_INICIAL_CORREO');
        $password = env('ADMIN_INICIAL_PASSWORD');
        if (! $correo || ! $password) {
            throw new RuntimeException('Define ADMIN_INICIAL_CORREO y ADMIN_INICIAL_PASSWORD en el .env.');
        }

        User::withTrashed()->updateOrCreate(['email' => $correo], [
            'name' => env('ADMIN_INICIAL_NOMBRE', 'Administrador JCB'),
            'password' => $password,
            'rol_id' => Rol::where('clave', Rol::ADMINISTRADOR)->value('id'),
            'activo' => true,
        ]);
        $this->command?->info("Administrador inicial listo: {$correo}");
    }
}

<?php

namespace App\Database;

use Illuminate\Database\PostgresConnection;

/** Conexión a PostgreSQL que ordena y busca igual que MySQL (D-40). */
class ConexionPostgres extends PostgresConnection
{
    protected function getDefaultQueryGrammar()
    {
        return new GramaticaPostgres($this);
    }
}

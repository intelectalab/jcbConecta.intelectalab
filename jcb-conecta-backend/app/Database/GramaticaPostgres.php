<?php

namespace App\Database;

use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\Grammars\PostgresGrammar;

/**
 * Mantiene en PostgreSQL dos comportamientos de MySQL de los que dependen las pantallas:
 * «like» sin distinguir mayúsculas ni tildes, y los vacíos primero al ordenar de menor a mayor.
 */
class GramaticaPostgres extends PostgresGrammar
{
    protected function whereBasic(Builder $query, $where)
    {
        $operador = strtolower($where['operator']);
        if (! in_array($operador, ['like', 'not like'], true)) {
            return parent::whereBasic($query, $where);
        }

        return 'unaccent('.$this->wrap($where['column']).'::text collate "default") '
            .($operador === 'like' ? 'ilike' : 'not ilike').' unaccent('.$this->parameter($where['value']).')';
    }

    protected function compileOrdersToArray(Builder $query, $orders)
    {
        return array_map(function ($orden) use ($query) {
            if (isset($orden['sql'])) {
                return $orden['sql'] instanceof \Illuminate\Contracts\Database\Query\Expression ? $orden['sql']->getValue($query->getGrammar()) : $orden['sql'];
            }

            return $this->wrap($orden['column']).' '.$orden['direction'].($orden['direction'] === 'asc' ? ' nulls first' : ' nulls last');
        }, $orders);
    }
}

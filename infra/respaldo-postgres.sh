#!/usr/bin/env bash
# Respaldo diario de la base PostgreSQL de JCB CONECTA y de su configuración. Lo corre /etc/cron.d/conecta-postgres como root.
# Los archivos subidos los guarda /usr/local/sbin/respaldo-local.sh, que también borra los de más de 14 días en esta carpeta.
# Restaurar: docker exec -i jcb-conecta-postgres pg_restore -U jcb --clean --if-exists -d jcb_conecta < bd-pg-FECHA.dump
# Queda en este mismo servidor: no reemplaza una copia externa.
set -euo pipefail
umask 077
D=/var/backups/conecta
F="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$D"
trap 'echo "[$(date "+%F %T")] ERROR en el respaldo"' ERR
docker exec jcb-conecta-postgres pg_dump -U jcb -Fc jcb_conecta > "$D/.pg.tmp"
docker exec -i jcb-conecta-postgres pg_restore -l < "$D/.pg.tmp" > /dev/null
mv "$D/.pg.tmp" "$D/bd-pg-$F.dump"
tar -czf "$D/archivos-node-$F.tar.gz" -C /var/www/conecta infra/.env jcb-conecta-api/.env
echo "[$(date "+%F %T")] ok bd-pg-$F.dump ($(du -h "$D/bd-pg-$F.dump" | cut -f1))"

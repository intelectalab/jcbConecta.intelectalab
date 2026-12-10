#!/bin/sh
# uso: sql.sh [args mysql] < archivo
exec docker exec -i jcb-conecta-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --default-character-set=utf8mb4 "$@"' sh "$@"

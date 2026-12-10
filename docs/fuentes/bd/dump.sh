#!/bin/sh
exec docker exec -i jcb-conecta-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --default-character-set=utf8mb4 "$@"' sh "$@"

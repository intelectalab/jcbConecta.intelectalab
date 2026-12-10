#!/bin/sh
# prueba_par.sh BASE_DUMP : carga el volcado en zz_bd_c (se aplica el script dos veces) y en zz_bd_d (php artisan migrate) y compara
for db in zz_bd_c zz_bd_d; do echo "DROP DATABASE IF EXISTS $db; CREATE DATABASE $db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" | ./sql.sh; ./sql.sh $db < $1; done
./correr.sh zz_bd_c > runC.txt 2>&1; echo rcC=$?; grep -i error runC.txt
./correr.sh zz_bd_c > runC2.txt 2>&1; echo rcC2=$?; grep -i error runC2.txt
(cd /c/xampp/htdocs/Conecta/jcb-conecta-backend && DB_USERNAME=root DB_PASSWORD="$(docker exec jcb-conecta-mysql printenv MYSQL_ROOT_PASSWORD)" DB_DATABASE=zz_bd_d php artisan migrate --force 2>&1 | grep -c DONE)
./dump.sh --no-data --skip-comments zz_bd_c | sed -E 's/ AUTO_INCREMENT=[0-9]+//' > esqC.sql; ./dump.sh --no-data --skip-comments zz_bd_d | sed -E 's/ AUTO_INCREMENT=[0-9]+//' > esqD.sql; diff esqC.sql esqD.sql > /dev/null && echo ESQ_CD_IGUAL
./comparar.sh zz_bd_c; ./comparar.sh zz_bd_d; diff datos_zz_bd_c.txt datos_zz_bd_d.txt && echo DATOS_CD_IGUAL
for db in zz_bd_c zz_bd_d; do
  { echo "SELECT id, plazo_dias, horas_incidencia FROM ordenes ORDER BY id; SELECT orden_id, numero, fecha_plan FROM orden_hitos ORDER BY orden_id, numero; SELECT id, LEFT(codigo_referido,1), LENGTH(codigo_referido) FROM compradores ORDER BY id; SELECT migration, batch FROM migrations ORDER BY id; SELECT clave, valor, etiqueta, descripcion, minimo, maximo, orden, pantalla FROM configuracion ORDER BY id;"
    echo "SELECT * FROM preferencias_notificacion ORDER BY id; SELECT codigo, tipo, orden_id, comprador_id, fabricante_id, abierto_por, user_id, motivo, area_rol_id, plazo_at, estado, resolucion, resuelto_por, resuelto_at, incidencia_id, created_at FROM casos ORDER BY id; SELECT caso_id, user_id, parte, texto, created_at, updated_at FROM caso_mensajes ORDER BY id; SELECT clave, ultimo FROM secuencias ORDER BY clave;"; } | ./sql.sh -N $db > det_$db.txt 2>&1; done
diff det_zz_bd_c.txt det_zz_bd_d.txt && echo DET_IGUAL

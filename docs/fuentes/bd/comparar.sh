#!/bin/sh
# comparar.sh BASE -> escribe esquema_BASE.sql y datos_BASE.txt
./dump.sh --no-data --skip-comments $1 | sed -E 's/ AUTO_INCREMENT=[0-9]+//' > esquema_$1.sql
q() { echo "$1" | ./sql.sh -N $2; }
{
for t in roles modulos configuracion planes tipos_documento evaluacion_criterios categorias ubicaciones premios feriados secuencias migrations; do
  cols=$(q "SELECT GROUP_CONCAT(CONCAT('\`',column_name,'\`') ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='$1' AND table_name='$t' AND column_name NOT IN ('created_at','updated_at')")
  echo "== $t"; q "SELECT $cols FROM \`$t\` ORDER BY 1" $1
done
echo "== rol_modulo"; q "SELECT x.id, r.clave, m.clave, x.nivel, x.seccion, x.titulo, x.orden_seccion, x.orden FROM rol_modulo x JOIN roles r ON r.id=x.rol_id JOIN modulos m ON m.id=x.modulo_id ORDER BY x.id" $1
echo "== timestamps nulos"; for t in roles modulos configuracion rol_modulo planes feriados premios; do q "SELECT '$t', SUM(created_at IS NULL), SUM(updated_at IS NULL) FROM \`$t\`" $1; done
} > datos_$1.txt

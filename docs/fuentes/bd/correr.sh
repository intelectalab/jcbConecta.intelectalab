#!/bin/sh
# correr.sh BASE : ejecuta /c/xampp/htdocs/Conecta/docs/ACTUALIZACION_BD_WORKBENCH.sql contra BASE (reemplaza el USE) con modo seguro activado como Workbench
sed "s/^USE jcb_conecta;/USE $1;/" /c/xampp/htdocs/Conecta/docs/ACTUALIZACION_BD_WORKBENCH.sql | ./sql.sh --init-command="SET SQL_SAFE_UPDATES=1" --show-warnings=0 -t

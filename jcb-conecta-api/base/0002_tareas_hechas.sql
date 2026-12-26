-- Turnos ya hechos de las tareas programadas: cada una corre una vez por hora o por día.
CREATE TABLE tareas_hechas (
    clave varchar(40) NOT NULL,
    turno varchar(13) NOT NULL,
    hecha_at timestamp(0) without time zone NOT NULL,
    PRIMARY KEY (clave, turno)
);

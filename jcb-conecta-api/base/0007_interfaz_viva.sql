-- D-57: lo que el comprador revisó de la muestra, para que el fabricante sepa qué mejorar.
ALTER TABLE public.muestras ADD COLUMN nota character varying(500);
COMMENT ON COLUMN public.muestras.nota IS 'Qué aprobó u observó el comprador al revisarla (tela, costuras, medidas, color)';
-- D-58: turno y solución de los reclamos y devoluciones.
ALTER TABLE public.casos ADD COLUMN solucion_preferida character varying(30), ADD COLUMN pedida_at timestamp(0) without time zone,
  ADD COLUMN propuesta character varying(30), ADD COLUMN propuesta_at timestamp(0) without time zone, ADD COLUMN solucion character varying(30);
COMMENT ON COLUMN public.casos.solucion_preferida IS 'Lo que prefiere quien abrió el caso';
COMMENT ON COLUMN public.casos.pedida_at IS 'Cuándo JCB pidió una solución al fabricante. Sin propuesta, le toca a él';
COMMENT ON COLUMN public.casos.propuesta IS 'Solución que propone el fabricante';
COMMENT ON COLUMN public.casos.solucion IS 'Solución con la que JCB cerró el caso';

-- D-52: logo y colores de la web para todos. Una sola fila; si no existe, rige el diseño JCB.
CREATE TABLE public.diseno (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  version integer NOT NULL DEFAULT 1,
  opciones jsonb NOT NULL DEFAULT '{}'::jsonb,
  logo_ruta varchar(255),
  updated_by bigint REFERENCES public.users (id) ON DELETE SET NULL,
  updated_at timestamp(0) without time zone
);
CREATE INDEX diseno_updated_by_index ON public.diseno (updated_by);
-- D-53: parámetros de la vista simple de «Configuración».
ALTER TABLE public.configuracion ADD COLUMN basico boolean NOT NULL DEFAULT false;
UPDATE public.configuracion SET basico = true WHERE clave IN ('comision_a', 'margen_b', 'impuesto_tasa', 'filtro_chat', 'riesgo_dias_atraso', 'incidencia_horas', 'cotizacion_validez_dias',
  'caso_plazo_reclamo', 'caso_plazo_devolucion', 'caso_plazo_cancelacion', 'ref_puntos_comprador', 'ref_puntos_fabricante');

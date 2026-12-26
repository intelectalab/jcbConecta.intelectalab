-- E71 y E72: número de operación normalizado, igual que en anticipos y saldos, para encontrar los repetidos.
ALTER TABLE public.cobros ADD COLUMN referencia_clave varchar(120);
ALTER TABLE public.pagos_fabricante ADD COLUMN referencia_clave varchar(120);
UPDATE public.cobros SET referencia_clave = NULLIF(left(regexp_replace(upper(replace(normalize(referencia, NFD), 'ß', 'ss')), '[^A-Z0-9]', '', 'g'), 120), '') WHERE referencia IS NOT NULL;
UPDATE public.pagos_fabricante SET referencia_clave = NULLIF(left(regexp_replace(upper(replace(normalize(referencia, NFD), 'ß', 'ss')), '[^A-Z0-9]', '', 'g'), 120), '');
CREATE INDEX cobros_referencia_clave_index ON public.cobros (referencia_clave);
CREATE INDEX pagos_fabricante_referencia_clave_index ON public.pagos_fabricante (referencia_clave);

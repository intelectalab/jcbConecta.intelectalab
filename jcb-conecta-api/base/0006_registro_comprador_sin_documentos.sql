-- D-54: el comprador se registra y se aprueba sin documentos. Sus tipos se conservan para poder abrir los que ya se adjuntaron.
UPDATE public.tipos_documento SET obligatorio_registro = false WHERE aplica_a = 'comprador';

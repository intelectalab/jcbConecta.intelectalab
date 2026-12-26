-- Estructura y catálogos iniciales (roles, módulos, permisos, planes, configuración, feriados). Sin usuarios ni datos de empresas.
-- No se edita: los cambios van en un archivo nuevo con el siguiente número.
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE COLLATION public.sin_mayusculas (provider = icu, deterministic = false, locale = 'es-u-ks-level1');

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;

COMMENT ON EXTENSION unaccent IS 'text search dictionary that removes accents';

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public.ajustes_fabricante (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    orden_id bigint NOT NULL,
    monto numeric(14,2) NOT NULL,
    motivo character varying(255) NOT NULL,
    detalle character varying(500) NOT NULL,
    origen character varying(255) DEFAULT 'Manual'::character varying NOT NULL,
    caso_id bigint,
    estado character varying(255) DEFAULT 'Solicitado'::character varying NOT NULL,
    solicitado_por bigint,
    decidido_por bigint,
    decidido_at timestamp(0) without time zone,
    motivo_rechazo character varying(300),
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT ajustes_fabricante_estado_check CHECK (((estado)::text = ANY ((ARRAY['Solicitado'::character varying, 'Aprobado'::character varying, 'Rechazado'::character varying])::text[]))),
    CONSTRAINT ajustes_fabricante_motivo_check CHECK (((motivo)::text = ANY ((ARRAY['Diferencia de cantidad'::character varying, 'Calidad'::character varying, 'Devolución'::character varying, 'Penalidad'::character varying, 'Otro'::character varying])::text[]))),
    CONSTRAINT ajustes_fabricante_origen_check CHECK (((origen)::text = ANY ((ARRAY['Manual'::character varying, 'Reclamo'::character varying, 'Inspección'::character varying])::text[])))
);

COMMENT ON COLUMN public.ajustes_fabricante.codigo IS 'AJ-0001';

COMMENT ON COLUMN public.ajustes_fabricante.monto IS 'Positivo suma al saldo del fabricante; negativo lo descuenta';

CREATE SEQUENCE public.ajustes_fabricante_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.ajustes_fabricante_id_seq OWNED BY public.ajustes_fabricante.id;

CREATE TABLE public.almacen_movimientos (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    orden_id bigint NOT NULL,
    tipo character varying(255) NOT NULL,
    cantidad integer NOT NULL,
    ubicacion_id bigint NOT NULL,
    detalle character varying(255),
    fecha date NOT NULL,
    registrado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    color character varying(40),
    talla character varying(20),
    recepcion_id bigint,
    signo smallint DEFAULT '1'::smallint NOT NULL,
    estado character varying(255) DEFAULT 'Aplicado'::character varying NOT NULL,
    motivo character varying(255),
    revierte_id bigint,
    decidido_por bigint,
    decidido_at timestamp(0) without time zone,
    motivo_rechazo character varying(300),
    CONSTRAINT almacen_movimientos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Aplicado'::character varying, 'Por aprobar'::character varying, 'Rechazado'::character varying])::text[]))),
    CONSTRAINT almacen_movimientos_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Ingreso'::character varying, 'Salida a despacho'::character varying, 'Ajuste'::character varying, 'Reverso'::character varying])::text[])))
);

COMMENT ON COLUMN public.almacen_movimientos.color IS 'P-54: variante';

COMMENT ON COLUMN public.almacen_movimientos.recepcion_id IS 'P-54: lote';

COMMENT ON COLUMN public.almacen_movimientos.signo IS '+1 entra, −1 sale';

COMMENT ON COLUMN public.almacen_movimientos.estado IS 'Ajustes y reversos esperan la aprobación; solo los aplicados cuentan en el saldo';

COMMENT ON COLUMN public.almacen_movimientos.motivo IS 'Ajustes y reversos';

COMMENT ON COLUMN public.almacen_movimientos.revierte_id IS 'Movimiento que este reverso anula';

CREATE SEQUENCE public.almacen_movimientos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.almacen_movimientos_id_seq OWNED BY public.almacen_movimientos.id;

CREATE TABLE public.anticipos (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    comprador_id bigint NOT NULL,
    orden_id bigint,
    orden_sugerida_id bigint,
    monto numeric(12,2) NOT NULL,
    moneda character(3) DEFAULT 'USD'::bpchar NOT NULL,
    referencia character varying(120) NOT NULL,
    fecha_pago date NOT NULL,
    comprobante_ruta character varying(255),
    comprobante_mime character varying(100),
    comprobante_nombre character varying(200),
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    monto_reembolsado numeric(14,2),
    referencia_clave character varying(120),
    motivo_observacion character varying(300),
    verificado_por bigint,
    verificado_at timestamp(0) without time zone,
    confirmado_por bigint,
    confirmado_at timestamp(0) without time zone,
    vinculado_por bigint,
    vinculado_at timestamp(0) without time zone,
    CONSTRAINT anticipos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'En verificación'::character varying, 'Observado'::character varying, 'Confirmado'::character varying, 'Comprometido'::character varying, 'Aplicado'::character varying, 'Reembolsado'::character varying, 'Cerrado'::character varying])::text[])))
);

COMMENT ON COLUMN public.anticipos.comprobante_ruta IS 'Disco privado';

COMMENT ON COLUMN public.anticipos.monto_reembolsado IS 'P-58: puede ser menor al anticipo';

COMMENT ON COLUMN public.anticipos.referencia_clave IS 'Número de operación sin signos ni espacios';

CREATE SEQUENCE public.anticipos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.anticipos_id_seq OWNED BY public.anticipos.id;

CREATE TABLE public.bitacora (
    id bigint NOT NULL,
    fecha timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    user_id bigint,
    usuario character varying(160) NOT NULL,
    accion character varying(500) NOT NULL,
    modulo character varying(60) NOT NULL,
    entidad_tipo character varying(60),
    entidad_id bigint,
    ip character varying(45)
);

COMMENT ON COLUMN public.bitacora.usuario IS 'Nombre del usuario al momento del evento';

CREATE SEQUENCE public.bitacora_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bitacora_id_seq OWNED BY public.bitacora.id;

CREATE TABLE public.calificaciones (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    estrellas smallint NOT NULL,
    comentario character varying(1000),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.calificaciones.estrellas IS '1 a 5';

CREATE SEQUENCE public.calificaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.calificaciones_id_seq OWNED BY public.calificaciones.id;

CREATE TABLE public.canjes (
    id bigint NOT NULL,
    empresa_type character varying(255) NOT NULL,
    empresa_id bigint NOT NULL,
    premio_id bigint NOT NULL,
    premio_nombre character varying(120) NOT NULL,
    puntos integer NOT NULL,
    estado character varying(255) DEFAULT 'Aplicado'::character varying NOT NULL,
    vigente_hasta date,
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT canjes_estado_check CHECK (((estado)::text = ANY ((ARRAY['Aplicado'::character varying, 'Vencido'::character varying])::text[])))
);

COMMENT ON COLUMN public.canjes.premio_nombre IS 'Nombre al momento del canje';

CREATE SEQUENCE public.canjes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.canjes_id_seq OWNED BY public.canjes.id;

CREATE TABLE public.carrito_items (
    id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    producto_id bigint NOT NULL,
    cantidad integer NOT NULL,
    variantes json,
    indicaciones character varying(1000),
    solicita_muestra boolean DEFAULT false NOT NULL,
    agregado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.carrito_items.variantes IS 'Cantidades por color y talla';

CREATE SEQUENCE public.carrito_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.carrito_items_id_seq OWNED BY public.carrito_items.id;

CREATE TABLE public.caso_mensajes (
    id bigint NOT NULL,
    caso_id bigint NOT NULL,
    user_id bigint,
    parte character varying(255) NOT NULL,
    texto text NOT NULL,
    adjunto_ruta character varying(255),
    adjunto_mime character varying(100),
    adjunto_nombre character varying(200),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT caso_mensajes_parte_check CHECK (((parte)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying, 'jcb'::character varying])::text[])))
);

COMMENT ON COLUMN public.caso_mensajes.adjunto_ruta IS 'Archivo privado (evidencia)';

CREATE SEQUENCE public.caso_mensajes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.caso_mensajes_id_seq OWNED BY public.caso_mensajes.id;

CREATE TABLE public.casos (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    tipo character varying(255) NOT NULL,
    orden_id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    abierto_por character varying(255) NOT NULL,
    user_id bigint,
    motivo text NOT NULL,
    area_rol_id bigint,
    plazo_at date NOT NULL,
    estado character varying(255) DEFAULT 'Abierto'::character varying NOT NULL,
    fabricante_acepta boolean,
    fabricante_respuesta_at timestamp(0) without time zone,
    resolucion text,
    resuelto_por bigint,
    resuelto_at timestamp(0) without time zone,
    monto_reembolso numeric(14,2),
    incidencia_id bigint,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    asunto character varying(40),
    prioridad character varying(255) DEFAULT 'Media'::character varying NOT NULL,
    cantidad_afectada integer,
    CONSTRAINT casos_abierto_por_check CHECK (((abierto_por)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying, 'jcb'::character varying])::text[]))),
    CONSTRAINT casos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Abierto'::character varying, 'En análisis'::character varying, 'Resuelto'::character varying, 'Rechazado'::character varying])::text[]))),
    CONSTRAINT casos_prioridad_check CHECK (((prioridad)::text = ANY ((ARRAY['Baja'::character varying, 'Media'::character varying, 'Alta'::character varying])::text[]))),
    CONSTRAINT casos_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Reclamo'::character varying, 'Devolución'::character varying, 'Cancelación'::character varying])::text[])))
);

COMMENT ON COLUMN public.casos.codigo IS 'RC-0001';

COMMENT ON COLUMN public.casos.plazo_at IS 'Fecha límite de respuesta (días hábiles, P-60)';

COMMENT ON COLUMN public.casos.fabricante_acepta IS 'P-58: cancelación con producción iniciada';

COMMENT ON COLUMN public.casos.monto_reembolso IS 'P-58: reembolso del anticipo al cancelar';

COMMENT ON COLUMN public.casos.incidencia_id IS 'Incidencia de Fase 1 de la que proviene';

COMMENT ON COLUMN public.casos.asunto IS 'Sobre qué es el caso: calidad, cantidad, demora...';

CREATE SEQUENCE public.casos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.casos_id_seq OWNED BY public.casos.id;

CREATE TABLE public.categorias (
    id bigint NOT NULL,
    nombre character varying(60) NOT NULL COLLATE public.sin_mayusculas,
    activa boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.categorias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.categorias_id_seq OWNED BY public.categorias.id;

CREATE TABLE public.chat_apelaciones (
    id bigint NOT NULL,
    mensaje_id bigint NOT NULL,
    motivo character varying(500) NOT NULL,
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    resuelta_por bigint,
    resuelta_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT chat_apelaciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Aceptada'::character varying, 'Rechazada'::character varying])::text[])))
);

CREATE SEQUENCE public.chat_apelaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.chat_apelaciones_id_seq OWNED BY public.chat_apelaciones.id;

CREATE TABLE public.chat_hilos (
    id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    referencia_tipo character varying(255) DEFAULT 'consulta'::character varying NOT NULL,
    referencia_id bigint,
    referencia character varying(30) NOT NULL,
    ultimo_mensaje_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT chat_hilos_referencia_tipo_check CHECK (((referencia_tipo)::text = ANY ((ARRAY['consulta'::character varying, 'cotizacion'::character varying, 'orden'::character varying])::text[])))
);

COMMENT ON COLUMN public.chat_hilos.referencia IS 'Texto visible: Consulta, CT-0001, OC-2612-001';

CREATE SEQUENCE public.chat_hilos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.chat_hilos_id_seq OWNED BY public.chat_hilos.id;

CREATE TABLE public.chat_mensajes (
    id bigint NOT NULL,
    hilo_id bigint NOT NULL,
    emisor character varying(255) NOT NULL,
    user_id bigint,
    texto text NOT NULL,
    texto_publicado text,
    estado character varying(255) DEFAULT 'Publicado'::character varying NOT NULL,
    motivo character varying(80),
    revisado_por bigint,
    revisado_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT chat_mensajes_emisor_check CHECK (((emisor)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying])::text[]))),
    CONSTRAINT chat_mensajes_estado_check CHECK (((estado)::text = ANY ((ARRAY['Publicado'::character varying, 'Pendiente'::character varying, 'Aprobado'::character varying, 'Bloqueado'::character varying])::text[])))
);

COMMENT ON COLUMN public.chat_mensajes.texto IS 'Texto original escrito';

COMMENT ON COLUMN public.chat_mensajes.texto_publicado IS 'Texto que ve la contraparte (con datos ocultos si se aprobó)';

COMMENT ON COLUMN public.chat_mensajes.motivo IS 'Motivo de la retención';

CREATE SEQUENCE public.chat_mensajes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.chat_mensajes_id_seq OWNED BY public.chat_mensajes.id;

CREATE TABLE public.cobros (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    empresa_type character varying(255) NOT NULL,
    empresa_id bigint NOT NULL,
    concepto character varying(255) NOT NULL,
    plan_id bigint,
    plan_actual_id bigint,
    meses smallint,
    precio numeric(10,2) NOT NULL,
    cupon_id bigint,
    descuento numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    monto numeric(10,2) NOT NULL,
    moneda character(3) DEFAULT 'USD'::bpchar NOT NULL,
    tipo_cambio numeric(8,4),
    monto_moneda numeric(12,2) NOT NULL,
    medio character varying(255) DEFAULT 'transferencia'::character varying NOT NULL,
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    referencia character varying(120),
    fecha_pago date,
    comprobante_ruta character varying(255),
    comprobante_mime character varying(100),
    comprobante_nombre character varying(200),
    pasarela_id character varying(120),
    nota character varying(255),
    vigente_desde date,
    vigente_hasta date,
    solicitado_por bigint,
    resuelto_por bigint,
    resuelto_at timestamp(0) without time zone,
    solicitud_plan_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT cobros_concepto_check CHECK (((concepto)::text = ANY ((ARRAY['membresia'::character varying, 'publicidad'::character varying])::text[]))),
    CONSTRAINT cobros_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Aprobado'::character varying, 'Rechazado'::character varying, 'Anulado'::character varying])::text[]))),
    CONSTRAINT cobros_medio_check CHECK (((medio)::text = ANY ((ARRAY['transferencia'::character varying, 'tarjeta'::character varying])::text[])))
);

COMMENT ON COLUMN public.cobros.codigo IS 'CB-0001';

COMMENT ON COLUMN public.cobros.plan_id IS 'Plan pagado (membresía)';

COMMENT ON COLUMN public.cobros.plan_actual_id IS 'Plan que tenía al pedirlo';

COMMENT ON COLUMN public.cobros.precio IS 'US$ sin impuesto: precio × meses o precio por día × días';

COMMENT ON COLUMN public.cobros.monto IS 'US$ a pagar';

COMMENT ON COLUMN public.cobros.moneda IS 'USD o PEN';

COMMENT ON COLUMN public.cobros.tipo_cambio IS 'Usado si se paga en soles';

COMMENT ON COLUMN public.cobros.monto_moneda IS 'Monto en la moneda de pago';

COMMENT ON COLUMN public.cobros.comprobante_ruta IS 'Disco privado';

COMMENT ON COLUMN public.cobros.pasarela_id IS 'Reservado para la pasarela (P-43)';

COMMENT ON COLUMN public.cobros.nota IS 'Motivo del rechazo';

COMMENT ON COLUMN public.cobros.vigente_desde IS 'Membresía: periodo que cubrió al aprobarse';

COMMENT ON COLUMN public.cobros.solicitud_plan_id IS 'Copia de una solicitud de la Fase 1';

CREATE SEQUENCE public.cobros_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cobros_id_seq OWNED BY public.cobros.id;

CREATE TABLE public.compradores (
    id bigint NOT NULL,
    razon_social character varying(160) NOT NULL,
    rif character varying(30) NOT NULL,
    pais character varying(60) NOT NULL,
    ciudad character varying(80) NOT NULL,
    contacto character varying(120) NOT NULL,
    correo character varying(160),
    telefono character varying(40),
    plan_id bigint NOT NULL,
    plan_base_id bigint,
    premio_hasta date,
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    fecha_alta date NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    codigo_referido character varying(12) COLLATE public.sin_mayusculas,
    plan_hasta date,
    contacto_cargo character varying(80),
    contacto_nombres character varying(80),
    contacto_apellidos character varying(80),
    contacto_pais character varying(40),
    contacto_tipo_documento character varying(30),
    contacto_documento character varying(30),
    rubro character varying(120),
    direccion character varying(200),
    CONSTRAINT compradores_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Activo'::character varying, 'Suspendido'::character varying])::text[])))
);

COMMENT ON COLUMN public.compradores.rif IS 'RIF u otro identificador fiscal';

COMMENT ON COLUMN public.compradores.codigo_referido IS 'Código propio para recomendar';

COMMENT ON COLUMN public.compradores.plan_hasta IS 'Vence el plan pagado; nulo = no vence';

CREATE SEQUENCE public.compradores_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.compradores_id_seq OWNED BY public.compradores.id;

CREATE TABLE public.comunicados (
    id bigint NOT NULL,
    audiencia character varying(255) NOT NULL,
    titulo character varying(160) NOT NULL,
    mensaje text NOT NULL,
    cuentas integer DEFAULT 0 NOT NULL,
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT comunicados_audiencia_check CHECK (((audiencia)::text = ANY ((ARRAY['Todos'::character varying, 'Compradores'::character varying, 'Fabricantes'::character varying])::text[])))
);

COMMENT ON COLUMN public.comunicados.cuentas IS 'Empresas activas que lo recibieron';

CREATE SEQUENCE public.comunicados_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.comunicados_id_seq OWNED BY public.comunicados.id;

CREATE TABLE public.configuracion (
    id bigint NOT NULL,
    clave character varying(60) NOT NULL,
    valor character varying(255) NOT NULL,
    tipo character varying(255) NOT NULL,
    grupo character varying(60) NOT NULL,
    etiqueta character varying(160) NOT NULL,
    descripcion character varying(255),
    minimo numeric(12,4),
    maximo numeric(12,4),
    orden smallint DEFAULT '0'::smallint NOT NULL,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    pantalla character varying(40) DEFAULT 'configuracion'::character varying NOT NULL,
    CONSTRAINT configuracion_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['entero'::character varying, 'decimal'::character varying, 'booleano'::character varying, 'texto'::character varying])::text[])))
);

COMMENT ON COLUMN public.configuracion.pantalla IS 'Pantalla donde se edita el parámetro';

CREATE SEQUENCE public.configuracion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracion_id_seq OWNED BY public.configuracion.id;

CREATE TABLE public.conocimiento (
    id bigint NOT NULL,
    pregunta character varying(200) NOT NULL,
    palabras_clave character varying(500) NOT NULL,
    respuesta text NOT NULL,
    aplica_a character varying(255) DEFAULT 'ambos'::character varying NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT conocimiento_aplica_a_check CHECK (((aplica_a)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying, 'ambos'::character varying])::text[])))
);

COMMENT ON COLUMN public.conocimiento.pregunta IS 'Título que ve el usuario';

COMMENT ON COLUMN public.conocimiento.palabras_clave IS 'Separadas por espacio o coma, sin tildes';

COMMENT ON COLUMN public.conocimiento.respuesta IS 'Admite {videos}: límites de video de los planes';

CREATE SEQUENCE public.conocimiento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.conocimiento_id_seq OWNED BY public.conocimiento.id;

CREATE TABLE public.consentimientos (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    documento character varying(255) NOT NULL,
    version character varying(20) NOT NULL,
    aceptado_at timestamp(0) without time zone NOT NULL,
    ip character varying(45),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT consentimientos_documento_check CHECK (((documento)::text = ANY ((ARRAY['terminos'::character varying, 'privacidad'::character varying, 'whatsapp'::character varying, 'veracidad'::character varying])::text[])))
);

CREATE SEQUENCE public.consentimientos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.consentimientos_id_seq OWNED BY public.consentimientos.id;

CREATE TABLE public.consolidado_orden (
    id bigint NOT NULL,
    consolidado_id bigint NOT NULL,
    orden_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.consolidado_orden.orden_id IS 'Una orden viaja en un solo consolidado';

CREATE SEQUENCE public.consolidado_orden_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.consolidado_orden_id_seq OWNED BY public.consolidado_orden.id;

CREATE TABLE public.consolidado_tramos (
    id bigint NOT NULL,
    consolidado_id bigint NOT NULL,
    indice smallint NOT NULL,
    nombre character varying(120) NOT NULL,
    fecha date NOT NULL,
    nota character varying(300),
    registrado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.consolidado_tramos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.consolidado_tramos_id_seq OWNED BY public.consolidado_tramos.id;

CREATE TABLE public.consolidados (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    via character varying(255) NOT NULL,
    destino character varying(160) NOT NULL,
    bultos integer,
    peso_kg numeric(10,2),
    volumen_m3 numeric(8,2),
    transportista character varying(160),
    guia character varying(80),
    estado character varying(255) DEFAULT 'En preparación'::character varying NOT NULL,
    tramos json NOT NULL,
    tramo_actual smallint DEFAULT '0'::smallint NOT NULL,
    observaciones character varying(1000),
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT consolidados_estado_check CHECK (((estado)::text = ANY ((ARRAY['En preparación'::character varying, 'En tránsito'::character varying, 'Entregado'::character varying])::text[]))),
    CONSTRAINT consolidados_via_check CHECK (((via)::text = ANY ((ARRAY['Aérea'::character varying, 'Marítima'::character varying, 'Terrestre'::character varying])::text[])))
);

COMMENT ON COLUMN public.consolidados.codigo IS 'C-0001';

COMMENT ON COLUMN public.consolidados.destino IS 'Ciudad de los compradores (P-55)';

COMMENT ON COLUMN public.consolidados.guia IS 'Guía aérea, conocimiento de embarque o guía terrestre';

COMMENT ON COLUMN public.consolidados.tramos IS 'Tramos de la vía al crearlo; el último es «Entregado al comprador»';

COMMENT ON COLUMN public.consolidados.tramo_actual IS 'Índice en tramos';

CREATE SEQUENCE public.consolidados_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.consolidados_id_seq OWNED BY public.consolidados.id;

CREATE TABLE public.consultas_asistente (
    id bigint NOT NULL,
    user_id bigint,
    empresa_type character varying(255),
    empresa_id bigint,
    pregunta character varying(500) NOT NULL,
    conocimiento_id bigint,
    util boolean,
    ticket_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.consultas_asistente.conocimiento_id IS 'Respuesta dada; nulo = sin respuesta';

COMMENT ON COLUMN public.consultas_asistente.util IS '¿Te sirvió?';

COMMENT ON COLUMN public.consultas_asistente.ticket_id IS 'Derivada a un asesor';

CREATE SEQUENCE public.consultas_asistente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.consultas_asistente_id_seq OWNED BY public.consultas_asistente.id;

CREATE TABLE public.contraofertas (
    id bigint NOT NULL,
    cotizacion_id bigint NOT NULL,
    precio numeric(10,2) NOT NULL,
    comentario character varying(255),
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    resuelta_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    precio_incluye_impuesto boolean DEFAULT false NOT NULL,
    CONSTRAINT contraofertas_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Aceptada'::character varying, 'Rechazada'::character varying])::text[])))
);

COMMENT ON COLUMN public.contraofertas.precio_incluye_impuesto IS 'Regla 7: el precio incluye impuesto';

CREATE SEQUENCE public.contraofertas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contraofertas_id_seq OWNED BY public.contraofertas.id;

CREATE TABLE public.contrataciones_publicidad (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    espacio_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    categoria_id bigint,
    desde date NOT NULL,
    hasta date NOT NULL,
    dias smallint NOT NULL,
    precio_dia numeric(10,2) NOT NULL,
    cobro_id bigint,
    estado character varying(255) DEFAULT 'Solicitado'::character varying NOT NULL,
    orden smallint,
    nota character varying(255),
    solicitado_por bigint,
    resuelto_por bigint,
    resuelto_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT contrataciones_publicidad_estado_check CHECK (((estado)::text = ANY ((ARRAY['Solicitado'::character varying, 'Aprobado'::character varying, 'Activo'::character varying, 'Vencido'::character varying, 'Rechazado'::character varying, 'Cancelado'::character varying])::text[])))
);

COMMENT ON COLUMN public.contrataciones_publicidad.codigo IS 'PB-0001';

COMMENT ON COLUMN public.contrataciones_publicidad.categoria_id IS 'Solo en el destacado por categoría';

COMMENT ON COLUMN public.contrataciones_publicidad.orden IS 'Lo fija JCB; nulo = rota';

CREATE SEQUENCE public.contrataciones_publicidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contrataciones_publicidad_id_seq OWNED BY public.contrataciones_publicidad.id;

CREATE TABLE public.cotizacion_escalas (
    id bigint NOT NULL,
    cotizacion_id bigint NOT NULL,
    desde_cantidad integer NOT NULL,
    precio numeric(10,2) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    precio_incluye_impuesto boolean DEFAULT false NOT NULL
);

COMMENT ON COLUMN public.cotizacion_escalas.precio_incluye_impuesto IS 'Regla 7: el precio incluye impuesto';

CREATE SEQUENCE public.cotizacion_escalas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cotizacion_escalas_id_seq OWNED BY public.cotizacion_escalas.id;

CREATE TABLE public.cotizacion_variantes (
    id bigint NOT NULL,
    cotizacion_id bigint NOT NULL,
    color character varying(40) NOT NULL,
    talla character varying(20) NOT NULL,
    cantidad integer NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.cotizacion_variantes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cotizacion_variantes_id_seq OWNED BY public.cotizacion_variantes.id;

CREATE TABLE public.cotizaciones (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    comprador_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    producto_id bigint NOT NULL,
    cantidad integer NOT NULL,
    indicaciones text,
    solicita_muestra boolean DEFAULT false NOT NULL,
    incoterm character varying(255),
    fecha_requerida date,
    especificaciones text,
    estado character varying(255) DEFAULT 'Solicitada'::character varying NOT NULL,
    precio_unitario numeric(10,2),
    precio_incluye_impuesto boolean DEFAULT false NOT NULL,
    plazo_dias smallint,
    validez_dias smallint,
    vence_el date,
    condicion_pago character varying(60),
    respondida_at timestamp(0) without time zone,
    resuelta_at timestamp(0) without time zone,
    solicitada_por bigint,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    orden_origen_id bigint,
    motivo_anulacion character varying(500),
    anulada_por bigint,
    CONSTRAINT cotizaciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['Solicitada'::character varying, 'Respondida'::character varying, 'Aceptada'::character varying, 'Rechazada'::character varying, 'Vencida'::character varying, 'Anulada'::character varying])::text[]))),
    CONSTRAINT cotizaciones_incoterm_check CHECK (((incoterm)::text = ANY ((ARRAY['Puesto en almacén JCB Lima'::character varying, 'FOB Callao'::character varying, 'CIF La Guaira'::character varying])::text[])))
);

COMMENT ON COLUMN public.cotizaciones.resuelta_at IS 'Aceptada, rechazada o vencida';

CREATE SEQUENCE public.cotizaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cotizaciones_id_seq OWNED BY public.cotizaciones.id;

CREATE TABLE public.cupones (
    id bigint NOT NULL,
    codigo character varying(30) NOT NULL COLLATE public.sin_mayusculas,
    descripcion character varying(160) NOT NULL,
    porcentaje numeric(5,2) NOT NULL,
    desde date,
    hasta date,
    usos_maximos integer,
    aplica_a character varying(255) DEFAULT 'ambos'::character varying NOT NULL,
    todos_los_cobros boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT cupones_aplica_a_check CHECK (((aplica_a)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying, 'ambos'::character varying])::text[])))
);

COMMENT ON COLUMN public.cupones.codigo IS 'En mayúsculas';

COMMENT ON COLUMN public.cupones.usos_maximos IS 'Empresas distintas; nulo = sin límite';

COMMENT ON COLUMN public.cupones.todos_los_cobros IS 'La misma empresa lo puede usar en cada pago';

CREATE SEQUENCE public.cupones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cupones_id_seq OWNED BY public.cupones.id;

CREATE TABLE public.direcciones_entrega (
    id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    nombre character varying(120) NOT NULL,
    direccion character varying(255),
    principal boolean DEFAULT false NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.direcciones_entrega.direccion IS 'Dirección y ciudad';

CREATE SEQUENCE public.direcciones_entrega_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.direcciones_entrega_id_seq OWNED BY public.direcciones_entrega.id;

CREATE TABLE public.dispositivos (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    token_acceso_id bigint NOT NULL,
    token_push character varying(255) NOT NULL,
    plataforma character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT dispositivos_plataforma_check CHECK (((plataforma)::text = ANY ((ARRAY['android'::character varying, 'ios'::character varying])::text[])))
);

COMMENT ON COLUMN public.dispositivos.token_acceso_id IS 'Sesión de la app: al cerrarla deja de recibir avisos';

COMMENT ON COLUMN public.dispositivos.token_push IS 'Token de Firebase del teléfono';

CREATE SEQUENCE public.dispositivos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.dispositivos_id_seq OWNED BY public.dispositivos.id;

CREATE TABLE public.documentos_exportacion (
    id bigint NOT NULL,
    consolidado_id bigint NOT NULL,
    tipo character varying(255) NOT NULL,
    numero character varying(80),
    fecha date,
    ruta character varying(255) NOT NULL,
    mime character varying(100) NOT NULL,
    nombre character varying(200) NOT NULL,
    subido_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT documentos_exportacion_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['factura_exportacion'::character varying, 'guia_nacional'::character varying, 'guia_internacional'::character varying, 'certificado_origen'::character varying])::text[])))
);

COMMENT ON COLUMN public.documentos_exportacion.ruta IS 'Disco privado';

CREATE SEQUENCE public.documentos_exportacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.documentos_exportacion_id_seq OWNED BY public.documentos_exportacion.id;

CREATE TABLE public.empresa_documentos (
    id bigint NOT NULL,
    documentable_type character varying(255) NOT NULL,
    documentable_id bigint NOT NULL,
    tipo_documento_id bigint NOT NULL,
    ruta character varying(255) NOT NULL,
    nombre_original character varying(200) NOT NULL,
    mime character varying(100) NOT NULL,
    tamano integer NOT NULL,
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    verificado_por bigint,
    verificado_at timestamp(0) without time zone,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT empresa_documentos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Verificado'::character varying])::text[])))
);

COMMENT ON COLUMN public.empresa_documentos.ruta IS 'Ruta en el disco privado';

COMMENT ON COLUMN public.empresa_documentos.tamano IS 'Bytes';

CREATE SEQUENCE public.empresa_documentos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.empresa_documentos_id_seq OWNED BY public.empresa_documentos.id;

CREATE TABLE public.enlaces_pago (
    id bigint NOT NULL,
    token_hash character(64) NOT NULL,
    empresa_type character varying(40) NOT NULL,
    empresa_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    meses smallint NOT NULL,
    expira_at timestamp(0) without time zone,
    usado_at timestamp(0) without time zone,
    anulado_at timestamp(0) without time zone,
    cobro_id bigint,
    creado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.enlaces_pago_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.enlaces_pago_id_seq OWNED BY public.enlaces_pago.id;

CREATE TABLE public.envios (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    bultos integer,
    peso_kg numeric(10,2),
    dimensiones character varying(60),
    observaciones character varying(1000),
    foto_ruta character varying(255),
    foto_mime character varying(100),
    consignatario character varying(160),
    destino character varying(160),
    ruta character varying(200),
    via character varying(255),
    transportista character varying(160),
    guia character varying(80),
    fecha_salida date,
    fecha_entrega date,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT envios_via_check CHECK (((via)::text = ANY ((ARRAY['Aérea'::character varying, 'Marítima'::character varying, 'Terrestre'::character varying])::text[])))
);

COMMENT ON COLUMN public.envios.foto_ruta IS 'Disco privado';

COMMENT ON COLUMN public.envios.fecha_entrega IS 'Marca el hito 6 (P-20)';

CREATE SEQUENCE public.envios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.envios_id_seq OWNED BY public.envios.id;

CREATE TABLE public.espacios_publicidad (
    id bigint NOT NULL,
    ubicacion character varying(255) NOT NULL,
    nombre character varying(120) NOT NULL,
    descripcion character varying(255),
    cupos smallint NOT NULL,
    precio_dia numeric(10,2) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT espacios_publicidad_ubicacion_check CHECK (((ubicacion)::text = ANY ((ARRAY['banner'::character varying, 'categoria'::character varying, 'busqueda'::character varying])::text[])))
);

COMMENT ON COLUMN public.espacios_publicidad.cupos IS 'Marcas a la vez (por categoría, si es por categoría)';

COMMENT ON COLUMN public.espacios_publicidad.precio_dia IS 'US$ sin impuesto';

CREATE SEQUENCE public.espacios_publicidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.espacios_publicidad_id_seq OWNED BY public.espacios_publicidad.id;

CREATE TABLE public.evaluacion_criterios (
    id bigint NOT NULL,
    clave character varying(40) NOT NULL,
    nombre character varying(120) NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.evaluacion_criterios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.evaluacion_criterios_id_seq OWNED BY public.evaluacion_criterios.id;

CREATE TABLE public.fabricante_evaluaciones (
    id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    criterio_id bigint NOT NULL,
    puntaje smallint NOT NULL,
    evaluado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.fabricante_evaluaciones.puntaje IS '1 a 5';

CREATE SEQUENCE public.fabricante_evaluaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fabricante_evaluaciones_id_seq OWNED BY public.fabricante_evaluaciones.id;

CREATE TABLE public.fabricantes (
    id bigint NOT NULL,
    razon_social character varying(160) NOT NULL,
    ruc character varying(20),
    rubro character varying(120) NOT NULL,
    punto_produccion character varying(200),
    ciudad character varying(80),
    contacto character varying(120),
    correo character varying(160),
    telefono character varying(40),
    plan_id bigint NOT NULL,
    plan_base_id bigint,
    premio_hasta date,
    estado character varying(255) DEFAULT 'En revisión'::character varying NOT NULL,
    fecha_alta date NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    codigo_referido character varying(12) COLLATE public.sin_mayusculas,
    plan_hasta date,
    contacto_cargo character varying(80),
    banco character varying(80),
    cuenta_titular character varying(160),
    cuenta_numero character varying(30),
    cuenta_cci character varying(20),
    cuenta_detracciones character varying(20),
    cuenta_moneda character varying(255),
    contacto_nombres character varying(80),
    contacto_apellidos character varying(80),
    contacto_pais character varying(40),
    contacto_tipo_documento character varying(30),
    contacto_documento character varying(30),
    CONSTRAINT fabricantes_cuenta_moneda_check CHECK (((cuenta_moneda)::text = ANY ((ARRAY['PEN'::character varying, 'USD'::character varying])::text[]))),
    CONSTRAINT fabricantes_estado_check CHECK (((estado)::text = ANY ((ARRAY['Invitado'::character varying, 'En revisión'::character varying, 'Aprobado'::character varying, 'Suspendido'::character varying, 'Rechazado'::character varying])::text[])))
);

COMMENT ON COLUMN public.fabricantes.codigo_referido IS 'Código propio para recomendar';

COMMENT ON COLUMN public.fabricantes.plan_hasta IS 'Vence el plan pagado; nulo = no vence';

CREATE SEQUENCE public.fabricantes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fabricantes_id_seq OWNED BY public.fabricantes.id;

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.favoritos (
    id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    producto_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.favoritos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.favoritos_id_seq OWNED BY public.favoritos.id;

CREATE TABLE public.feriados (
    id bigint NOT NULL,
    fecha date NOT NULL,
    descripcion character varying(120) NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.feriados_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.feriados_id_seq OWNED BY public.feriados.id;

CREATE TABLE public.incidencias (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    descripcion character varying(1000) NOT NULL,
    reportada_por character varying(255) NOT NULL,
    user_id bigint,
    estado character varying(255) DEFAULT 'Abierta'::character varying NOT NULL,
    respuesta_fabricante character varying(1000),
    resolucion character varying(1000),
    resuelta_por bigint,
    resuelta_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT incidencias_estado_check CHECK (((estado)::text = ANY ((ARRAY['Abierta'::character varying, 'Resuelta'::character varying])::text[]))),
    CONSTRAINT incidencias_reportada_por_check CHECK (((reportada_por)::text = ANY ((ARRAY['Comprador'::character varying, 'JCB'::character varying])::text[])))
);

CREATE SEQUENCE public.incidencias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.incidencias_id_seq OWNED BY public.incidencias.id;

CREATE TABLE public.inspeccion_puntos (
    id bigint NOT NULL,
    inspeccion_id bigint NOT NULL,
    punto_control_id bigint,
    nombre character varying(80) NOT NULL,
    conforme boolean NOT NULL,
    nota character varying(300),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.inspeccion_puntos.nombre IS 'Nombre del punto al momento de inspeccionar';

CREATE SEQUENCE public.inspeccion_puntos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inspeccion_puntos_id_seq OWNED BY public.inspeccion_puntos.id;

CREATE TABLE public.inspecciones (
    id bigint NOT NULL,
    recepcion_id bigint NOT NULL,
    orden_id bigint NOT NULL,
    unidades_esperadas integer NOT NULL,
    unidades_recibidas integer NOT NULL,
    diferencia integer NOT NULL,
    estado character varying(255) NOT NULL,
    responsable_id bigint,
    ajuste_fabricante_id bigint,
    caso_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT inspecciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['Conforme'::character varying, 'Con observaciones'::character varying])::text[])))
);

COMMENT ON COLUMN public.inspecciones.unidades_esperadas IS 'Cantidad de la orden';

COMMENT ON COLUMN public.inspecciones.diferencia IS 'Recibidas − esperadas (negativo = faltan)';

COMMENT ON COLUMN public.inspecciones.ajuste_fabricante_id IS 'P-53: ajuste sugerido al saldo del fabricante';

COMMENT ON COLUMN public.inspecciones.caso_id IS 'P-53: caso abierto por la inspección';

CREATE SEQUENCE public.inspecciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inspecciones_id_seq OWNED BY public.inspecciones.id;

CREATE TABLE public.invitaciones (
    id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    correo character varying(160) NOT NULL,
    token_hash character varying(64) NOT NULL,
    vence_at timestamp(0) without time zone NOT NULL,
    usada_at timestamp(0) without time zone,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.invitaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.invitaciones_id_seq OWNED BY public.invitaciones.id;

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.mensajes_whatsapp (
    id bigint NOT NULL,
    user_id bigint,
    telefono character varying(20) NOT NULL,
    evento character varying(60),
    texto character varying(1200) NOT NULL,
    estado character varying(255) NOT NULL,
    error character varying(500),
    id_meta character varying(120),
    prueba boolean DEFAULT false NOT NULL,
    enviado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT mensajes_whatsapp_estado_check CHECK (((estado)::text = ANY ((ARRAY['Simulado'::character varying, 'Enviado'::character varying, 'Fallido'::character varying])::text[])))
);

COMMENT ON COLUMN public.mensajes_whatsapp.user_id IS 'Nulo = mensaje de prueba de JCB';

COMMENT ON COLUMN public.mensajes_whatsapp.prueba IS 'Enviado desde «Enviar mensaje de prueba»';

CREATE SEQUENCE public.mensajes_whatsapp_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.mensajes_whatsapp_id_seq OWNED BY public.mensajes_whatsapp.id;

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.modulos (
    id bigint NOT NULL,
    clave character varying(60) NOT NULL,
    nombre character varying(120) NOT NULL,
    ruta character varying(120) NOT NULL,
    icono character varying(60) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.modulos.ruta IS 'Ruta del frontend';

COMMENT ON COLUMN public.modulos.icono IS 'Nombre del icono lucide-react';

CREATE SEQUENCE public.modulos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.modulos_id_seq OWNED BY public.modulos.id;

CREATE TABLE public.muestras (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    cotizacion_id bigint NOT NULL,
    estado character varying(255) DEFAULT 'Solicitada'::character varying NOT NULL,
    guia character varying(120),
    enviada_at timestamp(0) without time zone,
    recibida_at timestamp(0) without time zone,
    resuelta_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT muestras_estado_check CHECK (((estado)::text = ANY ((ARRAY['Solicitada'::character varying, 'Enviada'::character varying, 'Recibida'::character varying, 'Aprobada'::character varying, 'Rechazada'::character varying])::text[])))
);

COMMENT ON COLUMN public.muestras.guia IS 'Courier y guía de seguimiento';

CREATE SEQUENCE public.muestras_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.muestras_id_seq OWNED BY public.muestras.id;

CREATE TABLE public.notificaciones (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    evento character varying(60),
    texto character varying(500) NOT NULL,
    enlace character varying(255),
    leida_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.notificaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.notificaciones_id_seq OWNED BY public.notificaciones.id;

CREATE TABLE public.orden_evidencias (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    hito smallint NOT NULL,
    tipo character varying(255) NOT NULL,
    ruta character varying(255) NOT NULL,
    mime character varying(100) NOT NULL,
    nombre_original character varying(200) NOT NULL,
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT orden_evidencias_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['foto'::character varying, 'video'::character varying, 'documento'::character varying])::text[])))
);

COMMENT ON COLUMN public.orden_evidencias.hito IS 'Hito al que corresponde la evidencia';

COMMENT ON COLUMN public.orden_evidencias.ruta IS 'Disco privado';

CREATE SEQUENCE public.orden_evidencias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.orden_evidencias_id_seq OWNED BY public.orden_evidencias.id;

CREATE TABLE public.orden_hitos (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    numero smallint NOT NULL,
    fecha_plan date NOT NULL,
    fecha_real timestamp(0) without time zone,
    registrado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.orden_hitos.numero IS '1 a 6';

CREATE SEQUENCE public.orden_hitos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.orden_hitos_id_seq OWNED BY public.orden_hitos.id;

CREATE TABLE public.orden_terminos (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    parte character varying(255) NOT NULL,
    user_id bigint,
    aceptado_at timestamp(0) without time zone NOT NULL,
    ip character varying(45),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT orden_terminos_parte_check CHECK (((parte)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying])::text[])))
);

CREATE SEQUENCE public.orden_terminos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.orden_terminos_id_seq OWNED BY public.orden_terminos.id;

CREATE TABLE public.ordenes (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    cotizacion_id bigint NOT NULL,
    comprador_id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    producto_id bigint NOT NULL,
    cantidad integer NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    precio_incluye_impuesto boolean DEFAULT false NOT NULL,
    modalidad character varying(255) NOT NULL,
    porcentaje_jcb numeric(5,2) NOT NULL,
    valor_mercaderia numeric(12,2) NOT NULL,
    monto_jcb numeric(12,2) NOT NULL,
    total_comprador numeric(12,2) NOT NULL,
    condicion_pago character varying(60),
    incoterm character varying(40),
    plazo_dias smallint,
    hito_actual smallint DEFAULT '0'::smallint NOT NULL,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    saldo_pagado_at timestamp(0) without time zone,
    saldo_referencia character varying(120),
    horas_incidencia smallint,
    cancelada_at timestamp(0) without time zone,
    saldo_monto numeric(14,2),
    saldo_referencia_clave character varying(120),
    saldo_registrado_at timestamp(0) without time zone,
    saldo_registrado_por bigint,
    saldo_confirmado_por bigint,
    CONSTRAINT ordenes_modalidad_check CHECK (((modalidad)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying])::text[])))
);

COMMENT ON COLUMN public.ordenes.precio_unitario IS 'Precio del fabricante, sin impuesto';

COMMENT ON COLUMN public.ordenes.modalidad IS 'A = Intermediación, B = Trading. Bloqueada.';

COMMENT ON COLUMN public.ordenes.porcentaje_jcb IS 'Comisión (A) o margen (B) congelado al aceptar';

COMMENT ON COLUMN public.ordenes.valor_mercaderia IS 'Cantidad x precio del fabricante';

COMMENT ON COLUMN public.ordenes.monto_jcb IS 'Comisión o margen de JCB';

COMMENT ON COLUMN public.ordenes.total_comprador IS 'Lo que paga el comprador, sin impuesto (P-02)';

COMMENT ON COLUMN public.ordenes.hito_actual IS '0 = Pendiente de anticipo; 1 a 6 = hitos TRADE PROTECT';

COMMENT ON COLUMN public.ordenes.horas_incidencia IS 'Plazo para reportar incidencias, congelado al crear la orden';

COMMENT ON COLUMN public.ordenes.cancelada_at IS 'P-58: orden cancelada (no avanza más)';

COMMENT ON COLUMN public.ordenes.saldo_monto IS 'Monto recibido del saldo';

COMMENT ON COLUMN public.ordenes.saldo_registrado_at IS 'Pago del saldo registrado; cuenta como cobrado desde saldo_pagado_at';

CREATE TABLE public.ordenes_compra_nacionales (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    orden_id bigint NOT NULL,
    monto numeric(14,2) NOT NULL,
    emitida_por bigint,
    emitida_at timestamp(0) without time zone NOT NULL,
    factura_fabricante_numero character varying(40),
    factura_fabricante_ruta character varying(255),
    factura_fabricante_mime character varying(100),
    factura_fabricante_nombre character varying(200),
    propiedad_por bigint,
    propiedad_at timestamp(0) without time zone,
    inventario_por bigint,
    inventario_at timestamp(0) without time zone,
    factura_exportacion_numero character varying(40),
    factura_exportacion_ruta character varying(255),
    factura_exportacion_mime character varying(100),
    factura_exportacion_nombre character varying(200),
    factura_exportacion_por bigint,
    factura_exportacion_at timestamp(0) without time zone,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.ordenes_compra_nacionales.codigo IS 'ON-0001: orden de compra de JCB al fabricante (modalidad B)';

COMMENT ON COLUMN public.ordenes_compra_nacionales.monto IS 'Costo: valor de la mercadería al emitirla';

COMMENT ON COLUMN public.ordenes_compra_nacionales.factura_fabricante_numero IS 'Factura del fabricante a JCB';

COMMENT ON COLUMN public.ordenes_compra_nacionales.propiedad_at IS 'La mercadería pasa a ser de JCB';

COMMENT ON COLUMN public.ordenes_compra_nacionales.factura_exportacion_numero IS 'P-52: emitida en el facturador de JCB';

CREATE SEQUENCE public.ordenes_compra_nacionales_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.ordenes_compra_nacionales_id_seq OWNED BY public.ordenes_compra_nacionales.id;

CREATE SEQUENCE public.ordenes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.ordenes_id_seq OWNED BY public.ordenes.id;

CREATE TABLE public.pagos_fabricante (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    fecha date NOT NULL,
    monto numeric(12,2) NOT NULL,
    referencia character varying(120) NOT NULL,
    concepto character varying(160) NOT NULL,
    comprobante_ruta character varying(255),
    comprobante_mime character varying(100),
    comprobante_nombre character varying(200),
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.pagos_fabricante.referencia IS 'Operación o comprobante';

COMMENT ON COLUMN public.pagos_fabricante.comprobante_ruta IS 'Disco privado';

CREATE SEQUENCE public.pagos_fabricante_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pagos_fabricante_id_seq OWNED BY public.pagos_fabricante.id;

CREATE TABLE public.password_creation_tokens (
    email character varying(255) NOT NULL COLLATE public.sin_mayusculas,
    token character varying(255) NOT NULL,
    created_at timestamp(0) without time zone
);

CREATE TABLE public.password_reset_tokens (
    email character varying(255) NOT NULL COLLATE public.sin_mayusculas,
    token character varying(255) NOT NULL,
    created_at timestamp(0) without time zone
);

CREATE TABLE public.personal_access_tokens (
    id bigint NOT NULL,
    tokenable_type character varying(255) NOT NULL,
    tokenable_id bigint NOT NULL,
    name text NOT NULL,
    token character varying(64) NOT NULL,
    abilities text,
    last_used_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    actividad_at timestamp(0) without time zone,
    ip character varying(45),
    dispositivo character varying(160),
    visto_por bigint
);

CREATE SEQUENCE public.personal_access_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.personal_access_tokens_id_seq OWNED BY public.personal_access_tokens.id;

CREATE TABLE public.planes (
    id bigint NOT NULL,
    tipo character varying(255) NOT NULL,
    nombre character varying(60) NOT NULL,
    precio_mensual numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    precio_incluye_impuesto boolean DEFAULT false NOT NULL,
    moneda character(3) DEFAULT 'USD'::bpchar NOT NULL,
    limite_cotizaciones_mes integer,
    limite_productos integer,
    video_max_segundos integer,
    nivel_recomendacion smallint,
    recomendaciones character varying(40),
    capacidad_mensual integer,
    descripcion character varying(255),
    orden smallint DEFAULT '0'::smallint NOT NULL,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT planes_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying])::text[])))
);

COMMENT ON COLUMN public.planes.limite_cotizaciones_mes IS 'Nulo = sin límite';

COMMENT ON COLUMN public.planes.limite_productos IS 'Nulo = sin límite';

COMMENT ON COLUMN public.planes.nivel_recomendacion IS 'Fabricante: 1 a 3';

COMMENT ON COLUMN public.planes.recomendaciones IS 'Comprador: Básicas, Ampliadas, Prioritarias';

COMMENT ON COLUMN public.planes.capacidad_mensual IS 'Fabricante: unidades por mes';

CREATE SEQUENCE public.planes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.planes_id_seq OWNED BY public.planes.id;

CREATE TABLE public.plantillas_whatsapp (
    id bigint NOT NULL,
    evento character varying(60) NOT NULL,
    nombre_meta character varying(100) NOT NULL,
    idioma character varying(10) DEFAULT 'es'::character varying NOT NULL,
    texto character varying(1000) NOT NULL,
    activo boolean DEFAULT false NOT NULL,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.plantillas_whatsapp.evento IS 'Evento de aviso (config/notificaciones.php)';

COMMENT ON COLUMN public.plantillas_whatsapp.nombre_meta IS 'Nombre de la plantilla aprobada en Meta';

COMMENT ON COLUMN public.plantillas_whatsapp.texto IS 'Admite {nombre} y {aviso}';

CREATE SEQUENCE public.plantillas_whatsapp_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.plantillas_whatsapp_id_seq OWNED BY public.plantillas_whatsapp.id;

CREATE TABLE public.preferencias_notificacion (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    evento character varying(60) NOT NULL,
    app boolean DEFAULT true NOT NULL,
    correo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    whatsapp boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.preferencias_notificacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.preferencias_notificacion_id_seq OWNED BY public.preferencias_notificacion.id;

CREATE TABLE public.premios (
    id bigint NOT NULL,
    nombre character varying(120) NOT NULL,
    puntos integer NOT NULL,
    tipo character varying(255) NOT NULL,
    meses smallint,
    dias smallint,
    para character varying(255) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT premios_para_check CHECK (((para)::text = ANY ((ARRAY['C'::character varying, 'F'::character varying, 'CF'::character varying])::text[]))),
    CONSTRAINT premios_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['upgrade'::character varying, 'beneficio'::character varying])::text[])))
);

COMMENT ON COLUMN public.premios.tipo IS 'upgrade: plan superior temporal';

COMMENT ON COLUMN public.premios.meses IS 'Duración del plan superior';

COMMENT ON COLUMN public.premios.dias IS 'Duración del beneficio';

CREATE SEQUENCE public.premios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.premios_id_seq OWNED BY public.premios.id;

CREATE TABLE public.primeros_pasos (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    paso smallint NOT NULL,
    completado_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.primeros_pasos.paso IS '1 a 5';

COMMENT ON COLUMN public.primeros_pasos.completado_at IS 'Nulo = paso desmarcado';

CREATE SEQUENCE public.primeros_pasos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.primeros_pasos_id_seq OWNED BY public.primeros_pasos.id;

CREATE TABLE public.producto_imagenes (
    id bigint NOT NULL,
    producto_id bigint NOT NULL,
    ruta character varying(255) NOT NULL,
    mime character varying(60) NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.producto_imagenes.ruta IS 'Disco privado';

COMMENT ON COLUMN public.producto_imagenes.orden IS '0 = principal';

CREATE SEQUENCE public.producto_imagenes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.producto_imagenes_id_seq OWNED BY public.producto_imagenes.id;

CREATE TABLE public.producto_variantes (
    id bigint NOT NULL,
    producto_id bigint NOT NULL,
    color character varying(40) NOT NULL,
    talla character varying(20) NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.producto_variantes.stock IS 'Stock declarado por el fabricante';

CREATE SEQUENCE public.producto_variantes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.producto_variantes_id_seq OWNED BY public.producto_variantes.id;

CREATE TABLE public.producto_vistas (
    id bigint NOT NULL,
    producto_id bigint NOT NULL,
    comprador_id bigint,
    fecha timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.producto_vistas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.producto_vistas_id_seq OWNED BY public.producto_vistas.id;

CREATE TABLE public.productos (
    id bigint NOT NULL,
    fabricante_id bigint NOT NULL,
    categoria_id bigint NOT NULL,
    nombre character varying(160) NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    precio_incluye_impuesto boolean DEFAULT false NOT NULL,
    moneda character(3) DEFAULT 'USD'::bpchar NOT NULL,
    pedido_minimo integer NOT NULL,
    tallas character varying(60),
    video_ruta character varying(255),
    video_mime character varying(60),
    video_duracion_segundos integer,
    composicion character varying(160),
    gramaje character varying(60),
    tejido character varying(80),
    cuidado character varying(160),
    capacidad_mensual integer,
    dias_produccion smallint,
    estado character varying(255) DEFAULT 'En revisión'::character varying NOT NULL,
    motivo_rechazo character varying(255),
    publicado_at timestamp(0) without time zone,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT productos_estado_check CHECK (((estado)::text = ANY ((ARRAY['En revisión'::character varying, 'Publicado'::character varying, 'Rechazado'::character varying, 'Pausado'::character varying])::text[])))
);

COMMENT ON COLUMN public.productos.tallas IS 'Rango de tallas a mostrar, p. ej. S–XL';

COMMENT ON COLUMN public.productos.video_ruta IS 'Disco privado';

COMMENT ON COLUMN public.productos.capacidad_mensual IS 'Unidades por mes declaradas por el fabricante';

CREATE SEQUENCE public.productos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.productos_id_seq OWNED BY public.productos.id;

CREATE TABLE public.puntos_control (
    id bigint NOT NULL,
    nombre character varying(80) NOT NULL COLLATE public.sin_mayusculas,
    descripcion character varying(200),
    activo boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.puntos_control.descripcion IS 'Qué se revisa';

CREATE SEQUENCE public.puntos_control_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.puntos_control_id_seq OWNED BY public.puntos_control.id;

CREATE TABLE public.recepciones (
    id bigint NOT NULL,
    orden_id bigint NOT NULL,
    fecha date NOT NULL,
    bultos integer NOT NULL,
    peso_kg numeric(10,2) NOT NULL,
    estado character varying(255) NOT NULL,
    observaciones character varying(1000),
    registrado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    lote character varying(20),
    CONSTRAINT recepciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['Conforme'::character varying, 'Con observaciones'::character varying])::text[])))
);

COMMENT ON COLUMN public.recepciones.lote IS 'P-54: lote del Kardex (LT-0001)';

CREATE SEQUENCE public.recepciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.recepciones_id_seq OWNED BY public.recepciones.id;

CREATE TABLE public.referidos (
    id bigint NOT NULL,
    referente_type character varying(255) NOT NULL,
    referente_id bigint NOT NULL,
    nombre character varying(160) NOT NULL,
    tipo character varying(255) NOT NULL,
    contacto character varying(160),
    empresa_type character varying(255),
    empresa_id bigint,
    estado character varying(255) DEFAULT 'Invitado'::character varying NOT NULL,
    puntos integer DEFAULT 0 NOT NULL,
    calificado_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT referidos_estado_check CHECK (((estado)::text = ANY ((ARRAY['Invitado'::character varying, 'Registrado'::character varying, 'En evaluación'::character varying, 'Calificado'::character varying, 'Rechazado'::character varying])::text[]))),
    CONSTRAINT referidos_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['Comprador'::character varying, 'Fabricante'::character varying])::text[])))
);

COMMENT ON COLUMN public.referidos.nombre IS 'Empresa recomendada';

CREATE SEQUENCE public.referidos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.referidos_id_seq OWNED BY public.referidos.id;

CREATE TABLE public.rol_modulo (
    id bigint NOT NULL,
    rol_id bigint NOT NULL,
    modulo_id bigint NOT NULL,
    seccion character varying(60) NOT NULL,
    titulo character varying(120),
    orden_seccion smallint DEFAULT '0'::smallint NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    nivel character varying(255) DEFAULT 'editar'::character varying NOT NULL,
    CONSTRAINT rol_modulo_nivel_check CHECK (((nivel)::text = ANY ((ARRAY['ver'::character varying, 'editar'::character varying, 'aprobar'::character varying])::text[])))
);

COMMENT ON COLUMN public.rol_modulo.seccion IS 'Sección del menú lateral para este rol';

COMMENT ON COLUMN public.rol_modulo.titulo IS 'Título del módulo para este rol, si difiere del nombre';

COMMENT ON COLUMN public.rol_modulo.nivel IS 'P-47: ver = solo consulta; editar = registra y modifica; aprobar = además autoriza';

CREATE SEQUENCE public.rol_modulo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.rol_modulo_id_seq OWNED BY public.rol_modulo.id;

CREATE TABLE public.roles (
    id bigint NOT NULL,
    clave character varying(40) NOT NULL,
    nombre character varying(80) NOT NULL,
    tipo character varying(255) NOT NULL,
    descripcion character varying(255),
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT roles_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['interno'::character varying, 'comprador'::character varying, 'fabricante'::character varying])::text[])))
);

CREATE SEQUENCE public.roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;

CREATE TABLE public.secuencias (
    clave character varying(40) NOT NULL,
    ultimo integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.secuencias.clave IS 'Prefijo del código, p. ej. CT, MU, OC-2612';

CREATE TABLE public.solicitudes_pago_fabricante (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    orden_id bigint NOT NULL,
    concepto character varying(255) NOT NULL,
    monto numeric(14,2) NOT NULL,
    nota character varying(300),
    estado character varying(255) DEFAULT 'Solicitado'::character varying NOT NULL,
    solicitado_por bigint,
    decidido_por bigint,
    decidido_at timestamp(0) without time zone,
    motivo_rechazo character varying(300),
    pago_fabricante_id bigint,
    created_by bigint,
    updated_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT solicitudes_pago_fabricante_concepto_check CHECK (((concepto)::text = ANY ((ARRAY['Adelanto al taller'::character varying, 'Saldo'::character varying])::text[]))),
    CONSTRAINT solicitudes_pago_fabricante_estado_check CHECK (((estado)::text = ANY ((ARRAY['Solicitado'::character varying, 'Aprobado'::character varying, 'Rechazado'::character varying, 'Pagado'::character varying])::text[])))
);

COMMENT ON COLUMN public.solicitudes_pago_fabricante.codigo IS 'SP-0001';

CREATE SEQUENCE public.solicitudes_pago_fabricante_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.solicitudes_pago_fabricante_id_seq OWNED BY public.solicitudes_pago_fabricante.id;

CREATE TABLE public.solicitudes_plan (
    id bigint NOT NULL,
    empresa_type character varying(255) NOT NULL,
    empresa_id bigint NOT NULL,
    plan_actual_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    estado character varying(255) DEFAULT 'Pendiente'::character varying NOT NULL,
    referencia_pago character varying(120),
    nota character varying(255),
    solicitado_por bigint,
    resuelto_por bigint,
    resuelto_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT solicitudes_plan_estado_check CHECK (((estado)::text = ANY ((ARRAY['Pendiente'::character varying, 'Aplicada'::character varying, 'Rechazada'::character varying])::text[])))
);

CREATE SEQUENCE public.solicitudes_plan_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.solicitudes_plan_id_seq OWNED BY public.solicitudes_plan.id;

CREATE TABLE public.ticket_mensajes (
    id bigint NOT NULL,
    ticket_id bigint NOT NULL,
    user_id bigint,
    de_jcb boolean DEFAULT false NOT NULL,
    mensaje text NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.ticket_mensajes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.ticket_mensajes_id_seq OWNED BY public.ticket_mensajes.id;

CREATE TABLE public.tickets (
    id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    user_id bigint NOT NULL,
    empresa_type character varying(255),
    empresa_id bigint,
    asunto character varying(160) NOT NULL,
    estado character varying(255) DEFAULT 'Abierto'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    area character varying(40) DEFAULT 'Otra consulta'::character varying NOT NULL,
    prioridad character varying(255) DEFAULT 'Media'::character varying NOT NULL,
    orden_id bigint,
    CONSTRAINT tickets_estado_check CHECK (((estado)::text = ANY ((ARRAY['Abierto'::character varying, 'Respondido'::character varying, 'Cerrado'::character varying])::text[]))),
    CONSTRAINT tickets_prioridad_check CHECK (((prioridad)::text = ANY ((ARRAY['Baja'::character varying, 'Media'::character varying, 'Alta'::character varying])::text[])))
);

CREATE SEQUENCE public.tickets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tickets_id_seq OWNED BY public.tickets.id;

CREATE TABLE public.tipos_cambio (
    id bigint NOT NULL,
    fecha date NOT NULL,
    valor numeric(8,4) NOT NULL,
    registrado_por bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.tipos_cambio.valor IS 'Soles por 1 US$';

CREATE SEQUENCE public.tipos_cambio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tipos_cambio_id_seq OWNED BY public.tipos_cambio.id;

CREATE TABLE public.tipos_documento (
    id bigint NOT NULL,
    clave character varying(40) NOT NULL,
    aplica_a character varying(255) NOT NULL,
    nombre character varying(120) NOT NULL,
    obligatorio_registro boolean DEFAULT false NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT tipos_documento_aplica_a_check CHECK (((aplica_a)::text = ANY ((ARRAY['comprador'::character varying, 'fabricante'::character varying])::text[])))
);

CREATE SEQUENCE public.tipos_documento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tipos_documento_id_seq OWNED BY public.tipos_documento.id;

CREATE TABLE public.tramos_exportacion (
    id bigint NOT NULL,
    via character varying(255) NOT NULL,
    nombre character varying(120) NOT NULL COLLATE public.sin_mayusculas,
    activo boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT tramos_exportacion_via_check CHECK (((via)::text = ANY ((ARRAY['Aérea'::character varying, 'Marítima'::character varying, 'Terrestre'::character varying])::text[])))
);

CREATE SEQUENCE public.tramos_exportacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tramos_exportacion_id_seq OWNED BY public.tramos_exportacion.id;

CREATE TABLE public.tributos (
    id bigint NOT NULL,
    pais character varying(255) NOT NULL,
    nombre character varying(80) NOT NULL COLLATE public.sin_mayusculas,
    tasa numeric(6,3),
    base character varying(255) DEFAULT 'cif'::character varying NOT NULL,
    nota character varying(300),
    activo boolean DEFAULT false NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT tributos_base_check CHECK (((base)::text = ANY ((ARRAY['mercaderia'::character varying, 'cif'::character varying, 'cif_tributos'::character varying])::text[]))),
    CONSTRAINT tributos_pais_check CHECK (((pais)::text = ANY ((ARRAY['Perú'::character varying, 'Venezuela'::character varying])::text[])))
);

COMMENT ON COLUMN public.tributos.tasa IS 'Porcentaje; vacío mientras JCB no lo define';

CREATE SEQUENCE public.tributos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tributos_id_seq OWNED BY public.tributos.id;

CREATE TABLE public.ubicaciones (
    id bigint NOT NULL,
    codigo character varying(40) NOT NULL COLLATE public.sin_mayusculas,
    es_despacho boolean DEFAULT false NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.ubicaciones.es_despacho IS 'Zona de despacho: destino de las salidas';

CREATE SEQUENCE public.ubicaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.ubicaciones_id_seq OWNED BY public.ubicaciones.id;

CREATE TABLE public.users (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL COLLATE public.sin_mayusculas,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) NOT NULL,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    rol_id bigint,
    comprador_id bigint,
    fabricante_id bigint,
    activo boolean DEFAULT true NOT NULL,
    two_factor_secret text,
    two_factor_confirmado_at timestamp(0) without time zone,
    ultimo_acceso_at timestamp(0) without time zone,
    created_by bigint,
    updated_by bigint,
    deleted_at timestamp(0) without time zone,
    two_factor_ultimo_paso bigint,
    whatsapp character varying(20),
    whatsapp_aceptado_at timestamp(0) without time zone
);

COMMENT ON COLUMN public.users.two_factor_ultimo_paso IS 'Último paso de tiempo TOTP aceptado (evita reutilizar un código)';

COMMENT ON COLUMN public.users.whatsapp IS 'Número en formato internacional (+58...)';

COMMENT ON COLUMN public.users.whatsapp_aceptado_at IS 'Aceptó recibir WhatsApp; nulo = no recibe';

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;

ALTER TABLE ONLY public.ajustes_fabricante ALTER COLUMN id SET DEFAULT nextval('public.ajustes_fabricante_id_seq'::regclass);

ALTER TABLE ONLY public.almacen_movimientos ALTER COLUMN id SET DEFAULT nextval('public.almacen_movimientos_id_seq'::regclass);

ALTER TABLE ONLY public.anticipos ALTER COLUMN id SET DEFAULT nextval('public.anticipos_id_seq'::regclass);

ALTER TABLE ONLY public.bitacora ALTER COLUMN id SET DEFAULT nextval('public.bitacora_id_seq'::regclass);

ALTER TABLE ONLY public.calificaciones ALTER COLUMN id SET DEFAULT nextval('public.calificaciones_id_seq'::regclass);

ALTER TABLE ONLY public.canjes ALTER COLUMN id SET DEFAULT nextval('public.canjes_id_seq'::regclass);

ALTER TABLE ONLY public.carrito_items ALTER COLUMN id SET DEFAULT nextval('public.carrito_items_id_seq'::regclass);

ALTER TABLE ONLY public.caso_mensajes ALTER COLUMN id SET DEFAULT nextval('public.caso_mensajes_id_seq'::regclass);

ALTER TABLE ONLY public.casos ALTER COLUMN id SET DEFAULT nextval('public.casos_id_seq'::regclass);

ALTER TABLE ONLY public.categorias ALTER COLUMN id SET DEFAULT nextval('public.categorias_id_seq'::regclass);

ALTER TABLE ONLY public.chat_apelaciones ALTER COLUMN id SET DEFAULT nextval('public.chat_apelaciones_id_seq'::regclass);

ALTER TABLE ONLY public.chat_hilos ALTER COLUMN id SET DEFAULT nextval('public.chat_hilos_id_seq'::regclass);

ALTER TABLE ONLY public.chat_mensajes ALTER COLUMN id SET DEFAULT nextval('public.chat_mensajes_id_seq'::regclass);

ALTER TABLE ONLY public.cobros ALTER COLUMN id SET DEFAULT nextval('public.cobros_id_seq'::regclass);

ALTER TABLE ONLY public.compradores ALTER COLUMN id SET DEFAULT nextval('public.compradores_id_seq'::regclass);

ALTER TABLE ONLY public.comunicados ALTER COLUMN id SET DEFAULT nextval('public.comunicados_id_seq'::regclass);

ALTER TABLE ONLY public.configuracion ALTER COLUMN id SET DEFAULT nextval('public.configuracion_id_seq'::regclass);

ALTER TABLE ONLY public.conocimiento ALTER COLUMN id SET DEFAULT nextval('public.conocimiento_id_seq'::regclass);

ALTER TABLE ONLY public.consentimientos ALTER COLUMN id SET DEFAULT nextval('public.consentimientos_id_seq'::regclass);

ALTER TABLE ONLY public.consolidado_orden ALTER COLUMN id SET DEFAULT nextval('public.consolidado_orden_id_seq'::regclass);

ALTER TABLE ONLY public.consolidado_tramos ALTER COLUMN id SET DEFAULT nextval('public.consolidado_tramos_id_seq'::regclass);

ALTER TABLE ONLY public.consolidados ALTER COLUMN id SET DEFAULT nextval('public.consolidados_id_seq'::regclass);

ALTER TABLE ONLY public.consultas_asistente ALTER COLUMN id SET DEFAULT nextval('public.consultas_asistente_id_seq'::regclass);

ALTER TABLE ONLY public.contraofertas ALTER COLUMN id SET DEFAULT nextval('public.contraofertas_id_seq'::regclass);

ALTER TABLE ONLY public.contrataciones_publicidad ALTER COLUMN id SET DEFAULT nextval('public.contrataciones_publicidad_id_seq'::regclass);

ALTER TABLE ONLY public.cotizacion_escalas ALTER COLUMN id SET DEFAULT nextval('public.cotizacion_escalas_id_seq'::regclass);

ALTER TABLE ONLY public.cotizacion_variantes ALTER COLUMN id SET DEFAULT nextval('public.cotizacion_variantes_id_seq'::regclass);

ALTER TABLE ONLY public.cotizaciones ALTER COLUMN id SET DEFAULT nextval('public.cotizaciones_id_seq'::regclass);

ALTER TABLE ONLY public.cupones ALTER COLUMN id SET DEFAULT nextval('public.cupones_id_seq'::regclass);

ALTER TABLE ONLY public.direcciones_entrega ALTER COLUMN id SET DEFAULT nextval('public.direcciones_entrega_id_seq'::regclass);

ALTER TABLE ONLY public.dispositivos ALTER COLUMN id SET DEFAULT nextval('public.dispositivos_id_seq'::regclass);

ALTER TABLE ONLY public.documentos_exportacion ALTER COLUMN id SET DEFAULT nextval('public.documentos_exportacion_id_seq'::regclass);

ALTER TABLE ONLY public.empresa_documentos ALTER COLUMN id SET DEFAULT nextval('public.empresa_documentos_id_seq'::regclass);

ALTER TABLE ONLY public.enlaces_pago ALTER COLUMN id SET DEFAULT nextval('public.enlaces_pago_id_seq'::regclass);

ALTER TABLE ONLY public.envios ALTER COLUMN id SET DEFAULT nextval('public.envios_id_seq'::regclass);

ALTER TABLE ONLY public.espacios_publicidad ALTER COLUMN id SET DEFAULT nextval('public.espacios_publicidad_id_seq'::regclass);

ALTER TABLE ONLY public.evaluacion_criterios ALTER COLUMN id SET DEFAULT nextval('public.evaluacion_criterios_id_seq'::regclass);

ALTER TABLE ONLY public.fabricante_evaluaciones ALTER COLUMN id SET DEFAULT nextval('public.fabricante_evaluaciones_id_seq'::regclass);

ALTER TABLE ONLY public.fabricantes ALTER COLUMN id SET DEFAULT nextval('public.fabricantes_id_seq'::regclass);

ALTER TABLE ONLY public.favoritos ALTER COLUMN id SET DEFAULT nextval('public.favoritos_id_seq'::regclass);

ALTER TABLE ONLY public.feriados ALTER COLUMN id SET DEFAULT nextval('public.feriados_id_seq'::regclass);

ALTER TABLE ONLY public.incidencias ALTER COLUMN id SET DEFAULT nextval('public.incidencias_id_seq'::regclass);

ALTER TABLE ONLY public.inspeccion_puntos ALTER COLUMN id SET DEFAULT nextval('public.inspeccion_puntos_id_seq'::regclass);

ALTER TABLE ONLY public.inspecciones ALTER COLUMN id SET DEFAULT nextval('public.inspecciones_id_seq'::regclass);

ALTER TABLE ONLY public.invitaciones ALTER COLUMN id SET DEFAULT nextval('public.invitaciones_id_seq'::regclass);

ALTER TABLE ONLY public.mensajes_whatsapp ALTER COLUMN id SET DEFAULT nextval('public.mensajes_whatsapp_id_seq'::regclass);

ALTER TABLE ONLY public.modulos ALTER COLUMN id SET DEFAULT nextval('public.modulos_id_seq'::regclass);

ALTER TABLE ONLY public.muestras ALTER COLUMN id SET DEFAULT nextval('public.muestras_id_seq'::regclass);

ALTER TABLE ONLY public.notificaciones ALTER COLUMN id SET DEFAULT nextval('public.notificaciones_id_seq'::regclass);

ALTER TABLE ONLY public.orden_evidencias ALTER COLUMN id SET DEFAULT nextval('public.orden_evidencias_id_seq'::regclass);

ALTER TABLE ONLY public.orden_hitos ALTER COLUMN id SET DEFAULT nextval('public.orden_hitos_id_seq'::regclass);

ALTER TABLE ONLY public.orden_terminos ALTER COLUMN id SET DEFAULT nextval('public.orden_terminos_id_seq'::regclass);

ALTER TABLE ONLY public.ordenes ALTER COLUMN id SET DEFAULT nextval('public.ordenes_id_seq'::regclass);

ALTER TABLE ONLY public.ordenes_compra_nacionales ALTER COLUMN id SET DEFAULT nextval('public.ordenes_compra_nacionales_id_seq'::regclass);

ALTER TABLE ONLY public.pagos_fabricante ALTER COLUMN id SET DEFAULT nextval('public.pagos_fabricante_id_seq'::regclass);

ALTER TABLE ONLY public.personal_access_tokens ALTER COLUMN id SET DEFAULT nextval('public.personal_access_tokens_id_seq'::regclass);

ALTER TABLE ONLY public.planes ALTER COLUMN id SET DEFAULT nextval('public.planes_id_seq'::regclass);

ALTER TABLE ONLY public.plantillas_whatsapp ALTER COLUMN id SET DEFAULT nextval('public.plantillas_whatsapp_id_seq'::regclass);

ALTER TABLE ONLY public.preferencias_notificacion ALTER COLUMN id SET DEFAULT nextval('public.preferencias_notificacion_id_seq'::regclass);

ALTER TABLE ONLY public.premios ALTER COLUMN id SET DEFAULT nextval('public.premios_id_seq'::regclass);

ALTER TABLE ONLY public.primeros_pasos ALTER COLUMN id SET DEFAULT nextval('public.primeros_pasos_id_seq'::regclass);

ALTER TABLE ONLY public.producto_imagenes ALTER COLUMN id SET DEFAULT nextval('public.producto_imagenes_id_seq'::regclass);

ALTER TABLE ONLY public.producto_variantes ALTER COLUMN id SET DEFAULT nextval('public.producto_variantes_id_seq'::regclass);

ALTER TABLE ONLY public.producto_vistas ALTER COLUMN id SET DEFAULT nextval('public.producto_vistas_id_seq'::regclass);

ALTER TABLE ONLY public.productos ALTER COLUMN id SET DEFAULT nextval('public.productos_id_seq'::regclass);

ALTER TABLE ONLY public.puntos_control ALTER COLUMN id SET DEFAULT nextval('public.puntos_control_id_seq'::regclass);

ALTER TABLE ONLY public.recepciones ALTER COLUMN id SET DEFAULT nextval('public.recepciones_id_seq'::regclass);

ALTER TABLE ONLY public.referidos ALTER COLUMN id SET DEFAULT nextval('public.referidos_id_seq'::regclass);

ALTER TABLE ONLY public.rol_modulo ALTER COLUMN id SET DEFAULT nextval('public.rol_modulo_id_seq'::regclass);

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);

ALTER TABLE ONLY public.solicitudes_pago_fabricante ALTER COLUMN id SET DEFAULT nextval('public.solicitudes_pago_fabricante_id_seq'::regclass);

ALTER TABLE ONLY public.solicitudes_plan ALTER COLUMN id SET DEFAULT nextval('public.solicitudes_plan_id_seq'::regclass);

ALTER TABLE ONLY public.ticket_mensajes ALTER COLUMN id SET DEFAULT nextval('public.ticket_mensajes_id_seq'::regclass);

ALTER TABLE ONLY public.tickets ALTER COLUMN id SET DEFAULT nextval('public.tickets_id_seq'::regclass);

ALTER TABLE ONLY public.tipos_cambio ALTER COLUMN id SET DEFAULT nextval('public.tipos_cambio_id_seq'::regclass);

ALTER TABLE ONLY public.tipos_documento ALTER COLUMN id SET DEFAULT nextval('public.tipos_documento_id_seq'::regclass);

ALTER TABLE ONLY public.tramos_exportacion ALTER COLUMN id SET DEFAULT nextval('public.tramos_exportacion_id_seq'::regclass);

ALTER TABLE ONLY public.tributos ALTER COLUMN id SET DEFAULT nextval('public.tributos_id_seq'::regclass);

ALTER TABLE ONLY public.ubicaciones ALTER COLUMN id SET DEFAULT nextval('public.ubicaciones_id_seq'::regclass);

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);

INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (1, 'Polos', true, 1, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (2, 'Blusas', true, 2, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (3, 'Vestidos', true, 3, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (4, 'Infantil', true, 4, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (5, 'Sweaters', true, 5, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (6, 'Jeans', true, 6, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (7, 'Playa', true, 7, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (8, 'Uniformes', true, 8, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.categorias (id, nombre, activa, orden, created_at, updated_at) VALUES (9, 'Accesorios', true, 9, '2026-12-26 01:07:03', '2026-12-26 01:07:03');

INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (1, 'comision_a', '6', 'decimal', 'Modelo comercial', 'Comisión modalidad A · Intermediación (%)', 'Se congela en cada orden al aceptar la cotización.', 0.0000, 100.0000, 1, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (2, 'margen_b', '12', 'decimal', 'Modelo comercial', 'Margen modalidad B · Trading (%)', 'Se congela en cada orden al aceptar la cotización.', 0.0000, 100.0000, 2, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (3, 'impuesto_tasa', '18', 'decimal', 'Modelo comercial', 'Tasa de impuesto (%)', 'Los montos se muestran sin impuesto y el impuesto en una línea aparte.', 0.0000, 100.0000, 3, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (4, 'filtro_chat', '1', 'booleano', 'Chat protegido', 'Filtrar datos de contacto', 'Retiene mensajes con teléfonos, correos, redes o enlaces y los envía a revisión.', NULL, NULL, 10, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (8, 'costeo_unidades_bulto', '60', 'entero', 'Costeo referencial', 'Unidades por bulto', 'Se usa para estimar bultos en el packing list.', 1.0000, 10000.0000, 23, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (9, 'peso_categoria', '40', 'entero', 'Pesos del algoritmo', 'Afinidad con compras previas del comprador', NULL, 0.0000, 100.0000, 30, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'recomendaciones');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (10, 'peso_plan', '30', 'entero', 'Pesos del algoritmo', 'Nivel de recomendación del plan del fabricante', NULL, 0.0000, 100.0000, 31, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'recomendaciones');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (11, 'peso_calificacion', '20', 'entero', 'Pesos del algoritmo', 'Calificación del fabricante', NULL, 0.0000, 100.0000, 32, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'recomendaciones');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (12, 'peso_reciente', '10', 'entero', 'Pesos del algoritmo', 'Novedad (productos aún no cotizados)', NULL, 0.0000, 100.0000, 33, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'recomendaciones');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (13, 'escala2_desde', '3', 'entero', 'Precios por volumen', 'Segunda escala desde (veces el pedido mínimo)', 'Escalas referenciales de la ficha; el fabricante confirma en su cotización.', 2.0000, 100.0000, 40, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (14, 'escala2_descuento', '4', 'decimal', 'Precios por volumen', 'Descuento de la segunda escala (%)', NULL, 0.0000, 90.0000, 41, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (15, 'escala3_desde', '8', 'entero', 'Precios por volumen', 'Tercera escala desde (veces el pedido mínimo)', NULL, 3.0000, 1000.0000, 42, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (16, 'escala3_descuento', '8', 'decimal', 'Precios por volumen', 'Descuento de la tercera escala (%)', NULL, 0.0000, 90.0000, 43, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (5, 'costeo_kg_prenda', '0.28', 'decimal', 'Costeo referencial', 'Peso promedio por prenda (kg)', 'Se usa para estimar el flete de la orden.', 0.0100, 20.0000, 60, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (6, 'costeo_flete_kg', '4.2', 'decimal', 'Costeo referencial', 'Flete internacional por kg (US$)', NULL, 0.0000, 1000.0000, 61, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (7, 'costeo_seguro_pct', '0.5', 'decimal', 'Costeo referencial', 'Seguro de la carga (% del valor)', NULL, 0.0000, 20.0000, 62, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (17, 'ref_puntos_comprador', '100', 'entero', 'Puntos por referido calificado', 'Comprador', NULL, 0.0000, 100000.0000, 70, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'referidos');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (18, 'ref_puntos_fabricante', '150', 'entero', 'Puntos por referido calificado', 'Fabricante', NULL, 0.0000, 100000.0000, 71, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'referidos');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (19, 'ref_vencimiento_meses', '12', 'entero', 'Puntos por referido calificado', 'Vencimiento de puntos (meses)', 'Los puntos de un referido calificado vencen pasado este plazo.', 1.0000, 120.0000, 72, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'referidos');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (20, 'riesgo_dias_atraso', '3', 'entero', 'Reglas de operación', 'Días de atraso para marcar una orden como atrasada', 'Días sobre la fecha plan del siguiente hito.', 0.0000, 60.0000, 80, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (22, 'aprobacion_documentos_minimos', '4', 'entero', 'Reglas de operación', 'Documentos mínimos para aprobar un fabricante', NULL, 0.0000, 20.0000, 82, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (23, 'aprobacion_puntaje_minimo', '3.0', 'decimal', 'Reglas de operación', 'Puntaje mínimo de evaluación para aprobar', 'Promedio de la evaluación (1 a 5).', 1.0000, 5.0000, 83, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (24, 'cotizacion_validez_dias', '15', 'entero', 'Reglas de operación', 'Validez sugerida de una cotización (días)', NULL, 1.0000, 180.0000, 84, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (26, 'capacidad_umbral_alto', '85', 'entero', 'Reglas de operación', 'Uso de capacidad alto (%)', 'Por encima de este uso la barra se muestra en rojo.', 1.0000, 200.0000, 86, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (27, 'capacidad_umbral_medio', '60', 'entero', 'Reglas de operación', 'Uso de capacidad medio (%)', 'Por encima de este uso la barra se muestra en ámbar.', 1.0000, 200.0000, 87, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (28, 'contraoferta_descuento_sugerido', '5.0', 'decimal', 'Reglas de operación', 'Descuento sugerido en contraofertas (%)', 'Precio que se propone al comprador al contraofertar.', 0.0000, 90.0000, 88, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (29, 'caso_plazo_reclamo', '5', 'entero', 'Plazos de reclamos, devoluciones y cancelaciones', 'Reclamo (días hábiles)', 'Plazo para responder un reclamo.', 1.0000, 60.0000, 90, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (30, 'caso_plazo_devolucion', '7', 'entero', 'Plazos de reclamos, devoluciones y cancelaciones', 'Devolución (días hábiles)', 'Plazo para responder una devolución.', 1.0000, 60.0000, 91, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (31, 'caso_plazo_cancelacion', '3', 'entero', 'Plazos de reclamos, devoluciones y cancelaciones', 'Cancelación (días hábiles)', 'Plazo para responder una solicitud de cancelación.', 1.0000, 60.0000, 92, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (21, 'incidencia_horas', '72', 'entero', 'Reglas de operación', 'Plazo para reportar reclamos tras la entrega (horas)', 'Horas desde la entrega en las que el comprador puede abrir un reclamo de la orden.', 1.0000, 720.0000, 81, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (25, 'invitacion_dias', '14', 'entero', 'Reglas de operación', 'Vigencia de la invitación a un fabricante (días)', NULL, 1.0000, 90.0000, 85, NULL, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'configuracion');
INSERT INTO public.configuracion (id, clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo, orden, updated_by, created_at, updated_at, pantalla) VALUES (32, 'enlace_pago_dias', '7', 'entero', 'Reglas de operación', 'Vigencia del enlace de pago de la membresía (días)', 'Pasado este plazo se genera otro enlace.', 1.0000, 60.0000, 89, NULL, '2026-12-26 01:07:08', '2026-12-26 01:07:08', 'configuracion');

INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (1, '¿Cómo funciona el anticipo?', 'anticipo adelanto abono pago comprobante voucher', 'Registras el anticipo en «Mis anticipos» con su comprobante. JCB lo verifica y lo vincula a una sola orden. Con el anticipo confirmado se inicia la producción.', 'comprador', true, 1, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (2, '¿Puedo contactar al fabricante por fuera de la plataforma?', 'contactar contacto telefono correo directo fuera whatsapp fabricante', 'No durante la operación. El chat protegido retiene teléfonos, correos y enlaces para proteger a ambas partes.', 'ambos', true, 2, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (3, '¿Qué es la modalidad A y B?', 'modalidad intermediacion trading comision margen', 'A: JCB intermedia y cobra una comisión. B: JCB compra al fabricante y revende, con un margen. Se elige al aceptar la cotización y no puede cambiarse.', 'ambos', true, 3, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (4, '¿Cómo sé qué pasa con mi pedido?', 'pedido orden estado hitos avance produccion seguimiento', 'Cada orden muestra seis hitos TRADE PROTECT con fechas y evidencias, y recibes un aviso en cada avance.', 'ambos', true, 4, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (5, '¿Qué hago si hay un problema con la mercadería?', 'reclamo problema devolucion defecto calidad faltante', 'Abre un reclamo desde la orden o en «Reclamos y devoluciones» dentro de las {horas_reclamo} horas de la entrega. Cada caso tiene un responsable y un plazo de respuesta en días hábiles.', 'ambos', true, 5, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (6, '¿Puedo cancelar una orden?', 'cancelar cancelacion anular pedido orden', 'Sí, antes del despacho: solicítalo en «Reclamos y devoluciones». Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. Después del despacho corresponde una devolución.', 'ambos', true, 6, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (8, '¿Tengo un cupón de descuento, dónde lo uso?', 'cupon descuento codigo promocion', 'Al pagar tu plan en «Mi membresía», escribe el código en «Cupón» y pulsa «Aplicar». El descuento se aplica al total del pago.', 'ambos', true, 8, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (9, '¿Dónde veo por dónde va mi mercadería?', 'envio tracking exportacion llegada transito despacho tramo consolidado', '«Seguimiento de exportación» muestra el tramo en que va cada orden, desde la preparación en Lima hasta la entrega.', 'comprador', true, 9, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (10, '¿Cómo pido una cotización?', 'cotizacion cotizar precio solicitar presupuesto', 'Abre el producto en el catálogo y pulsa «Solicitar cotización». El fabricante responde con su precio y plazo, y lo ves en «Mis cotizaciones».', 'comprador', true, 10, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (11, '¿Cuánto puede durar el video de un producto?', 'video duracion minutos segundos', 'La duración máxima depende de tu plan: {videos}.', 'fabricante', true, 11, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (12, '¿Cómo destaco mi marca en el catálogo?', 'publicidad destacar anuncio banner posicionamiento visibilidad', 'En «Mi publicidad» contratas el banner del catálogo, el destacado de una categoría o los primeros resultados de búsqueda, por 7, 15 o 30 días. JCB lo activa al verificar el pago.', 'fabricante', true, 12, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (13, '¿Cuándo me paga JCB?', 'pago cobro saldo me pagan transferencia', '«Mis pagos y saldos» muestra lo que JCB te paga por cada orden, los ajustes y los comprobantes.', 'fabricante', true, 13, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (14, '¿Puedo recibir los avisos por WhatsApp?', 'whatsapp mensajes avisos notificaciones celular', 'Sí. En «Mi cuenta y seguridad», pestaña Notificaciones, registra tu número de WhatsApp, acepta recibir mensajes y elige qué avisos te llegan.', 'ambos', true, 14, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);
INSERT INTO public.conocimiento (id, pregunta, palabras_clave, respuesta, aplica_a, activo, orden, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (7, '¿Cómo pago o renuevo mi plan?', 'membresia plan pago pagar renovar premium business pro vencimiento', 'En «Mi membresía» eliges el plan, los meses, la moneda y un cupón si tienes. Transfieres a la cuenta de JCB y subes el voucher. JCB activa el plan al verificar el pago y te avisa antes de que venza.', 'ambos', true, 7, NULL, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07', NULL);

INSERT INTO public.espacios_publicidad (id, ubicacion, nombre, descripcion, cupos, precio_dia, activo, updated_by, created_at, updated_at) VALUES (1, 'banner', 'Banner del catálogo', 'Arriba del catálogo del comprador, rotativo.', 3, 10.00, true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.espacios_publicidad (id, ubicacion, nombre, descripcion, cupos, precio_dia, activo, updated_by, created_at, updated_at) VALUES (2, 'categoria', 'Destacado por categoría', 'Primera marca al filtrar por una categoría.', 1, 8.00, true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.espacios_publicidad (id, ubicacion, nombre, descripcion, cupos, precio_dia, activo, updated_by, created_at, updated_at) VALUES (3, 'busqueda', 'Primeros resultados de búsqueda', 'Tus productos primero cuando coinciden con lo que busca el comprador.', 5, 5.00, true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');

INSERT INTO public.evaluacion_criterios (id, clave, nombre, orden, created_at, updated_at) VALUES (1, 'capacidad', 'Capacidad productiva', 1, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.evaluacion_criterios (id, clave, nombre, orden, created_at, updated_at) VALUES (2, 'calidad', 'Calidad de acabados', 2, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.evaluacion_criterios (id, clave, nombre, orden, created_at, updated_at) VALUES (3, 'cumplimiento', 'Cumplimiento legal y laboral', 3, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.evaluacion_criterios (id, clave, nombre, orden, created_at, updated_at) VALUES (4, 'referencias', 'Referencias del mercado', 4, '2026-12-26 01:07:03', '2026-12-26 01:07:03');

INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (1, '2026-01-01', 'Año Nuevo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (2, '2026-04-02', 'Jueves Santo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (3, '2026-04-03', 'Viernes Santo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (4, '2026-05-01', 'Día del Trabajo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (5, '2026-06-07', 'Batalla de Arica y Día de la Bandera', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (6, '2026-06-29', 'San Pedro y San Pablo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (7, '2026-07-23', 'Día de la Fuerza Aérea del Perú', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (8, '2026-07-28', 'Fiestas Patrias', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (9, '2026-07-29', 'Fiestas Patrias', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (10, '2026-08-06', 'Batalla de Junín', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (11, '2026-08-30', 'Santa Rosa de Lima', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (12, '2026-10-08', 'Combate de Angamos', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (13, '2026-11-01', 'Día de Todos los Santos', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (14, '2026-12-08', 'Inmaculada Concepción', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (15, '2026-12-09', 'Batalla de Ayacucho', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (16, '2026-12-25', 'Navidad', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (17, '2027-01-01', 'Año Nuevo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (18, '2027-03-25', 'Jueves Santo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (19, '2027-03-26', 'Viernes Santo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (20, '2027-05-01', 'Día del Trabajo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (21, '2027-06-07', 'Batalla de Arica y Día de la Bandera', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (22, '2027-06-29', 'San Pedro y San Pablo', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (23, '2027-07-23', 'Día de la Fuerza Aérea del Perú', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (24, '2027-07-28', 'Fiestas Patrias', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (25, '2027-07-29', 'Fiestas Patrias', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (26, '2027-08-06', 'Batalla de Junín', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (27, '2027-08-30', 'Santa Rosa de Lima', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (28, '2027-10-08', 'Combate de Angamos', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (29, '2027-11-01', 'Día de Todos los Santos', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (30, '2027-12-08', 'Inmaculada Concepción', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (31, '2027-12-09', 'Batalla de Ayacucho', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);
INSERT INTO public.feriados (id, fecha, descripcion, created_by, updated_by, created_at, updated_at, deleted_at) VALUES (32, '2027-12-25', 'Navidad', NULL, NULL, '2026-12-26 01:07:06', '2026-12-26 01:07:06', NULL);

INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (1, 'equipo', 'Equipo y permisos', '/equipo', 'UsersRound', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (2, 'bitacora', 'Bitácora de auditoría', '/bitacora', 'ScrollText', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (3, 'configuracion', 'Configuración', '/configuracion', 'Settings', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (4, 'papelera', 'Papelera', '/papelera', 'Trash2', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (5, 'cuenta', 'Mi cuenta y seguridad', '/cuenta', 'UserCog', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (6, 'fabricantes', 'Fabricantes', '/fabricantes', 'Factory', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (7, 'evaluacion', 'Evaluación de fabricantes', '/evaluacion-fabricantes', 'ClipboardCheck', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (8, 'compradores', 'Compradores', '/compradores', 'Users', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (9, 'membresias', 'Membresías', '/membresias', 'Crown', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (10, 'membresia', 'Mi membresía', '/mi-membresia', 'Crown', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (11, 'perfil_fabricante', 'Perfil del fabricante', '/perfil-fabricante', 'Factory', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (12, 'verificacion', 'Mi verificación', '/mi-verificacion', 'BadgeCheck', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (13, 'catalogo_moderacion', 'Catálogo y videos', '/catalogo-videos', 'Boxes', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (14, 'recomendaciones', 'Recomendaciones', '/recomendaciones', 'Star', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (15, 'mis_productos', 'Mis productos', '/mis-productos', 'Package', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (16, 'catalogo', 'Catálogo', '/catalogo', 'Package', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (17, 'recomendados', 'Recomendados para mí', '/recomendados', 'Star', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (18, 'favoritos', 'Mis favoritos', '/favoritos', 'Heart', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (19, 'fabricantes_verificados', 'Fabricantes verificados', '/fabricantes-verificados', 'Factory', true, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (20, 'cotizaciones', 'Cotizaciones', '/cotizaciones', 'FileText', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (21, 'mis_cotizaciones', 'Mis cotizaciones', '/mis-cotizaciones', 'FileText', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (22, 'solicitudes', 'Solicitudes de cotización', '/solicitudes', 'FileText', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (23, 'muestras', 'Muestras', '/muestras', 'PackageCheck', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (24, 'chat', 'Chat protegido', '/chat', 'MessageSquare', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (25, 'chat_revision', 'Chat · revisión', '/chat-revision', 'MessageSquareWarning', true, '2026-12-26 01:07:04', '2026-12-26 01:07:04');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (26, 'ordenes', 'Órdenes', '/ordenes', 'ShieldCheck', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (27, 'mis_ordenes', 'Mis órdenes', '/mis-ordenes', 'ShieldCheck', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (28, 'advance', 'ADVANCE CONTROL', '/advance-control', 'Banknote', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (29, 'mis_anticipos', 'Mis anticipos', '/mis-anticipos', 'Banknote', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (31, 'planificacion', 'Planificación', '/planificacion', 'CalendarRange', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (32, 'pagos_fabricante', 'Pagos y registro económico', '/pagos-fabricante', 'Wallet', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (34, 'envios', 'Embalaje y envío', '/embalaje-envio', 'PackageOpen', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (35, 'estado_cuenta', 'Estado de cuenta', '/estado-cuenta', 'Receipt', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (36, 'mis_proveedores', 'Mis proveedores', '/mis-proveedores', 'Handshake', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (37, 'mis_clientes', 'Mis clientes', '/mis-clientes', 'Users', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (38, 'panel', 'Centro de control', '/centro-control', 'LayoutDashboard', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (39, 'inicio', 'Inicio', '/inicio', 'Home', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (40, 'reportes', 'Reportes', '/reportes', 'BarChart3', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (41, 'referidos', 'Programa de referidos', '/referidos', 'Gift', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (42, 'recomienda', 'Recomienda y gana', '/recomienda-y-gana', 'Gift', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (43, 'comunicados', 'Comunicados', '/comunicados', 'Megaphone', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (44, 'ayuda', 'Ayuda y soporte', '/ayuda', 'LifeBuoy', true, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (45, 'casos', 'Reclamos y casos', '/casos', 'MessageSquareWarning', true, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (46, 'mis_casos', 'Reclamos y devoluciones', '/mis-casos', 'MessageSquareWarning', true, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (47, 'trading', 'Compras y trading', '/trading', 'ArrowRightLeft', true, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (48, 'mis_pagos', 'Mis pagos y saldos', '/mis-pagos', 'Wallet', true, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (30, 'recepcion', 'Recepción e inspección', '/recepcion', 'Truck', true, '2026-12-26 01:07:05', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (33, 'almacen', 'Almacén e inventario', '/almacen', 'Warehouse', true, '2026-12-26 01:07:05', '2026-12-26 01:07:06');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (49, 'exportacion', 'Consolidación y exportación', '/exportacion', 'Ship', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (50, 'seguimiento', 'Seguimiento de exportación', '/seguimiento-exportacion', 'MapPinned', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (51, 'publicidad', 'Publicidad', '/publicidad', 'Megaphone', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (52, 'mi_publicidad', 'Mi publicidad', '/mi-publicidad', 'Megaphone', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (53, 'asistente', 'Asistente de ayuda', '/asistente', 'Bot', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (54, 'whatsapp', 'WhatsApp Business', '/whatsapp', 'MessageCircle', true, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.modulos (id, clave, nombre, ruta, icono, activo, created_at, updated_at) VALUES (55, 'carrito', 'Mi carrito', '/carrito', 'ShoppingCart', true, '2026-12-26 01:07:08', '2026-12-26 01:07:08');

INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (1, 'comprador', 'Starter', 0.00, false, 'USD', 5, NULL, NULL, NULL, 'Básicas', NULL, 'Hasta 5 cotizaciones al mes', 1, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (2, 'comprador', 'Business', 49.00, false, 'USD', 20, NULL, NULL, NULL, 'Ampliadas', NULL, 'Hasta 20 cotizaciones al mes', 2, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (3, 'comprador', 'Premium', 129.00, false, 'USD', NULL, NULL, NULL, NULL, 'Prioritarias', NULL, 'Cotizaciones ilimitadas y atención prioritaria', 3, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (4, 'fabricante', 'Básico', 0.00, false, 'USD', NULL, 10, 60, 1, NULL, 1500, '10 productos · video hasta 1 min', 1, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (5, 'fabricante', 'Pro', 39.00, false, 'USD', NULL, 50, 180, 2, NULL, 5000, '50 productos · video hasta 3 min', 2, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.planes (id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion, orden, updated_by, created_at, updated_at) VALUES (6, 'fabricante', 'Premium', 89.00, false, 'USD', NULL, 200, 180, 3, NULL, 12000, '200 productos · video hasta 3 min · máxima recomendación', 3, NULL, '2026-12-26 01:07:03', '2026-12-26 01:07:03');

INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (1, 'solicitud_cotizacion', 'jcb_solicitud_cotizacion', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (2, 'cotizacion_respondida', 'jcb_cotizacion_respondida', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (3, 'muestra', 'jcb_muestra', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (4, 'anticipo_confirmado', 'jcb_anticipo_confirmado', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (5, 'avance_orden', 'jcb_avance_orden', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', true, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (6, 'mensaje_chat', 'jcb_mensaje_chat', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (7, 'caso', 'jcb_caso', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (8, 'membresia', 'jcb_membresia', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.plantillas_whatsapp (id, evento, nombre_meta, idioma, texto, activo, updated_by, created_at, updated_at) VALUES (9, 'novedades', 'jcb_novedades', 'es', 'Hola {nombre}, {aviso} Revisa el detalle en JCB CONECTA.', false, NULL, '2026-12-26 01:07:07', '2026-12-26 01:07:07');

INSERT INTO public.premios (id, nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at, deleted_at) VALUES (1, '1 mes del plan superior', 300, 'upgrade', 1, NULL, 'CF', true, 1, '2026-12-26 01:07:05', '2026-12-26 01:07:05', NULL);
INSERT INTO public.premios (id, nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at, deleted_at) VALUES (2, '3 meses del plan superior', 800, 'upgrade', 3, NULL, 'CF', true, 2, '2026-12-26 01:07:05', '2026-12-26 01:07:05', NULL);
INSERT INTO public.premios (id, nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at, deleted_at) VALUES (3, '12 meses del plan superior', 1500, 'upgrade', 12, NULL, 'CF', true, 3, '2026-12-26 01:07:05', '2026-12-26 01:07:05', NULL);
INSERT INTO public.premios (id, nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at, deleted_at) VALUES (4, 'Aviso prioritario de fabricantes nuevos (30 días)', 200, 'beneficio', NULL, 30, 'C', true, 4, '2026-12-26 01:07:05', '2026-12-26 01:07:05', NULL);
INSERT INTO public.premios (id, nombre, puntos, tipo, meses, dias, para, activo, orden, created_at, updated_at, deleted_at) VALUES (5, 'Destacado en recomendaciones (15 días)', 400, 'beneficio', NULL, 15, 'F', true, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', NULL);

INSERT INTO public.puntos_control (id, nombre, descripcion, activo, orden, created_at, updated_at) VALUES (1, 'Costuras', 'Puntadas parejas, sin hilos sueltos ni costuras abiertas.', true, 1, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.puntos_control (id, nombre, descripcion, activo, orden, created_at, updated_at) VALUES (2, 'Tallas', 'Medidas y etiqueta de talla según la ficha del producto.', true, 2, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.puntos_control (id, nombre, descripcion, activo, orden, created_at, updated_at) VALUES (3, 'Etiquetas', 'Etiquetas de marca, composición y cuidado completas y legibles.', true, 3, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.puntos_control (id, nombre, descripcion, activo, orden, created_at, updated_at) VALUES (4, 'Empaque', 'Prendas dobladas, embolsadas y en cajas rotuladas sin daños.', true, 4, '2026-12-26 01:07:06', '2026-12-26 01:07:06');

INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (8, 3, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (9, 4, 2, 'Control', NULL, 3, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (10, 4, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (11, 5, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (12, 6, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (13, 7, 2, 'Control', NULL, 3, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (14, 7, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (15, 8, 5, 'Cuenta', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (16, 9, 5, 'Cuenta', NULL, 2, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (25, 3, 6, 'Plataforma', NULL, 2, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (26, 3, 7, 'Plataforma', NULL, 2, 15, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (27, 3, 8, 'Plataforma', NULL, 2, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (28, 5, 6, 'Plataforma', NULL, 2, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (29, 5, 7, 'Plataforma', NULL, 2, 15, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (30, 5, 8, 'Plataforma', NULL, 2, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (32, 8, 10, 'Cuenta', NULL, 3, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (33, 9, 10, 'Cuenta', NULL, 2, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (34, 9, 11, 'Cuenta', NULL, 2, 30, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (35, 9, 12, 'Cuenta', NULL, 2, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (40, 3, 13, 'Plataforma', NULL, 2, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (41, 3, 14, 'Plataforma', NULL, 2, 50, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (42, 9, 15, 'Mi taller', NULL, 1, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (43, 8, 16, 'Mi cuenta', NULL, 1, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (44, 8, 17, 'Mi cuenta', NULL, 1, 30, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (45, 8, 18, 'Mi cuenta', NULL, 1, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (46, 8, 19, 'Mi cuenta', NULL, 1, 50, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (31, 4, 9, 'Plataforma', NULL, 2, 30, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (49, 3, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (50, 4, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (51, 5, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (52, 7, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (55, 3, 23, 'Operación', NULL, 1, 30, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (57, 3, 25, 'Operación', NULL, 1, 90, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (58, 8, 21, 'Mis compras', NULL, 2, 10, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (59, 8, 23, 'Mis compras', NULL, 2, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (60, 8, 24, 'Mis compras', NULL, 2, 50, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (61, 9, 22, 'Mi taller', NULL, 1, 30, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (62, 9, 23, 'Mi taller', NULL, 1, 40, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (63, 9, 24, 'Mi taller', NULL, 1, 60, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (66, 3, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (67, 4, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (68, 5, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (69, 7, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (70, 6, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (73, 5, 31, 'Operación', NULL, 1, 23, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (80, 6, 30, 'Operación', NULL, 1, 40, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (81, 7, 30, 'Operación', NULL, 1, 40, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (82, 8, 27, 'Mis compras', NULL, 2, 15, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (83, 8, 29, 'Mis compras', NULL, 2, 30, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (84, 9, 27, 'Mi taller', NULL, 1, 50, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (85, 9, 31, 'Mi taller', 'Planificación y capacidad', 1, 55, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (89, 5, 32, 'Operación', NULL, 1, 26, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (92, 6, 33, 'Operación', NULL, 1, 42, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (93, 7, 33, 'Operación', NULL, 1, 42, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (96, 6, 34, 'Operación', NULL, 1, 44, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (97, 7, 34, 'Operación', NULL, 1, 44, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (98, 8, 35, 'Mis compras', NULL, 2, 35, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (99, 8, 36, 'Mis compras', NULL, 2, 40, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (100, 9, 37, 'Mi taller', NULL, 1, 52, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (103, 3, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (104, 4, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (105, 5, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (106, 6, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (107, 7, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (110, 3, 41, 'Plataforma', NULL, 2, 60, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (113, 4, 40, 'Control', NULL, 3, 15, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (114, 3, 40, 'Control', NULL, 3, 15, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (117, 3, 43, 'Control', NULL, 3, 70, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (120, 3, 44, 'Control', 'Soporte (tickets)', 3, 75, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (121, 8, 39, 'Mi cuenta', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (122, 9, 39, 'Mi taller', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (123, 8, 42, 'Cuenta', NULL, 3, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (124, 9, 42, 'Cuenta', NULL, 2, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (125, 8, 44, 'Cuenta', NULL, 3, 95, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (126, 9, 44, 'Cuenta', NULL, 2, 95, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (1, 1, 2, 'Control', NULL, 3, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (88, 4, 32, 'Operación', NULL, 1, 26, '2026-12-26 01:07:05', '2026-12-26 01:07:06', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (2, 1, 1, 'Control', NULL, 3, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (3, 1, 3, 'Control', NULL, 3, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (4, 1, 4, 'Control', NULL, 3, 50, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (5, 1, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (6, 2, 2, 'Control', NULL, 3, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (7, 2, 5, 'Control', NULL, 3, 90, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (17, 1, 6, 'Plataforma', NULL, 2, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (18, 1, 7, 'Plataforma', NULL, 2, 15, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (19, 1, 8, 'Plataforma', NULL, 2, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (20, 1, 9, 'Plataforma', NULL, 2, 30, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (21, 2, 6, 'Plataforma', NULL, 2, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (22, 2, 7, 'Plataforma', NULL, 2, 15, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (23, 2, 8, 'Plataforma', NULL, 2, 20, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (24, 2, 9, 'Plataforma', NULL, 2, 30, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (36, 1, 13, 'Plataforma', NULL, 2, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (37, 1, 14, 'Plataforma', NULL, 2, 50, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (38, 2, 13, 'Plataforma', NULL, 2, 40, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (39, 2, 14, 'Plataforma', NULL, 2, 50, '2026-12-26 01:07:03', '2026-12-26 01:07:03', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (47, 1, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (48, 2, 20, 'Operación', NULL, 1, 20, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (53, 1, 23, 'Operación', NULL, 1, 30, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (54, 2, 23, 'Operación', NULL, 1, 30, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (56, 1, 25, 'Operación', NULL, 1, 90, '2026-12-26 01:07:04', '2026-12-26 01:07:04', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (64, 1, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (65, 2, 26, 'Operación', NULL, 1, 22, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (71, 1, 31, 'Operación', NULL, 1, 23, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (72, 2, 31, 'Operación', NULL, 1, 23, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (78, 1, 30, 'Operación', NULL, 1, 40, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (79, 2, 30, 'Operación', NULL, 1, 40, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (86, 1, 32, 'Operación', NULL, 1, 26, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (87, 2, 32, 'Operación', NULL, 1, 26, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (90, 1, 33, 'Operación', NULL, 1, 42, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (91, 2, 33, 'Operación', NULL, 1, 42, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (94, 1, 34, 'Operación', NULL, 1, 44, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (95, 2, 34, 'Operación', NULL, 1, 44, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (101, 1, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (102, 2, 38, 'Operación', NULL, 1, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (108, 1, 41, 'Plataforma', NULL, 2, 60, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (109, 2, 41, 'Plataforma', NULL, 2, 60, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (111, 1, 40, 'Control', NULL, 3, 15, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (112, 2, 40, 'Control', NULL, 3, 15, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (115, 1, 43, 'Control', NULL, 3, 70, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (116, 2, 43, 'Control', NULL, 3, 70, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (118, 1, 44, 'Control', 'Soporte (tickets)', 3, 75, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (119, 2, 44, 'Control', 'Soporte (tickets)', 3, 75, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (74, 1, 28, 'Operación', NULL, 1, 25, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (75, 2, 28, 'Operación', NULL, 1, 25, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (127, 1, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (128, 2, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (129, 3, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (130, 4, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (131, 5, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (132, 6, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (133, 7, 45, 'Operación', NULL, 1, 23, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (134, 8, 46, 'Mis compras', NULL, 2, 16, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (135, 9, 46, 'Mi taller', NULL, 1, 51, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (136, 1, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (137, 2, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (138, 5, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (139, 4, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (140, 6, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (141, 7, 47, 'Operación', NULL, 1, 27, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (142, 9, 48, 'Mi taller', NULL, 1, 53, '2026-12-26 01:07:06', '2026-12-26 01:07:06', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (143, 1, 49, 'Operación', NULL, 1, 45, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (144, 2, 49, 'Operación', NULL, 1, 45, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (145, 7, 49, 'Operación', NULL, 1, 45, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (146, 6, 49, 'Operación', NULL, 1, 45, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (147, 8, 50, 'Mis compras', NULL, 2, 17, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (148, 1, 51, 'Plataforma', NULL, 2, 35, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (149, 2, 51, 'Plataforma', NULL, 2, 35, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (150, 3, 51, 'Plataforma', NULL, 2, 35, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (151, 4, 51, 'Plataforma', NULL, 2, 35, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (152, 9, 52, 'Cuenta', NULL, 2, 22, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (153, 1, 53, 'Plataforma', NULL, 2, 70, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (154, 2, 53, 'Plataforma', NULL, 2, 70, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (155, 3, 53, 'Plataforma', NULL, 2, 70, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (156, 1, 54, 'Plataforma', NULL, 2, 75, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (76, 4, 28, 'Operación', NULL, 1, 25, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'editar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (77, 5, 28, 'Operación', NULL, 1, 25, '2026-12-26 01:07:05', '2026-12-26 01:07:05', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (157, 2, 54, 'Plataforma', NULL, 2, 75, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'aprobar');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (158, 3, 54, 'Plataforma', NULL, 2, 75, '2026-12-26 01:07:07', '2026-12-26 01:07:07', 'ver');
INSERT INTO public.rol_modulo (id, rol_id, modulo_id, seccion, titulo, orden_seccion, orden, created_at, updated_at, nivel) VALUES (159, 8, 55, 'Mis compras', NULL, 2, 5, '2026-12-26 01:07:08', '2026-12-26 01:07:08', 'editar');

INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (1, 'administrador', 'Administrador', 'interno', 'Acceso total a la plataforma', 1, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (2, 'gerencia', 'Gerencia', 'interno', 'Supervisión de la operación', 2, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (3, 'comercial', 'Comercial', 'interno', 'Cotizaciones, catálogo, chat y cuentas', 3, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (4, 'finanzas', 'Finanzas', 'interno', 'Anticipos y pagos', 4, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (5, 'compras', 'Compras', 'interno', 'Órdenes y fabricantes', 5, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (6, 'almacen', 'Almacén', 'interno', 'Recepción y almacén', 6, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (7, 'exportaciones', 'Exportaciones', 'interno', 'Embalaje, envío y logística', 7, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (8, 'comprador', 'Comprador', 'comprador', 'Empresa compradora', 8, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.roles (id, clave, nombre, tipo, descripcion, orden, created_at, updated_at) VALUES (9, 'fabricante', 'Fabricante', 'fabricante', 'Fabricante de Gamarra', 9, '2026-12-26 01:07:03', '2026-12-26 01:07:03');

INSERT INTO public.secuencias (clave, ultimo, created_at, updated_at) VALUES ('F2-1-niveles', 1, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.secuencias (clave, ultimo, created_at, updated_at) VALUES ('F2-2-niveles', 1, '2026-12-26 01:07:06', '2026-12-26 01:07:06');
INSERT INTO public.secuencias (clave, ultimo, created_at, updated_at) VALUES ('F2-5-niveles', 1, '2026-12-26 01:07:07', '2026-12-26 01:07:07');

INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (1, 'ficha_ruc', 'fabricante', 'Ficha RUC vigente (SUNAT)', true, 1, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (2, 'documento_representante', 'fabricante', 'Documento del representante', true, 2, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (7, 'registro_mercantil', 'comprador', 'Registro mercantil / RIF', true, 1, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (8, 'cedula_representante', 'comprador', 'Cédula del representante', true, 2, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (4, 'muestras_producto', 'fabricante', 'Muestras de producto', false, 9, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (5, 'referencias_fabricante', 'fabricante', 'Referencias comerciales', false, 10, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (6, 'declaracion_cumplimiento', 'fabricante', 'Declaración de cumplimiento', false, 11, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (11, 'constancia_cuenta', 'fabricante', 'Constancia o estado de cuenta bancaria', false, 5, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (12, 'constancia_detracciones', 'fabricante', 'Constancia de la cuenta de detracciones (Banco de la Nación)', false, 6, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (13, 'registro_marca', 'fabricante', 'Registro de marca o autorización de uso (Indecopi)', false, 7, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (14, 'logo_marca', 'fabricante', 'Logo de la marca', false, 8, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (10, 'carta_responsabilidad', 'fabricante', 'Carta de responsabilidad de servicios', true, 4, '2026-12-26 01:07:07', '2026-12-26 01:07:08');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (3, 'fotos_taller', 'fabricante', 'Foto del local o fábrica', true, 3, '2026-12-26 01:07:03', '2026-12-26 01:07:08');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (9, 'referencias_comprador', 'comprador', 'Referencias comerciales', false, 5, '2026-12-26 01:07:03', '2026-12-26 01:07:03');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (15, 'carta_comprador', 'comprador', 'Carta de responsabilidad de servicios', true, 3, '2026-12-26 01:07:08', '2026-12-26 01:07:08');
INSERT INTO public.tipos_documento (id, clave, aplica_a, nombre, obligatorio_registro, orden, created_at, updated_at) VALUES (16, 'foto_local', 'comprador', 'Foto de la tienda o local', false, 4, '2026-12-26 01:07:08', '2026-12-26 01:07:08');

INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (1, 'Aérea', 'Preparación en Lima', true, 1, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (2, 'Aérea', 'Salida del aeropuerto de Lima', true, 2, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (3, 'Aérea', 'Tránsito por tercer país (Panamá)', true, 3, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (4, 'Aérea', 'Llegada a Venezuela', true, 4, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (5, 'Marítima', 'Preparación en Lima', true, 1, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (6, 'Marítima', 'Embarque en el Callao', true, 2, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (7, 'Marítima', 'Tránsito internacional', true, 3, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (8, 'Marítima', 'Arribo a La Guaira', true, 4, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (9, 'Terrestre', 'Preparación en Lima', true, 1, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (10, 'Terrestre', 'Salida de Lima', true, 2, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (11, 'Terrestre', 'Paso de frontera (Tumbes, Cúcuta)', true, 3, '2026-12-26 01:07:07', '2026-12-26 01:07:07');
INSERT INTO public.tramos_exportacion (id, via, nombre, activo, orden, created_at, updated_at) VALUES (12, 'Terrestre', 'Llegada a Venezuela', true, 4, '2026-12-26 01:07:07', '2026-12-26 01:07:07');

INSERT INTO public.tributos (id, pais, nombre, tasa, base, nota, activo, orden, created_at, updated_at) VALUES (1, 'Perú', 'IGV en la exportación', NULL, 'mercaderia', 'Por definir con el contador de JCB: si la venta sale como exportación o con IGV.', false, 1, '2026-12-26 01:07:08', '2026-12-26 01:07:08');
INSERT INTO public.tributos (id, pais, nombre, tasa, base, nota, activo, orden, created_at, updated_at) VALUES (2, 'Venezuela', 'Arancel de importación', NULL, 'cif', 'Depende de la partida arancelaria de la prenda. Por definir con el agente de aduana.', false, 2, '2026-12-26 01:07:08', '2026-12-26 01:07:08');
INSERT INTO public.tributos (id, pais, nombre, tasa, base, nota, activo, orden, created_at, updated_at) VALUES (3, 'Venezuela', 'Tasa por servicios de aduana', NULL, 'cif', 'Por definir con el agente de aduana.', false, 3, '2026-12-26 01:07:08', '2026-12-26 01:07:08');
INSERT INTO public.tributos (id, pais, nombre, tasa, base, nota, activo, orden, created_at, updated_at) VALUES (4, 'Venezuela', 'IVA de importación', NULL, 'cif_tributos', 'Se calcula sobre el valor en aduana más los tributos anteriores. Por definir con el agente de aduana.', false, 4, '2026-12-26 01:07:08', '2026-12-26 01:07:08');

INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (1, 'A-01', false, true, 1, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (2, 'A-02', false, true, 2, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (3, 'B-01', false, true, 3, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (4, 'B-02', false, true, 4, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (5, 'C-01', false, true, 5, '2026-12-26 01:07:05', '2026-12-26 01:07:05');
INSERT INTO public.ubicaciones (id, codigo, es_despacho, activa, orden, created_at, updated_at) VALUES (6, 'Zona de despacho', true, true, 6, '2026-12-26 01:07:05', '2026-12-26 01:07:05');

SELECT pg_catalog.setval('public.ajustes_fabricante_id_seq', 1, false);

SELECT pg_catalog.setval('public.almacen_movimientos_id_seq', 1, false);

SELECT pg_catalog.setval('public.anticipos_id_seq', 1, false);

SELECT pg_catalog.setval('public.bitacora_id_seq', 1, false);

SELECT pg_catalog.setval('public.calificaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.canjes_id_seq', 1, false);

SELECT pg_catalog.setval('public.carrito_items_id_seq', 1, false);

SELECT pg_catalog.setval('public.caso_mensajes_id_seq', 1, false);

SELECT pg_catalog.setval('public.casos_id_seq', 1, false);

SELECT pg_catalog.setval('public.categorias_id_seq', 9, true);

SELECT pg_catalog.setval('public.chat_apelaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.chat_hilos_id_seq', 1, false);

SELECT pg_catalog.setval('public.chat_mensajes_id_seq', 1, false);

SELECT pg_catalog.setval('public.cobros_id_seq', 1, false);

SELECT pg_catalog.setval('public.compradores_id_seq', 1, false);

SELECT pg_catalog.setval('public.comunicados_id_seq', 1, false);

SELECT pg_catalog.setval('public.configuracion_id_seq', 32, true);

SELECT pg_catalog.setval('public.conocimiento_id_seq', 14, true);

SELECT pg_catalog.setval('public.consentimientos_id_seq', 1, false);

SELECT pg_catalog.setval('public.consolidado_orden_id_seq', 1, false);

SELECT pg_catalog.setval('public.consolidado_tramos_id_seq', 1, false);

SELECT pg_catalog.setval('public.consolidados_id_seq', 1, false);

SELECT pg_catalog.setval('public.consultas_asistente_id_seq', 1, false);

SELECT pg_catalog.setval('public.contraofertas_id_seq', 1, false);

SELECT pg_catalog.setval('public.contrataciones_publicidad_id_seq', 1, false);

SELECT pg_catalog.setval('public.cotizacion_escalas_id_seq', 1, false);

SELECT pg_catalog.setval('public.cotizacion_variantes_id_seq', 1, false);

SELECT pg_catalog.setval('public.cotizaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.cupones_id_seq', 1, false);

SELECT pg_catalog.setval('public.direcciones_entrega_id_seq', 1, false);

SELECT pg_catalog.setval('public.dispositivos_id_seq', 1, false);

SELECT pg_catalog.setval('public.documentos_exportacion_id_seq', 1, false);

SELECT pg_catalog.setval('public.empresa_documentos_id_seq', 1, false);

SELECT pg_catalog.setval('public.enlaces_pago_id_seq', 1, false);

SELECT pg_catalog.setval('public.envios_id_seq', 1, false);

SELECT pg_catalog.setval('public.espacios_publicidad_id_seq', 3, true);

SELECT pg_catalog.setval('public.evaluacion_criterios_id_seq', 4, true);

SELECT pg_catalog.setval('public.fabricante_evaluaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.fabricantes_id_seq', 1, false);

SELECT pg_catalog.setval('public.failed_jobs_id_seq', 1, false);

SELECT pg_catalog.setval('public.favoritos_id_seq', 1, false);

SELECT pg_catalog.setval('public.feriados_id_seq', 32, true);

SELECT pg_catalog.setval('public.incidencias_id_seq', 1, false);

SELECT pg_catalog.setval('public.inspeccion_puntos_id_seq', 1, false);

SELECT pg_catalog.setval('public.inspecciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.invitaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.jobs_id_seq', 1, false);

SELECT pg_catalog.setval('public.mensajes_whatsapp_id_seq', 1, false);

SELECT pg_catalog.setval('public.migrations_id_seq', 42, true);

SELECT pg_catalog.setval('public.modulos_id_seq', 55, true);

SELECT pg_catalog.setval('public.muestras_id_seq', 1, false);

SELECT pg_catalog.setval('public.notificaciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.orden_evidencias_id_seq', 1, false);

SELECT pg_catalog.setval('public.orden_hitos_id_seq', 1, false);

SELECT pg_catalog.setval('public.orden_terminos_id_seq', 1, false);

SELECT pg_catalog.setval('public.ordenes_compra_nacionales_id_seq', 1, false);

SELECT pg_catalog.setval('public.ordenes_id_seq', 1, false);

SELECT pg_catalog.setval('public.pagos_fabricante_id_seq', 1, false);

SELECT pg_catalog.setval('public.personal_access_tokens_id_seq', 1, false);

SELECT pg_catalog.setval('public.planes_id_seq', 6, true);

SELECT pg_catalog.setval('public.plantillas_whatsapp_id_seq', 9, true);

SELECT pg_catalog.setval('public.preferencias_notificacion_id_seq', 1, false);

SELECT pg_catalog.setval('public.premios_id_seq', 5, true);

SELECT pg_catalog.setval('public.primeros_pasos_id_seq', 1, false);

SELECT pg_catalog.setval('public.producto_imagenes_id_seq', 1, false);

SELECT pg_catalog.setval('public.producto_variantes_id_seq', 1, false);

SELECT pg_catalog.setval('public.producto_vistas_id_seq', 1, false);

SELECT pg_catalog.setval('public.productos_id_seq', 1, false);

SELECT pg_catalog.setval('public.puntos_control_id_seq', 4, true);

SELECT pg_catalog.setval('public.recepciones_id_seq', 1, false);

SELECT pg_catalog.setval('public.referidos_id_seq', 1, false);

SELECT pg_catalog.setval('public.rol_modulo_id_seq', 159, true);

SELECT pg_catalog.setval('public.roles_id_seq', 9, true);

SELECT pg_catalog.setval('public.solicitudes_pago_fabricante_id_seq', 1, false);

SELECT pg_catalog.setval('public.solicitudes_plan_id_seq', 1, false);

SELECT pg_catalog.setval('public.ticket_mensajes_id_seq', 1, false);

SELECT pg_catalog.setval('public.tickets_id_seq', 1, false);

SELECT pg_catalog.setval('public.tipos_cambio_id_seq', 1, false);

SELECT pg_catalog.setval('public.tipos_documento_id_seq', 16, true);

SELECT pg_catalog.setval('public.tramos_exportacion_id_seq', 12, true);

SELECT pg_catalog.setval('public.tributos_id_seq', 4, true);

SELECT pg_catalog.setval('public.ubicaciones_id_seq', 6, true);

SELECT pg_catalog.setval('public.users_id_seq', 1, false);

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bitacora
    ADD CONSTRAINT bitacora_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.calificaciones
    ADD CONSTRAINT calificaciones_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.calificaciones
    ADD CONSTRAINT calificaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canjes
    ADD CONSTRAINT canjes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.carrito_items
    ADD CONSTRAINT carrito_items_comprador_id_producto_id_unique UNIQUE (comprador_id, producto_id);

ALTER TABLE ONLY public.carrito_items
    ADD CONSTRAINT carrito_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.caso_mensajes
    ADD CONSTRAINT caso_mensajes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_incidencia_id_unique UNIQUE (incidencia_id);

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_nombre_unique UNIQUE (nombre);

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.chat_apelaciones
    ADD CONSTRAINT chat_apelaciones_mensaje_id_unique UNIQUE (mensaje_id);

ALTER TABLE ONLY public.chat_apelaciones
    ADD CONSTRAINT chat_apelaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.chat_hilos
    ADD CONSTRAINT chat_hilos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.chat_hilos
    ADD CONSTRAINT chat_hilos_unico UNIQUE (comprador_id, fabricante_id, referencia_tipo, referencia_id);

ALTER TABLE ONLY public.chat_mensajes
    ADD CONSTRAINT chat_mensajes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_solicitud_plan_id_unique UNIQUE (solicitud_plan_id);

ALTER TABLE ONLY public.compradores
    ADD CONSTRAINT compradores_codigo_referido_unique UNIQUE (codigo_referido);

ALTER TABLE ONLY public.compradores
    ADD CONSTRAINT compradores_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.comunicados
    ADD CONSTRAINT comunicados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracion
    ADD CONSTRAINT configuracion_clave_unique UNIQUE (clave);

ALTER TABLE ONLY public.configuracion
    ADD CONSTRAINT configuracion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.conocimiento
    ADD CONSTRAINT conocimiento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_user_id_documento_version_unique UNIQUE (user_id, documento, version);

ALTER TABLE ONLY public.consolidado_orden
    ADD CONSTRAINT consolidado_orden_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.consolidado_orden
    ADD CONSTRAINT consolidado_orden_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.consolidado_tramos
    ADD CONSTRAINT consolidado_tramos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.consolidados
    ADD CONSTRAINT consolidados_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.consolidados
    ADD CONSTRAINT consolidados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.consultas_asistente
    ADD CONSTRAINT consultas_asistente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contraofertas
    ADD CONSTRAINT contraofertas_cotizacion_id_unique UNIQUE (cotizacion_id);

ALTER TABLE ONLY public.contraofertas
    ADD CONSTRAINT contraofertas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cotizacion_escalas
    ADD CONSTRAINT cotizacion_escalas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cotizacion_variantes
    ADD CONSTRAINT cotizacion_variantes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cupones
    ADD CONSTRAINT cupones_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.cupones
    ADD CONSTRAINT cupones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.direcciones_entrega
    ADD CONSTRAINT direcciones_entrega_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.dispositivos
    ADD CONSTRAINT dispositivos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.dispositivos
    ADD CONSTRAINT dispositivos_token_push_unique UNIQUE (token_push);

ALTER TABLE ONLY public.documentos_exportacion
    ADD CONSTRAINT documentos_exportacion_consolidado_id_tipo_unique UNIQUE (consolidado_id, tipo);

ALTER TABLE ONLY public.documentos_exportacion
    ADD CONSTRAINT documentos_exportacion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.empresa_documentos
    ADD CONSTRAINT empresa_documentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.enlaces_pago
    ADD CONSTRAINT enlaces_pago_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.enlaces_pago
    ADD CONSTRAINT enlaces_pago_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.envios
    ADD CONSTRAINT envios_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.envios
    ADD CONSTRAINT envios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.espacios_publicidad
    ADD CONSTRAINT espacios_publicidad_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.espacios_publicidad
    ADD CONSTRAINT espacios_publicidad_ubicacion_unique UNIQUE (ubicacion);

ALTER TABLE ONLY public.evaluacion_criterios
    ADD CONSTRAINT evaluacion_criterios_clave_unique UNIQUE (clave);

ALTER TABLE ONLY public.evaluacion_criterios
    ADD CONSTRAINT evaluacion_criterios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fabricante_evaluaciones
    ADD CONSTRAINT fabricante_evaluaciones_fabricante_id_criterio_id_unique UNIQUE (fabricante_id, criterio_id);

ALTER TABLE ONLY public.fabricante_evaluaciones
    ADD CONSTRAINT fabricante_evaluaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fabricantes
    ADD CONSTRAINT fabricantes_codigo_referido_unique UNIQUE (codigo_referido);

ALTER TABLE ONLY public.fabricantes
    ADD CONSTRAINT fabricantes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.favoritos
    ADD CONSTRAINT favoritos_comprador_id_producto_id_unique UNIQUE (comprador_id, producto_id);

ALTER TABLE ONLY public.favoritos
    ADD CONSTRAINT favoritos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.feriados
    ADD CONSTRAINT feriados_fecha_unique UNIQUE (fecha);

ALTER TABLE ONLY public.feriados
    ADD CONSTRAINT feriados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspeccion_puntos
    ADD CONSTRAINT inspeccion_puntos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_recepcion_id_unique UNIQUE (recepcion_id);

ALTER TABLE ONLY public.invitaciones
    ADD CONSTRAINT invitaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.invitaciones
    ADD CONSTRAINT invitaciones_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.mensajes_whatsapp
    ADD CONSTRAINT mensajes_whatsapp_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.modulos
    ADD CONSTRAINT modulos_clave_unique UNIQUE (clave);

ALTER TABLE ONLY public.modulos
    ADD CONSTRAINT modulos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.muestras
    ADD CONSTRAINT muestras_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.muestras
    ADD CONSTRAINT muestras_cotizacion_id_unique UNIQUE (cotizacion_id);

ALTER TABLE ONLY public.muestras
    ADD CONSTRAINT muestras_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orden_evidencias
    ADD CONSTRAINT orden_evidencias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orden_hitos
    ADD CONSTRAINT orden_hitos_orden_id_numero_unique UNIQUE (orden_id, numero);

ALTER TABLE ONLY public.orden_hitos
    ADD CONSTRAINT orden_hitos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orden_terminos
    ADD CONSTRAINT orden_terminos_orden_id_parte_unique UNIQUE (orden_id, parte);

ALTER TABLE ONLY public.orden_terminos
    ADD CONSTRAINT orden_terminos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_cotizacion_id_unique UNIQUE (cotizacion_id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pagos_fabricante
    ADD CONSTRAINT pagos_fabricante_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_creation_tokens
    ADD CONSTRAINT password_creation_tokens_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_token_unique UNIQUE (token);

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.planes
    ADD CONSTRAINT planes_tipo_nombre_unique UNIQUE (tipo, nombre);

ALTER TABLE ONLY public.plantillas_whatsapp
    ADD CONSTRAINT plantillas_whatsapp_evento_unique UNIQUE (evento);

ALTER TABLE ONLY public.plantillas_whatsapp
    ADD CONSTRAINT plantillas_whatsapp_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.preferencias_notificacion
    ADD CONSTRAINT preferencias_notificacion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.preferencias_notificacion
    ADD CONSTRAINT preferencias_notificacion_user_id_evento_unique UNIQUE (user_id, evento);

ALTER TABLE ONLY public.premios
    ADD CONSTRAINT premios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.primeros_pasos
    ADD CONSTRAINT primeros_pasos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.primeros_pasos
    ADD CONSTRAINT primeros_pasos_user_id_paso_unique UNIQUE (user_id, paso);

ALTER TABLE ONLY public.producto_imagenes
    ADD CONSTRAINT producto_imagenes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.producto_variantes
    ADD CONSTRAINT producto_variantes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.producto_vistas
    ADD CONSTRAINT producto_vistas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.puntos_control
    ADD CONSTRAINT puntos_control_nombre_unique UNIQUE (nombre);

ALTER TABLE ONLY public.puntos_control
    ADD CONSTRAINT puntos_control_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recepciones
    ADD CONSTRAINT recepciones_lote_unique UNIQUE (lote);

ALTER TABLE ONLY public.recepciones
    ADD CONSTRAINT recepciones_orden_id_unique UNIQUE (orden_id);

ALTER TABLE ONLY public.recepciones
    ADD CONSTRAINT recepciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.referidos
    ADD CONSTRAINT referidos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rol_modulo
    ADD CONSTRAINT rol_modulo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rol_modulo
    ADD CONSTRAINT rol_modulo_rol_id_modulo_id_unique UNIQUE (rol_id, modulo_id);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_clave_unique UNIQUE (clave);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.secuencias
    ADD CONSTRAINT secuencias_pkey PRIMARY KEY (clave);

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_pago_fabricante_id_unique UNIQUE (pago_fabricante_id);

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.solicitudes_plan
    ADD CONSTRAINT solicitudes_plan_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ticket_mensajes
    ADD CONSTRAINT ticket_mensajes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tipos_cambio
    ADD CONSTRAINT tipos_cambio_fecha_unique UNIQUE (fecha);

ALTER TABLE ONLY public.tipos_cambio
    ADD CONSTRAINT tipos_cambio_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tipos_documento
    ADD CONSTRAINT tipos_documento_clave_unique UNIQUE (clave);

ALTER TABLE ONLY public.tipos_documento
    ADD CONSTRAINT tipos_documento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tramos_exportacion
    ADD CONSTRAINT tramos_exportacion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tramos_exportacion
    ADD CONSTRAINT tramos_exportacion_via_nombre_unique UNIQUE (via, nombre);

ALTER TABLE ONLY public.tributos
    ADD CONSTRAINT tributos_pais_nombre_unique UNIQUE (pais, nombre);

ALTER TABLE ONLY public.tributos
    ADD CONSTRAINT tributos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ubicaciones
    ADD CONSTRAINT ubicaciones_codigo_unique UNIQUE (codigo);

ALTER TABLE ONLY public.ubicaciones
    ADD CONSTRAINT ubicaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

CREATE INDEX ajustes_fabricante_estado_index ON public.ajustes_fabricante USING btree (estado);

CREATE INDEX almacen_movimientos_orden_id_color_talla_index ON public.almacen_movimientos USING btree (orden_id, color, talla);

CREATE INDEX almacen_movimientos_orden_id_tipo_index ON public.almacen_movimientos USING btree (orden_id, tipo);

CREATE INDEX anticipos_estado_index ON public.anticipos USING btree (estado);

CREATE INDEX anticipos_referencia_clave_index ON public.anticipos USING btree (referencia_clave);

CREATE INDEX bitacora_entidad_tipo_entidad_id_index ON public.bitacora USING btree (entidad_tipo, entidad_id);

CREATE INDEX bitacora_fecha_index ON public.bitacora USING btree (fecha);

CREATE INDEX bitacora_modulo_index ON public.bitacora USING btree (modulo);

CREATE INDEX calificaciones_fabricante_id_index ON public.calificaciones USING btree (fabricante_id);

CREATE INDEX canjes_empresa_type_empresa_id_index ON public.canjes USING btree (empresa_type, empresa_id);

CREATE INDEX casos_estado_index ON public.casos USING btree (estado);

CREATE INDEX chat_mensajes_estado_index ON public.chat_mensajes USING btree (estado);

CREATE INDEX chat_mensajes_hilo_id_id_index ON public.chat_mensajes USING btree (hilo_id, id);

CREATE INDEX cobros_empresa_type_empresa_id_index ON public.cobros USING btree (empresa_type, empresa_id);

CREATE INDEX cobros_estado_index ON public.cobros USING btree (estado);

CREATE INDEX compradores_estado_index ON public.compradores USING btree (estado);

CREATE INDEX compradores_rif_index ON public.compradores USING btree (rif);

CREATE INDEX consolidados_estado_index ON public.consolidados USING btree (estado);

CREATE INDEX consultas_asistente_created_at_index ON public.consultas_asistente USING btree (created_at);

CREATE INDEX consultas_asistente_empresa_type_empresa_id_index ON public.consultas_asistente USING btree (empresa_type, empresa_id);

CREATE INDEX contrataciones_publicidad_espacio_id_desde_hasta_index ON public.contrataciones_publicidad USING btree (espacio_id, desde, hasta);

CREATE INDEX contrataciones_publicidad_estado_index ON public.contrataciones_publicidad USING btree (estado);

CREATE INDEX cotizaciones_comprador_id_created_at_index ON public.cotizaciones USING btree (comprador_id, created_at);

CREATE INDEX cotizaciones_fabricante_id_estado_index ON public.cotizaciones USING btree (fabricante_id, estado);

CREATE INDEX dispositivos_user_id_index ON public.dispositivos USING btree (user_id);

CREATE INDEX empresa_documentos_documentable_type_documentable_id_index ON public.empresa_documentos USING btree (documentable_type, documentable_id);

CREATE INDEX enlaces_pago_empresa_type_empresa_id_index ON public.enlaces_pago USING btree (empresa_type, empresa_id);

CREATE INDEX fabricantes_estado_index ON public.fabricantes USING btree (estado);

CREATE INDEX fabricantes_ruc_index ON public.fabricantes USING btree (ruc);

CREATE INDEX mensajes_whatsapp_created_at_index ON public.mensajes_whatsapp USING btree (created_at);

CREATE INDEX mensajes_whatsapp_estado_index ON public.mensajes_whatsapp USING btree (estado);

CREATE INDEX notificaciones_user_id_leida_at_index ON public.notificaciones USING btree (user_id, leida_at);

CREATE INDEX ordenes_saldo_referencia_clave_index ON public.ordenes USING btree (saldo_referencia_clave);

CREATE INDEX pagos_fabricante_orden_id_index ON public.pagos_fabricante USING btree (orden_id);

CREATE INDEX personal_access_tokens_expires_at_index ON public.personal_access_tokens USING btree (expires_at);

CREATE INDEX personal_access_tokens_tokenable_type_tokenable_id_index ON public.personal_access_tokens USING btree (tokenable_type, tokenable_id);

CREATE INDEX producto_variantes_producto_id_color_talla_index ON public.producto_variantes USING btree (producto_id, color, talla);

CREATE INDEX producto_vistas_producto_id_fecha_index ON public.producto_vistas USING btree (producto_id, fecha);

CREATE INDEX productos_estado_categoria_id_index ON public.productos USING btree (estado, categoria_id);

CREATE INDEX referidos_empresa_type_empresa_id_index ON public.referidos USING btree (empresa_type, empresa_id);

CREATE INDEX referidos_estado_index ON public.referidos USING btree (estado);

CREATE INDEX referidos_referente_type_referente_id_index ON public.referidos USING btree (referente_type, referente_id);

CREATE INDEX solicitudes_pago_fabricante_estado_index ON public.solicitudes_pago_fabricante USING btree (estado);

CREATE INDEX solicitudes_plan_empresa_type_empresa_id_index ON public.solicitudes_plan USING btree (empresa_type, empresa_id);

CREATE INDEX solicitudes_plan_estado_index ON public.solicitudes_plan USING btree (estado);

CREATE INDEX tickets_empresa_type_empresa_id_index ON public.tickets USING btree (empresa_type, empresa_id);

CREATE INDEX tickets_estado_index ON public.tickets USING btree (estado);

CREATE INDEX users_comprador_id_index ON public.users USING btree (comprador_id);

CREATE INDEX users_fabricante_id_index ON public.users USING btree (fabricante_id);

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_caso_id_foreign FOREIGN KEY (caso_id) REFERENCES public.casos(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_decidido_por_foreign FOREIGN KEY (decidido_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ajustes_fabricante
    ADD CONSTRAINT ajustes_fabricante_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_decidido_por_foreign FOREIGN KEY (decidido_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_recepcion_id_foreign FOREIGN KEY (recepcion_id) REFERENCES public.recepciones(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_registrado_por_foreign FOREIGN KEY (registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_revierte_id_foreign FOREIGN KEY (revierte_id) REFERENCES public.almacen_movimientos(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.almacen_movimientos
    ADD CONSTRAINT almacen_movimientos_ubicacion_id_foreign FOREIGN KEY (ubicacion_id) REFERENCES public.ubicaciones(id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_confirmado_por_foreign FOREIGN KEY (confirmado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_orden_sugerida_id_foreign FOREIGN KEY (orden_sugerida_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_verificado_por_foreign FOREIGN KEY (verificado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.anticipos
    ADD CONSTRAINT anticipos_vinculado_por_foreign FOREIGN KEY (vinculado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.bitacora
    ADD CONSTRAINT bitacora_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.calificaciones
    ADD CONSTRAINT calificaciones_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.calificaciones
    ADD CONSTRAINT calificaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.calificaciones
    ADD CONSTRAINT calificaciones_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canjes
    ADD CONSTRAINT canjes_premio_id_foreign FOREIGN KEY (premio_id) REFERENCES public.premios(id);

ALTER TABLE ONLY public.canjes
    ADD CONSTRAINT canjes_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.carrito_items
    ADD CONSTRAINT carrito_items_agregado_por_foreign FOREIGN KEY (agregado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.carrito_items
    ADD CONSTRAINT carrito_items_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.carrito_items
    ADD CONSTRAINT carrito_items_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.caso_mensajes
    ADD CONSTRAINT caso_mensajes_caso_id_foreign FOREIGN KEY (caso_id) REFERENCES public.casos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.caso_mensajes
    ADD CONSTRAINT caso_mensajes_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_area_rol_id_foreign FOREIGN KEY (area_rol_id) REFERENCES public.roles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_resuelto_por_foreign FOREIGN KEY (resuelto_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.casos
    ADD CONSTRAINT casos_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.chat_apelaciones
    ADD CONSTRAINT chat_apelaciones_mensaje_id_foreign FOREIGN KEY (mensaje_id) REFERENCES public.chat_mensajes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_apelaciones
    ADD CONSTRAINT chat_apelaciones_resuelta_por_foreign FOREIGN KEY (resuelta_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.chat_hilos
    ADD CONSTRAINT chat_hilos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.chat_hilos
    ADD CONSTRAINT chat_hilos_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.chat_mensajes
    ADD CONSTRAINT chat_mensajes_hilo_id_foreign FOREIGN KEY (hilo_id) REFERENCES public.chat_hilos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_mensajes
    ADD CONSTRAINT chat_mensajes_revisado_por_foreign FOREIGN KEY (revisado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.chat_mensajes
    ADD CONSTRAINT chat_mensajes_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_cupon_id_foreign FOREIGN KEY (cupon_id) REFERENCES public.cupones(id);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_plan_actual_id_foreign FOREIGN KEY (plan_actual_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_resuelto_por_foreign FOREIGN KEY (resuelto_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cobros
    ADD CONSTRAINT cobros_solicitud_plan_id_foreign FOREIGN KEY (solicitud_plan_id) REFERENCES public.solicitudes_plan(id);

ALTER TABLE ONLY public.compradores
    ADD CONSTRAINT compradores_plan_base_id_foreign FOREIGN KEY (plan_base_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.compradores
    ADD CONSTRAINT compradores_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.comunicados
    ADD CONSTRAINT comunicados_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.conocimiento
    ADD CONSTRAINT conocimiento_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.conocimiento
    ADD CONSTRAINT conocimiento_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consentimientos
    ADD CONSTRAINT consentimientos_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.consolidado_orden
    ADD CONSTRAINT consolidado_orden_consolidado_id_foreign FOREIGN KEY (consolidado_id) REFERENCES public.consolidados(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.consolidado_orden
    ADD CONSTRAINT consolidado_orden_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.consolidado_tramos
    ADD CONSTRAINT consolidado_tramos_consolidado_id_foreign FOREIGN KEY (consolidado_id) REFERENCES public.consolidados(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.consolidado_tramos
    ADD CONSTRAINT consolidado_tramos_registrado_por_foreign FOREIGN KEY (registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consolidados
    ADD CONSTRAINT consolidados_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consolidados
    ADD CONSTRAINT consolidados_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consultas_asistente
    ADD CONSTRAINT consultas_asistente_conocimiento_id_foreign FOREIGN KEY (conocimiento_id) REFERENCES public.conocimiento(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consultas_asistente
    ADD CONSTRAINT consultas_asistente_ticket_id_foreign FOREIGN KEY (ticket_id) REFERENCES public.tickets(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.consultas_asistente
    ADD CONSTRAINT consultas_asistente_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.contraofertas
    ADD CONSTRAINT contraofertas_cotizacion_id_foreign FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_categoria_id_foreign FOREIGN KEY (categoria_id) REFERENCES public.categorias(id);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_cobro_id_foreign FOREIGN KEY (cobro_id) REFERENCES public.cobros(id);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_espacio_id_foreign FOREIGN KEY (espacio_id) REFERENCES public.espacios_publicidad(id);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_resuelto_por_foreign FOREIGN KEY (resuelto_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.contrataciones_publicidad
    ADD CONSTRAINT contrataciones_publicidad_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cotizacion_escalas
    ADD CONSTRAINT cotizacion_escalas_cotizacion_id_foreign FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cotizacion_variantes
    ADD CONSTRAINT cotizacion_variantes_cotizacion_id_foreign FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_anulada_por_foreign FOREIGN KEY (anulada_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_orden_origen_id_foreign FOREIGN KEY (orden_origen_id) REFERENCES public.ordenes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id);

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_solicitada_por_foreign FOREIGN KEY (solicitada_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cupones
    ADD CONSTRAINT cupones_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.cupones
    ADD CONSTRAINT cupones_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.direcciones_entrega
    ADD CONSTRAINT direcciones_entrega_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dispositivos
    ADD CONSTRAINT dispositivos_token_acceso_id_foreign FOREIGN KEY (token_acceso_id) REFERENCES public.personal_access_tokens(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dispositivos
    ADD CONSTRAINT dispositivos_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.documentos_exportacion
    ADD CONSTRAINT documentos_exportacion_consolidado_id_foreign FOREIGN KEY (consolidado_id) REFERENCES public.consolidados(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.documentos_exportacion
    ADD CONSTRAINT documentos_exportacion_subido_por_foreign FOREIGN KEY (subido_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.empresa_documentos
    ADD CONSTRAINT empresa_documentos_tipo_documento_id_foreign FOREIGN KEY (tipo_documento_id) REFERENCES public.tipos_documento(id);

ALTER TABLE ONLY public.empresa_documentos
    ADD CONSTRAINT empresa_documentos_verificado_por_foreign FOREIGN KEY (verificado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.enlaces_pago
    ADD CONSTRAINT enlaces_pago_cobro_id_foreign FOREIGN KEY (cobro_id) REFERENCES public.cobros(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.enlaces_pago
    ADD CONSTRAINT enlaces_pago_creado_por_foreign FOREIGN KEY (creado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.enlaces_pago
    ADD CONSTRAINT enlaces_pago_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.envios
    ADD CONSTRAINT envios_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.espacios_publicidad
    ADD CONSTRAINT espacios_publicidad_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fabricante_evaluaciones
    ADD CONSTRAINT fabricante_evaluaciones_criterio_id_foreign FOREIGN KEY (criterio_id) REFERENCES public.evaluacion_criterios(id);

ALTER TABLE ONLY public.fabricante_evaluaciones
    ADD CONSTRAINT fabricante_evaluaciones_evaluado_por_foreign FOREIGN KEY (evaluado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fabricante_evaluaciones
    ADD CONSTRAINT fabricante_evaluaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fabricantes
    ADD CONSTRAINT fabricantes_plan_base_id_foreign FOREIGN KEY (plan_base_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.fabricantes
    ADD CONSTRAINT fabricantes_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.favoritos
    ADD CONSTRAINT favoritos_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.favoritos
    ADD CONSTRAINT favoritos_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.feriados
    ADD CONSTRAINT feriados_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.feriados
    ADD CONSTRAINT feriados_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_resuelta_por_foreign FOREIGN KEY (resuelta_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inspeccion_puntos
    ADD CONSTRAINT inspeccion_puntos_inspeccion_id_foreign FOREIGN KEY (inspeccion_id) REFERENCES public.inspecciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.inspeccion_puntos
    ADD CONSTRAINT inspeccion_puntos_punto_control_id_foreign FOREIGN KEY (punto_control_id) REFERENCES public.puntos_control(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_ajuste_fabricante_id_foreign FOREIGN KEY (ajuste_fabricante_id) REFERENCES public.ajustes_fabricante(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_caso_id_foreign FOREIGN KEY (caso_id) REFERENCES public.casos(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_recepcion_id_foreign FOREIGN KEY (recepcion_id) REFERENCES public.recepciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.inspecciones
    ADD CONSTRAINT inspecciones_responsable_id_foreign FOREIGN KEY (responsable_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.invitaciones
    ADD CONSTRAINT invitaciones_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mensajes_whatsapp
    ADD CONSTRAINT mensajes_whatsapp_enviado_por_foreign FOREIGN KEY (enviado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mensajes_whatsapp
    ADD CONSTRAINT mensajes_whatsapp_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.muestras
    ADD CONSTRAINT muestras_cotizacion_id_foreign FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orden_evidencias
    ADD CONSTRAINT orden_evidencias_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orden_evidencias
    ADD CONSTRAINT orden_evidencias_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orden_hitos
    ADD CONSTRAINT orden_hitos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orden_hitos
    ADD CONSTRAINT orden_hitos_registrado_por_foreign FOREIGN KEY (registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orden_terminos
    ADD CONSTRAINT orden_terminos_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orden_terminos
    ADD CONSTRAINT orden_terminos_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_emitida_por_foreign FOREIGN KEY (emitida_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_factura_exportacion_por_foreign FOREIGN KEY (factura_exportacion_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_inventario_por_foreign FOREIGN KEY (inventario_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_propiedad_por_foreign FOREIGN KEY (propiedad_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes_compra_nacionales
    ADD CONSTRAINT ordenes_compra_nacionales_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_cotizacion_id_foreign FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id);

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_saldo_confirmado_por_foreign FOREIGN KEY (saldo_confirmado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_saldo_registrado_por_foreign FOREIGN KEY (saldo_registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.pagos_fabricante
    ADD CONSTRAINT pagos_fabricante_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id);

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_visto_por_foreign FOREIGN KEY (visto_por) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.plantillas_whatsapp
    ADD CONSTRAINT plantillas_whatsapp_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.preferencias_notificacion
    ADD CONSTRAINT preferencias_notificacion_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.primeros_pasos
    ADD CONSTRAINT primeros_pasos_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.producto_imagenes
    ADD CONSTRAINT producto_imagenes_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.producto_variantes
    ADD CONSTRAINT producto_variantes_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.producto_vistas
    ADD CONSTRAINT producto_vistas_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.producto_vistas
    ADD CONSTRAINT producto_vistas_producto_id_foreign FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_categoria_id_foreign FOREIGN KEY (categoria_id) REFERENCES public.categorias(id);

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.recepciones
    ADD CONSTRAINT recepciones_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recepciones
    ADD CONSTRAINT recepciones_registrado_por_foreign FOREIGN KEY (registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rol_modulo
    ADD CONSTRAINT rol_modulo_modulo_id_foreign FOREIGN KEY (modulo_id) REFERENCES public.modulos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rol_modulo
    ADD CONSTRAINT rol_modulo_rol_id_foreign FOREIGN KEY (rol_id) REFERENCES public.roles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_decidido_por_foreign FOREIGN KEY (decidido_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_pago_fabricante_id_foreign FOREIGN KEY (pago_fabricante_id) REFERENCES public.pagos_fabricante(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_pago_fabricante
    ADD CONSTRAINT solicitudes_pago_fabricante_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_plan
    ADD CONSTRAINT solicitudes_plan_plan_actual_id_foreign FOREIGN KEY (plan_actual_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.solicitudes_plan
    ADD CONSTRAINT solicitudes_plan_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.planes(id);

ALTER TABLE ONLY public.solicitudes_plan
    ADD CONSTRAINT solicitudes_plan_resuelto_por_foreign FOREIGN KEY (resuelto_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_plan
    ADD CONSTRAINT solicitudes_plan_solicitado_por_foreign FOREIGN KEY (solicitado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ticket_mensajes
    ADD CONSTRAINT ticket_mensajes_ticket_id_foreign FOREIGN KEY (ticket_id) REFERENCES public.tickets(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ticket_mensajes
    ADD CONSTRAINT ticket_mensajes_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_orden_id_foreign FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.tipos_cambio
    ADD CONSTRAINT tipos_cambio_registrado_por_foreign FOREIGN KEY (registrado_por) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_comprador_id_foreign FOREIGN KEY (comprador_id) REFERENCES public.compradores(id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_fabricante_id_foreign FOREIGN KEY (fabricante_id) REFERENCES public.fabricantes(id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_rol_id_foreign FOREIGN KEY (rol_id) REFERENCES public.roles(id);

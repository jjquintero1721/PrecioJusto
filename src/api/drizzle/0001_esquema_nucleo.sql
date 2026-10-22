CREATE TABLE "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"accion" text NOT NULL,
	"objeto_tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"antes" jsonb,
	"despues" jsonb,
	"en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "caso_moderacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"objeto_tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"prioridad" integer NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"decision" text,
	"nota" text,
	"moderador_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"resuelto_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "categoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"tipo_vigencia" text NOT NULL,
	CONSTRAINT "categoria_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "consentimiento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"finalidad" text NOT NULL,
	"version_politica" text NOT NULL,
	"otorgado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"revocado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "establecimiento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"nombre_normalizado" text NOT NULL,
	"tipo" text NOT NULL,
	"direccion" text,
	"barrio" text,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"ubicacion" geography(Point,4326) GENERATED ALWAYS AS ((ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography)) STORED,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"fusionado_en" uuid,
	"creado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "precio_vigente" (
	"presentacion_id" uuid NOT NULL,
	"establecimiento_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"reporte_id" uuid NOT NULL,
	"valor_cop" integer NOT NULL,
	"precio_unidad" double precision NOT NULL,
	"unidad_base" text NOT NULL,
	"confianza" double precision NOT NULL,
	"estado" text NOT NULL,
	"fuentes" integer NOT NULL,
	"confirmaciones" integer NOT NULL,
	"observado_en" timestamp with time zone NOT NULL,
	"origen" text NOT NULL,
	"en_revision" boolean DEFAULT false NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"ubicacion" geography(Point,4326) GENERATED ALWAYS AS ((ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography)) STORED,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "precio_vigente_presentacion_id_establecimiento_id_pk" PRIMARY KEY("presentacion_id","establecimiento_id")
);
--> statement-breakpoint
CREATE TABLE "presentacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid NOT NULL,
	"gtin" text,
	"cantidad" double precision NOT NULL,
	"unidad" text NOT NULL,
	"unidades_por_empaque" integer DEFAULT 1 NOT NULL,
	"descripcion" text NOT NULL,
	CONSTRAINT "presentacion_gtin_unique" UNIQUE("gtin")
);
--> statement-breakpoint
CREATE TABLE "producto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"categoria_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"nombre_normalizado" text NOT NULL,
	"marca" text,
	"estado" text DEFAULT 'activo' NOT NULL,
	"fusionado_en" uuid,
	"creado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "referencia_mayorista" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid,
	"nombre_sipsa" text NOT NULL,
	"mercado" text NOT NULL,
	"fecha" text NOT NULL,
	"precio_kg" double precision NOT NULL,
	CONSTRAINT "referencia_unica" UNIQUE("nombre_sipsa","mercado","fecha")
);
--> statement-breakpoint
CREATE TABLE "reporte_precio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"presentacion_id" uuid NOT NULL,
	"establecimiento_id" uuid NOT NULL,
	"usuario_id" uuid,
	"fuente" text NOT NULL,
	"valor_cop" integer NOT NULL,
	"precio_unidad" double precision NOT NULL,
	"observado_en" timestamp with time zone NOT NULL,
	"recibido_en" timestamp with time zone DEFAULT now() NOT NULL,
	"origen" text DEFAULT 'comunidad' NOT NULL,
	"cercania_verificada" boolean DEFAULT false NOT NULL,
	"precision" text DEFAULT 'desconocida' NOT NULL,
	"con_foto" boolean DEFAULT false NOT NULL,
	"desviacion" double precision,
	"anomalo" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'publicado' NOT NULL,
	"clave_idempotencia" text,
	CONSTRAINT "reporte_precio_clave_idempotencia_unique" UNIQUE("clave_idempotencia")
);
--> statement-breakpoint
CREATE TABLE "reputacion" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"aceptados" integer DEFAULT 0 NOT NULL,
	"rechazados" integer DEFAULT 0 NOT NULL,
	"peso" double precision DEFAULT 0.4 NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sinonimo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"texto_normalizado" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "solicitud_correccion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establecimiento_id" uuid NOT NULL,
	"reporte_id" uuid,
	"descripcion" text NOT NULL,
	"contacto_cifrado" text NOT NULL,
	"contacto_hash" text NOT NULL,
	"estado" text DEFAULT 'abierta' NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seudonimo" text NOT NULL,
	"correo_hash" text NOT NULL,
	"correo_cifrado" text NOT NULL,
	"contrasena_hash" text NOT NULL,
	"rol" text DEFAULT 'reportante' NOT NULL,
	"estado" text DEFAULT 'activo' NOT NULL,
	"verificado" boolean DEFAULT false NOT NULL,
	"token_verificacion" text,
	"huella" text,
	"red_prefijo" text,
	"grupo_independencia" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_seudonimo_unique" UNIQUE("seudonimo"),
	CONSTRAINT "usuario_correo_hash_unique" UNIQUE("correo_hash")
);
--> statement-breakpoint
CREATE TABLE "voto_precio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporte_id" uuid NOT NULL,
	"usuario_id" uuid,
	"fuente" text NOT NULL,
	"tipo" text NOT NULL,
	"cercania_verificada" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voto_unico" UNIQUE("reporte_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "consentimiento" ADD CONSTRAINT "consentimiento_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precio_vigente" ADD CONSTRAINT "precio_vigente_presentacion_id_presentacion_id_fk" FOREIGN KEY ("presentacion_id") REFERENCES "public"."presentacion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precio_vigente" ADD CONSTRAINT "precio_vigente_establecimiento_id_establecimiento_id_fk" FOREIGN KEY ("establecimiento_id") REFERENCES "public"."establecimiento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precio_vigente" ADD CONSTRAINT "precio_vigente_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presentacion" ADD CONSTRAINT "presentacion_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producto" ADD CONSTRAINT "producto_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categoria"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referencia_mayorista" ADD CONSTRAINT "referencia_mayorista_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reporte_precio" ADD CONSTRAINT "reporte_precio_presentacion_id_presentacion_id_fk" FOREIGN KEY ("presentacion_id") REFERENCES "public"."presentacion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reporte_precio" ADD CONSTRAINT "reporte_precio_establecimiento_id_establecimiento_id_fk" FOREIGN KEY ("establecimiento_id") REFERENCES "public"."establecimiento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reporte_precio" ADD CONSTRAINT "reporte_precio_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reputacion" ADD CONSTRAINT "reputacion_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sinonimo" ADD CONSTRAINT "sinonimo_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud_correccion" ADD CONSTRAINT "solicitud_correccion_establecimiento_id_establecimiento_id_fk" FOREIGN KEY ("establecimiento_id") REFERENCES "public"."establecimiento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voto_precio" ADD CONSTRAINT "voto_precio_reporte_id_reporte_precio_id_fk" FOREIGN KEY ("reporte_id") REFERENCES "public"."reporte_precio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voto_precio" ADD CONSTRAINT "voto_precio_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "caso_abierto" ON "caso_moderacion" USING btree ("estado","prioridad");--> statement-breakpoint
CREATE INDEX "establecimiento_ubicacion" ON "establecimiento" USING gist ("ubicacion");--> statement-breakpoint
CREATE INDEX "pv_producto_estado" ON "precio_vigente" USING btree ("producto_id","estado");--> statement-breakpoint
CREATE INDEX "pv_ubicacion" ON "precio_vigente" USING gist ("ubicacion");--> statement-breakpoint
CREATE INDEX "presentacion_producto" ON "presentacion" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "producto_nombre_trgm" ON "producto" USING gin ("nombre_normalizado" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "reporte_par_fecha" ON "reporte_precio" USING btree ("presentacion_id","establecimiento_id","observado_en");--> statement-breakpoint
CREATE INDEX "reporte_presentacion_fecha" ON "reporte_precio" USING btree ("presentacion_id","observado_en");--> statement-breakpoint
CREATE INDEX "reporte_usuario_fecha" ON "reporte_precio" USING btree ("usuario_id","recibido_en");--> statement-breakpoint
CREATE INDEX "sinonimo_trgm" ON "sinonimo" USING gin ("texto_normalizado" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "voto_reporte" ON "voto_precio" USING btree ("reporte_id");
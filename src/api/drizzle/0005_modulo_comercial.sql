CREATE TABLE "perfil_comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"establecimiento_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"estado" text DEFAULT 'solicitado' NOT NULL,
	"relacion" text NOT NULL,
	"evidencia" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"verificado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "precio_oficial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"perfil_id" uuid NOT NULL,
	"presentacion_id" uuid NOT NULL,
	"valor_cop" integer NOT NULL,
	"publicado_en" timestamp with time zone NOT NULL,
	"confirmado_en" timestamp with time zone NOT NULL,
	"estado" text DEFAULT 'vigente' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promocion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"perfil_id" uuid NOT NULL,
	"presentacion_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"porcentaje" integer,
	"precio_especial_cop" integer,
	"pague" integer,
	"lleve" integer,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"condiciones" text,
	"estado" text DEFAULT 'activa' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "perfil_comercio" ADD CONSTRAINT "perfil_comercio_establecimiento_id_establecimiento_id_fk" FOREIGN KEY ("establecimiento_id") REFERENCES "public"."establecimiento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perfil_comercio" ADD CONSTRAINT "perfil_comercio_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precio_oficial" ADD CONSTRAINT "precio_oficial_perfil_id_perfil_comercio_id_fk" FOREIGN KEY ("perfil_id") REFERENCES "public"."perfil_comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "precio_oficial" ADD CONSTRAINT "precio_oficial_presentacion_id_presentacion_id_fk" FOREIGN KEY ("presentacion_id") REFERENCES "public"."presentacion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promocion" ADD CONSTRAINT "promocion_perfil_id_perfil_comercio_id_fk" FOREIGN KEY ("perfil_id") REFERENCES "public"."perfil_comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promocion" ADD CONSTRAINT "promocion_presentacion_id_presentacion_id_fk" FOREIGN KEY ("presentacion_id") REFERENCES "public"."presentacion"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "perfil_usuario" ON "perfil_comercio" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "perfil_establecimiento" ON "perfil_comercio" USING btree ("establecimiento_id","estado");--> statement-breakpoint
CREATE INDEX "precio_oficial_par" ON "precio_oficial" USING btree ("presentacion_id","estado");--> statement-breakpoint
CREATE INDEX "precio_oficial_perfil" ON "precio_oficial" USING btree ("perfil_id","estado");--> statement-breakpoint
CREATE INDEX "promocion_presentacion" ON "promocion" USING btree ("presentacion_id","estado");--> statement-breakpoint
CREATE INDEX "promocion_perfil" ON "promocion" USING btree ("perfil_id","estado");
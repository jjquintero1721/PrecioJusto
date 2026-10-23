CREATE TABLE "metodo_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"fuente_id" text,
	"token_pendiente" text,
	"estado" text DEFAULT 'activo' NOT NULL,
	"marca" text,
	"ultimos4" text,
	"telefono" text,
	"predeterminado" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"eliminado_en" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "pago" ADD COLUMN "metodo" text;--> statement-breakpoint
ALTER TABLE "pago" ADD COLUMN "periodo" text;--> statement-breakpoint
ALTER TABLE "pago" ADD COLUMN "automatico" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pago" ADD COLUMN "url_pago_asincrono" text;--> statement-breakpoint
ALTER TABLE "suscripcion" ADD COLUMN "renovacion_automatica" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "suscripcion" ADD COLUMN "metodo_pago_id" uuid;--> statement-breakpoint
ALTER TABLE "metodo_pago" ADD CONSTRAINT "metodo_pago_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "metodo_pago_usuario" ON "metodo_pago" USING btree ("usuario_id");
CREATE TABLE "evento_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clave" text NOT NULL,
	"pago_id" uuid,
	"carga" jsonb NOT NULL,
	"recibido_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evento_pago_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
CREATE TABLE "pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"suscripcion_id" uuid NOT NULL,
	"referencia" text NOT NULL,
	"monto_centavos" integer NOT NULL,
	"moneda" text NOT NULL,
	"pasarela" text NOT NULL,
	"transaccion_id" text,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"aplicado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pago_referencia_unique" UNIQUE("referencia")
);
--> statement-breakpoint
CREATE TABLE "suscripcion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"plan" text NOT NULL,
	"periodo" text NOT NULL,
	"estado" text DEFAULT 'pendiente_pago' NOT NULL,
	"vigente_hasta" timestamp with time zone,
	"cancelada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "evento_pago" ADD CONSTRAINT "evento_pago_pago_id_pago_id_fk" FOREIGN KEY ("pago_id") REFERENCES "public"."pago"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pago" ADD CONSTRAINT "pago_suscripcion_id_suscripcion_id_fk" FOREIGN KEY ("suscripcion_id") REFERENCES "public"."suscripcion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pago_pendiente" ON "pago" USING btree ("estado","creado_en");--> statement-breakpoint
CREATE INDEX "suscripcion_usuario" ON "suscripcion" USING btree ("usuario_id","estado");
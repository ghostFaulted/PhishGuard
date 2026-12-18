CREATE TABLE "simulation_scenarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_hash" varchar(64) NOT NULL,
	"sender_name" varchar(300) NOT NULL,
	"sender_email" varchar(320) NOT NULL,
	"sender_explanation" text DEFAULT '' NOT NULL,
	"recipient" varchar(320) DEFAULT '' NOT NULL,
	"subject" varchar(2000) NOT NULL,
	"body" text NOT NULL,
	"received_at" varchar(100) DEFAULT '' NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"verdict" varchar(20) NOT NULL,
	"clues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tips" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"category" varchar(100) NOT NULL,
	"difficulty" varchar(20) NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "simulation_scenarios_verdict_check" CHECK ("simulation_scenarios"."verdict" in ('safe', 'suspicious')),
	CONSTRAINT "simulation_scenarios_difficulty_check" CHECK ("simulation_scenarios"."difficulty" in ('beginner', 'intermediate', 'advanced'))
);
--> statement-breakpoint
CREATE TABLE "simulation_admin_login_failures" (
	"source_hash" varchar(64) PRIMARY KEY NOT NULL,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"cooldown_level" integer DEFAULT 0 NOT NULL,
	"cooldown_until" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulation_admin_rate_limits" (
	"bucket_key" varchar(160) PRIMARY KEY NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulation_admin_sessions" (
	"token_hash" varchar(64) PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "simulation_scenarios_content_hash_uidx" ON "simulation_scenarios" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "simulation_scenarios_active_updated_idx" ON "simulation_scenarios" USING btree ("active","updated_at");--> statement-breakpoint
CREATE INDEX "simulation_admin_login_updated_idx" ON "simulation_admin_login_failures" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "simulation_admin_rate_expiry_idx" ON "simulation_admin_rate_limits" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "simulation_admin_sessions_expires_idx" ON "simulation_admin_sessions" USING btree ("expires_at");
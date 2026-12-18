CREATE TYPE "public"."asset_category" AS ENUM('equipment', 'land', 'livestock', 'initial_capital', 'other');--> statement-breakpoint
CREATE TYPE "public"."credit_grade" AS ENUM('A', 'B', 'C', 'D');--> statement-breakpoint
CREATE TYPE "public"."cycle_status" AS ENUM('active', 'harvested', 'failed');--> statement-breakpoint
CREATE TYPE "public"."debt_status" AS ENUM('unpaid', 'partial', 'paid');--> statement-breakpoint
CREATE TYPE "public"."debt_type" AS ENUM('payable', 'receivable');--> statement-breakpoint
CREATE TYPE "public"."input_method" AS ENUM('manual', 'photo_ai', 'voice_ai', 'debt_settlement');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TABLE "accounting_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"display_name" text NOT NULL,
	"type" "transaction_type" NOT NULL,
	"is_production_cost" boolean DEFAULT false NOT NULL,
	"icon_name" text NOT NULL,
	CONSTRAINT "accounting_categories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "commodity_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"commodity_code" text NOT NULL,
	"commodity_name" text NOT NULL,
	"province_name" text NOT NULL,
	"price_per_kg_idr" bigint NOT NULL,
	"previous_price_idr" bigint,
	"source_label" text NOT NULL,
	"is_fallback_data" boolean DEFAULT false NOT NULL,
	"recorded_date" date NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crop_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"land_id" uuid NOT NULL,
	"name" text NOT NULL,
	"commodity_code" text NOT NULL,
	"start_date" date NOT NULL,
	"expected_harvest_date" date,
	"actual_harvest_date" date,
	"estimated_harvest_kg" numeric(10, 2),
	"actual_harvest_kg" numeric(10, 2),
	"status" "cycle_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "debts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"crop_cycle_id" uuid,
	"type" "debt_type" NOT NULL,
	"counterparty_name" text NOT NULL,
	"description" text NOT NULL,
	"total_amount_idr" bigint NOT NULL,
	"paid_amount_idr" bigint DEFAULT 0 NOT NULL,
	"due_date" date NOT NULL,
	"status" "debt_status" DEFAULT 'unpaid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "farm_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" "asset_category" NOT NULL,
	"estimated_value_idr" bigint NOT NULL,
	"acquired_year" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "farmer_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"phone_number" text,
	"village_name" text NOT NULL,
	"district_name" text NOT NULL,
	"regency_name" text NOT NULL,
	"province_name" text NOT NULL,
	"bmkg_adm4_code" text NOT NULL,
	"primary_commodity" text NOT NULL,
	"is_demo_account" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "farmer_profiles_phone_number_unique" UNIQUE("phone_number")
);
--> statement-breakpoint
CREATE TABLE "kur_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"verification_code" text NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"credit_score" integer NOT NULL,
	"credit_grade" "credit_grade" NOT NULL,
	"total_income_idr" bigint NOT NULL,
	"total_expense_idr" bigint NOT NULL,
	"net_profit_idr" bigint NOT NULL,
	"active_debt_idr" bigint NOT NULL,
	"total_assets_idr" bigint NOT NULL,
	"snapshot_payload" jsonb NOT NULL,
	"data_hash_sha256" text NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kur_reports_verification_code_unique" UNIQUE("verification_code")
);
--> statement-breakpoint
CREATE TABLE "lands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"area_sqm" integer NOT NULL,
	"ownership_type" text NOT NULL,
	"location_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"land_id" uuid,
	"crop_cycle_id" uuid,
	"type" "transaction_type" NOT NULL,
	"amount_idr" bigint NOT NULL,
	"quantity" numeric(10, 2),
	"unit" text,
	"description" text NOT NULL,
	"transaction_date" date NOT NULL,
	"input_method" "input_method" DEFAULT 'manual' NOT NULL,
	"receipt_image_url" text,
	"ai_confidence_score" numeric(3, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "crop_cycles" ADD CONSTRAINT "crop_cycles_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crop_cycles" ADD CONSTRAINT "crop_cycles_land_id_lands_id_fk" FOREIGN KEY ("land_id") REFERENCES "public"."lands"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_crop_cycle_id_crop_cycles_id_fk" FOREIGN KEY ("crop_cycle_id") REFERENCES "public"."crop_cycles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farm_assets" ADD CONSTRAINT "farm_assets_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kur_reports" ADD CONSTRAINT "kur_reports_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lands" ADD CONSTRAINT "lands_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_farmer_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."farmer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_accounting_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."accounting_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_land_id_lands_id_fk" FOREIGN KEY ("land_id") REFERENCES "public"."lands"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_crop_cycle_id_crop_cycles_id_fk" FOREIGN KEY ("crop_cycle_id") REFERENCES "public"."crop_cycles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_prices_commodity_region" ON "commodity_prices" USING btree ("commodity_code","province_name","recorded_date");--> statement-breakpoint
CREATE INDEX "idx_cycles_user_status" ON "crop_cycles" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_debts_user_client" ON "debts" USING btree ("user_id","client_id");--> statement-breakpoint
CREATE INDEX "idx_debts_user_due" ON "debts" USING btree ("user_id","status","due_date");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_kur_verification_code" ON "kur_reports" USING btree ("verification_code");--> statement-breakpoint
CREATE INDEX "idx_kur_user" ON "kur_reports" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_lands_user" ON "lands" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_transactions_user_client" ON "transactions" USING btree ("user_id","client_id");--> statement-breakpoint
CREATE INDEX "idx_transactions_user_date" ON "transactions" USING btree ("user_id","transaction_date");--> statement-breakpoint
CREATE INDEX "idx_transactions_cycle" ON "transactions" USING btree ("crop_cycle_id");
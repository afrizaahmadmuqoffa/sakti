-- Sakti Row Level Security (RLS) & Storage Policies for Supabase PostgreSQL

-- 1. Enable RLS on all user-scoped and reference tables
ALTER TABLE farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lands ENABLE ROW LEVEL SECURITY;
ALTER TABLE crop_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounting_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE farm_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE commodity_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE kur_reports ENABLE ROW LEVEL SECURITY;

-- 2. farmer_profiles: user can read/insert/update own profile
DROP POLICY IF EXISTS "profiles_select_own" ON farmer_profiles;
CREATE POLICY "profiles_select_own" ON farmer_profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON farmer_profiles;
CREATE POLICY "profiles_insert_own" ON farmer_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON farmer_profiles;
CREATE POLICY "profiles_update_own" ON farmer_profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- 3. lands: user_id = auth.uid()
DROP POLICY IF EXISTS "lands_all_own" ON lands;
CREATE POLICY "lands_all_own" ON lands
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. crop_cycles: user_id = auth.uid()
DROP POLICY IF EXISTS "cycles_all_own" ON crop_cycles;
CREATE POLICY "cycles_all_own" ON crop_cycles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 5. transactions: user_id = auth.uid()
DROP POLICY IF EXISTS "transactions_all_own" ON transactions;
CREATE POLICY "transactions_all_own" ON transactions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. debts: user_id = auth.uid()
DROP POLICY IF EXISTS "debts_all_own" ON debts;
CREATE POLICY "debts_all_own" ON debts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 7. farm_assets: user_id = auth.uid()
DROP POLICY IF EXISTS "assets_all_own" ON farm_assets;
CREATE POLICY "assets_all_own" ON farm_assets
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 8. kur_reports: append-only (SELECT & INSERT own only; no UPDATE/DELETE to protect QR integrity)
DROP POLICY IF EXISTS "kur_reports_select_own" ON kur_reports;
CREATE POLICY "kur_reports_select_own" ON kur_reports
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "kur_reports_insert_own" ON kur_reports;
CREATE POLICY "kur_reports_insert_own" ON kur_reports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 9. Master reference tables: public read-only
DROP POLICY IF EXISTS "categories_read_all" ON accounting_categories;
CREATE POLICY "categories_read_all" ON accounting_categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "prices_read_all" ON commodity_prices;
CREATE POLICY "prices_read_all" ON commodity_prices
  FOR SELECT USING (true);

-- 10. Private Storage Bucket for Receipt Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "receipts_select_own" ON storage.objects;
CREATE POLICY "receipts_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "receipts_insert_own" ON storage.objects;
CREATE POLICY "receipts_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "receipts_delete_own" ON storage.objects;
CREATE POLICY "receipts_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Keep Cloudinary asset identifiers and upload lifecycle metadata on media rows.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['file_records','study_materials','gallery_items'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_asset_id text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_public_id text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_resource_type text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_delivery_type text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_version bigint', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cloudinary_folder text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS upload_status text NOT NULL DEFAULT ''pending''', t);
    EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (cloudinary_resource_type IS NULL OR cloudinary_resource_type IN (''image'',''video'',''raw''))', t, t||'_cloudinary_resource_type_check');
    EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (cloudinary_delivery_type IS NULL OR cloudinary_delivery_type IN (''upload'',''private'',''authenticated''))', t, t||'_cloudinary_delivery_type_check');
    EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (upload_status IN (''pending'',''uploaded'',''failed'',''deleted''))', t, t||'_upload_status_check');
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (cloudinary_asset_id) WHERE cloudinary_asset_id IS NOT NULL', t||'_cloudinary_asset_id_uidx', t);
  END LOOP;
END $$;

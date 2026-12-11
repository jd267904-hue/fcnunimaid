# FCN Unimaid — Connected Services & Environment Setup

Updated: 2026-12-01

## Verified service state

- GitHub repository: [hdharahyel-Nursing/FCN-Unimaid](https://github.com/hdharahyel-Nursing/FCN-Unimaid), private, default branch `main`; connected account has admin/write permission.
- Supabase project: `FCN-Unimaid`, ref `wezlzxlzuumudhyqnrdq`, region `eu-west-1`, active.
- Cloudinary cloud name supplied for this project: `mpk3afgn`. Cloudinary connected account currently reports Free plan and zero usage at the time of this check.
- Vercel team: `hdharahyel-nursing` (Hobby). Project `fcn-unimaid-web` has been provisioned as Next.js with root directory `apps/web`. No deployment has been created.
- Vercel project `fcn-unimaid-web` is provisioned, and its public Supabase URL/publishable key plus Cloudinary cloud name are configured for production, preview and development.
- Vercel could not link the private GitHub repository automatically (`repo_not_found`); authorize/import the private repository from Vercel's Git integration before the first deployment.

## Cloudinary media organization

The following folders were created in the Cloudinary media library:

```
fcn-unimaid/
  member-profiles/
  announcements/
  study-materials/
  cbt-resources/
  community-posts/
  gallery/
  events/
  fellowship-archive/
  admin-records/
```

Cloudinary stores the uploaded bytes. Supabase stores ownership, title, description, file type/size, access classification, Cloudinary public/asset identifiers, and the delivery reference.

Do not treat a folder as an authorization boundary. Restricted files require an appropriate authenticated/private delivery strategy and server-side access checks. Avoid placing confidential executive/administrative records in publicly deliverable assets.

## Deployed upload-signing function

The Supabase Edge Function `cloudinary-upload-signature` is deployed and requires a valid JWT. It validates the member profile/role, upload category, MIME type and size, then returns a short-lived Cloudinary signature. It fails closed with a configuration response until the Cloudinary API key and API secret are added to Supabase Edge Function secrets. The function source is versioned in `supabase/functions/cloudinary-upload-signature/`.

Configure these secrets in Supabase Dashboard → Edge Functions → Secrets (or the project's supported secret management interface): `CLOUDINARY_CLOUD_NAME=mpk3afgn`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Do not paste the API secret into this chat or commit it.

## Upload security design

1. Flutter/web client requests an upload authorization from a trusted Supabase Edge Function.
2. The function validates the signed-in user's role, file category, allowed MIME type and size, then returns a short-lived signed upload payload.
3. Client uploads directly to Cloudinary using the signature.
4. Client/function confirms the resulting Cloudinary asset metadata.
5. Supabase stores the metadata and references; RLS governs who may read or modify the record.
6. Deletion must coordinate Supabase metadata and Cloudinary asset deletion; keep audit data where required.

Never place Cloudinary API secret or Supabase service-role key in Flutter, browser code, GitHub, or any `NEXT_PUBLIC_*` variable.

## Environment variable names

### Web client (Vercel and local Next.js)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (use the project's publishable/anon client key; never service role)
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=mpk3afgn` (cloud name is public)

### Trusted Supabase Edge Function secrets

- `CLOUDINARY_CLOUD_NAME=mpk3afgn`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- Supabase provides the function's service-role context; do not copy a service-role key into the mobile/web clients.

Use separate local, preview and production values where applicable. Do not add secret values to repository files.

## Cloudinary free-plan considerations

The connected account currently reports a 25-credit allowance and asset size limits of 10 MB for images, 100 MB for video, and 10 MB for raw files. Enforce application-level limits and re-check plan limits before launch. These provider limits may change.

## Vercel readiness

The Vercel project is provisioned but not yet connected to GitHub or deployed. After the GitHub integration is authorized for this private repository:

- Link `hdharahyel-Nursing/FCN-Unimaid` to `fcn-unimaid-web`.
- Confirm root directory `apps/web`.
- Configure the public Supabase and Cloudinary environment values.
- Add the actual Next.js app and lockfile before triggering a deployment.
- Keep preview deployment protection enabled; verify access once the app is ready.

## Outstanding foundation tasks

- Create a complete, replayable schema migration (the original baseline SQL only verifies an already-bootstrapped database).
- Add Cloudinary asset identifiers and upload-state metadata to file/media records.
- Implement and test signed upload, private delivery and deletion workflows.
- Audit all RLS policies using student, executive, admin and super-admin test identities.
- Create the Flutter and Next.js app scaffolds, then configure Codemagic and Vercel build pipelines.

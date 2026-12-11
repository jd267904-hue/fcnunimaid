# FCN Unimaid — Database Foundation

Initial Supabase foundation created on 2026-12-01 in project `wezlzxlzuumudhyqnrdq`.

## Tables

- **Profiles** — registration number (format `NN/01/06/NNNN`), member profile, official level, browsing level and role.
- **Courses / Study materials** — level-organized academic content and rich content/file metadata.
- **Practice quizzes / Questions / Options** — untimed practice CBT.
- **Quiz attempts / Attempt answers** — persistent scores and answer-by-answer correction history.
- **Announcements**
- **Posts / Likes / Comments** — member feed.
- **Gallery albums / Items** — fellowship and event media.
- **File records** — reports, archives and common file metadata/visibility.

## Security baseline

- Row Level Security enabled on all 15 public tables.
- Administrative operations use a database role lookup; client-editable user metadata is not used for authorization.
- Official level and role are protected from self-promotion in the profile update trigger.
- Quiz answer keys are stored in the non-exposed `private` schema. Students cannot select them directly.
- Quiz submission is scored by a private database function; the returned review includes correct answers and explanations after submission.
- Private contact/registration profile details are not exposed through anonymous table access.
- No student data, course content or sample credentials have been seeded.

## Product decisions reflected

- Nursing levels: 100, 200, 300, 400, 500.
- Student registration number pattern is enforced; it does not itself prove enrollment.
- Members can choose a browsing level independently of the admin-managed official level.
- Practice CBT is untimed and automatically scored on submission.
- Cloudinary stores binary media. Supabase stores metadata and access records. The current `file_records` table has generic URL/name/MIME/size/visibility fields, but still needs Cloudinary asset/public IDs, resource type and upload-state metadata. Restricted delivery must be enforced with server-side authorization; folders are not access controls.

## Next implementation milestones

1. The original baseline migration is a verification stub, not a full replayable schema migration; reconstruct and test a clean-install migration.
2. Add controlled profile creation on signup and first-admin bootstrap.
3. Review and test RLS with authenticated student, executive and administrator test identities; investigate the advisor's overlapping permissive policies.
4. Add foreign-key indexes based on query patterns and advisor findings.
5. Implement secure Cloudinary signed upload and private file delivery.
6. Build the Next.js admin/member experience and Flutter client against these tables.
7. Maintain a repeatable migration source and CI migration workflow.


## CBT API wiring

The browser loads only published quiz questions and options from the public tables. Answer keys remain in the non-exposed `private.quiz_answer_keys` schema. Submission uses the authenticated `public.submit_practice_quiz(p_quiz_id, p_responses)` invoker wrapper, which calls the private scorer. The scorer validates option ownership, stores attempts, and returns score plus answer-by-answer correction/explanation only after submission. Execute is revoked from `anon` and granted to `authenticated`; the public wrapper is SECURITY INVOKER and the private scorer remains SECURITY DEFINER with `auth.uid()` validation.


## Fellowship events

The `public.fellowship_events` table stores event title, rich description, start/end time, location, event type, publication status and optional Cloudinary cover asset. RLS allows authenticated members to read published events; executive/admin/super-admin roles can manage events. Event date index supports published calendar listing.

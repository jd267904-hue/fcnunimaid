# FCN Unimaid — Product Requirements

## Purpose

A professional digital home for the Fellowship of Christian Nurses, UNIMAID: preserving fellowship history, organizing academic resources, supporting nursing students' practice, and keeping members connected.

## Branding and welcome

- Official palette: green and white, guided by the supplied FCN shield logo.
- Logo is the primary identity and links to the main/home entry.
- Use the two supplied UI references for a polished, modern social-community visual direction; adapt them to FCN rather than copying unrelated streaming content.
- Welcome page text:

> Welcome to the Fellowship of Christian Nurses, UNIMAID!
>
> We are a family of Christ-centred nursing students, growing in faith, love, knowledge, and service. Our desire is to raise nurses who embody Christ's character and demonstrate His love through compassionate and excellent healthcare.
>
> We are glad to have you here. Explore, connect, and grow with us!

## Accounts and eligibility

- Registration number pattern: `NN/01/06/NNNN`.
- First two digits represent admission year; `01/06` are the fixed nursing identifiers; final four digits identify the student.
- Validate the pattern and enforce uniqueness.
- Client explicitly does not want Google verification, email verification links, or OTP.
- A format-only registration cannot establish actual enrollment; provide admin controls to review, suspend, or remove accounts if needed.
- Student academic levels: 100, 200, 300, 400, 500.
- Admins manually assign and update the official current level/promotions.
- Students can flexibly switch the level used to browse academic resources, without changing their official assigned level.
- Profile should allow necessary edits and use collapsible/expandable sections where helpful.

## Academic content and CBT

- Admins publish courses, study materials, and practice questions/MCQs.
- Organize content by level and course.
- Published content should become available promptly to eligible users.
- Support rich-text formatting (bold and other styles), symbols, and mathematical expressions in question/content authoring and display.
- Practice quizzes are untimed.
- On submission, automatically calculate the result and display score/percentage, correct and incorrect counts, each user's selected answer, the correct answer, and an explanation/correction.
- Store practice attempts so students can revisit results and track learning.
- No exam timer is required.

## Fellowship/community features

- Dashboard with recent activity and useful shortcuts.
- Announcements managed by authorized admins/executives.
- Social feed: posts, scrolling, likes, comments, and sharing.
- Gallery and event/activity pictures.
- Member directory with privacy-aware display.
- File manager/archive supporting common document and media formats, not PDF-only. Set safe file-size/type rules and permissions.
- WhatsApp Community link for group participation and post-linked discussion:
  https://chat.whatsapp.com/HZIpZMMkABy7boeVaQ1pJf?s=sw&p=a&iam=2
- When a post needs group discussion, provide a contextual WhatsApp action that refers users to the relevant post/topic.
- Direct member contact may hand off to WhatsApp using the member's registered phone number, subject to privacy/consent and availability.

## Roles and access

Proposed roles for implementation review:
- Super Admin: full configuration and account/role management.
- Admin/Authorized Executive: manage assigned announcements, academic content, files and fellowship records.
- Student/Member: view and interact with permitted community and academic content.
- Public visitor: only selected public welcome/fellowship information, if enabled.

Detailed permissions and database/RLS policies must be designed before implementation.

## Architecture

Flutter mobile + Next.js web, shared Supabase backend/auth/database/realtime, Cloudinary for media, GitHub for source, Codemagic for mobile builds, and Vercel for web deployment.

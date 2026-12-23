# Marvel Profit Wars

A private weekly profit competition for five friends.

## Stack
Next.js 15 (React + TypeScript) for pages and API, Tailwind CSS, Framer Motion, Recharts,
PostgreSQL, **Drizzle ORM**, bcrypt, database-backed sessions.

Drizzle replaces the Prisma you suggested: Prisma downloads an engine binary that the build
environment could not reach, so a Prisma version could not have been tested. The schema is in
`migrations/001_init.sql` (applied migrations are tracked) and `src/lib/schema.ts`.

## Deploy (Vercel + Neon)
1. Create a project at neon.tech, region **Singapore** (`vercel.json` runs the site there too).
   Copy the pooled connection string and the direct (non-pooled) one.
2. Put this folder in a **private** GitHub repository (`.gitignore` already excludes `.env`).
3. At vercel.com, import the repository. Add environment variables:
   - `DATABASE_URL` = pooled string
   - `DIRECT_URL` = direct string
4. Deploy. Vercel runs `vercel-build`: migrations, first-time seed, then the build.
5. **Immediately** log in as each user and set new passwords (see below). Then share the URL.

Use a separate database for Vercel preview deployments, or disable previews: they run migrations too.

## Run locally
Needs Node 20.9+ and PostgreSQL (`docker compose up -d` starts one).

    cp .env.example .env     # set DATABASE_URL="postgresql://mpw:mpw@127.0.0.1:5432/mpw"
    npm install
    npm run db:migrate
    npm run db:seed
    npm run dev              # http://localhost:3000

## Accounts and passwords
Initial logins are username = password (Tanmay, Priyam, Arnav, Satyam, Vidit). Anyone who
guesses one first can take the account, so change them as soon as the site is live.
The first login forces a new password of 8+ characters.

- Change your own: **Settings**.
- Reset someone's: **Admin > Users > Reset password** (shows a temporary password once).
- Admin locked out: put the production `DATABASE_URL` in `.env`, then `npm run reset-password -- Tanmay`.
- Eight wrong attempts lock an account for 15 minutes.

## Competition rules as built
- Weeks run Monday to Sunday by activity date, in Asia/Kolkata. Future dates are refused.
- A week locks **12 hours after it ends** (Monday noon), so late Sunday work can be logged.
  Its result and winner appear then. Set the hours to 0 in Admin for a midnight cut-off.
- Locked records cannot be edited or deleted by members. The admin can remove a disputed one,
  which recalculates that week and is logged.
- The competition starts on the Monday of the week the database is first seeded.
  Earlier dates cannot be entered.
- Ties share a rank. Nobody is champion with zero or negative profit.
- Weeks close on the first visit after the deadline, so no scheduled job is needed.
- Archiving hides a week from the default history view. It still counts in all statistics.
- Flagged for admin review: amounts of ₹50,000+, backdated entries, large upward edits, deletions.
- The admin's powers are logged, but someone with database access can change anything.
  Profits are self-reported; the site cannot verify that money was earned.
- "Show amounts to visitors" (Admin) controls what logged-out people see. Names, ranks,
  task counts and progress bars stay public.

## Backup and restore
Use the **direct** connection string and PostgreSQL client tools of the server's version or newer.

    pg_dump "$DIRECT_URL" -Fc -f mpw-YYYY-MM-DD.dump
    pg_restore --clean --if-exists --no-owner -d "$DIRECT_URL" mpw-YYYY-MM-DD.dump

Take a backup weekly. The file contains password hashes, so keep it private.
The Admin JSON/CSV downloads are for reading and sharing; they are not a restorable backup.

## Tests
    npm test                 # calculations and dates
    npm run build
    npm run test:e2e         # needs an extra database named like yours plus "_test"; it is WIPED

## Layout
    migrations/      SQL schema
    scripts/         migrate, seed, password reset
    src/lib/         auth, competition rules, records, database
    src/app/         pages and API routes
    src/components/  forms, charts, leaderboard, emblems

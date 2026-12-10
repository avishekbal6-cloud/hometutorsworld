# HomeTutorsWorld — Setup

## Run locally

```powershell
npm install
npm run dev
```

Then open http://localhost:3000. Login and dashboards stay switched off until steps 1–5 below are done.

## Connect Supabase (phase 4)

### 1. Create the project
On supabase.com, create a new project. Region: **South Asia (Mumbai)**, which is closest to Delhi NCR. Save the database password in your password manager. The app never needs it.

### 2. Create the tables and security rules
Go to **SQL Editor → New query**, paste all of [`supabase/migrations/0001_auth_roles_lockout.sql`](supabase/migrations/0001_auth_roles_lockout.sql), and click **Run**. Then do the same, one file at a time and in order, with [`0002_profiles_select_grant.sql`](supabase/migrations/0002_profiles_select_grant.sql) [`0003_admin_core.sql`](supabase/migrations/0003_admin_core.sql) [`0004_tutor_dashboard.sql`](supabase/migrations/0004_tutor_dashboard.sql) and [`0005_parent_dashboard.sql`](supabase/migrations/0005_parent_dashboard.sql). Together they create:
- `profiles` with each user's role (parent, teacher, admin), protected by row-level security
- the 5-wrong-passwords → 12-hour lock (`login_attempts`, which no user can read)
- tutor profiles, payout details and a private `tutor-docs` storage folder for documents (each tutor sees only their own; admins see all)
- admin data: tutor requests, tutor verification, tuitions, billing and service charge rates. Only admins can read these; anyone can submit a request from the website.

### 3. Auth settings (Authentication → …)
- **URL Configuration:** Site URL `http://localhost:3000` (change to `https://hometutorsworld.in` at launch). Redirect URLs: `http://localhost:3000/auth/callback` and `https://hometutorsworld.in/auth/callback`.
- **Sign In / Providers → Email:** keep **Confirm email** on. Minimum password length **8**, password requirements **lowercase, uppercase, digits and symbols**.
- **Sign In / Providers → Google:** turn on. In Google Cloud Console, create an **OAuth client ID (Web)** and add the redirect URI Supabase shows (`https://YOUR-REF.supabase.co/auth/v1/callback`). Paste the client ID and secret into Supabase.
- **Emails:** Supabase's built-in sender only allows a few emails per hour. Before launch, set up custom SMTP (for example Resend with `hometutorsworld.in`).

### 4. Add the keys to the app
Copy `.env.example` to `.env.local` and fill in values from **Project Settings → API**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the publishable key, or the legacy anon key)

Never put the **service_role / secret** key in this app or in chat. Restart `npm run dev`.

### 5. Make yourself admin
Sign up on the site with your own email and confirm it. Then in the SQL Editor run, with your email:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'YOUR-EMAIL');
```

Nobody can make themselves admin from the website. Sign-up only allows parent or tutor.

## How login security works
- **Passwords:** Supabase Auth stores only bcrypt hashes. Passwords are never logged, emailed or sent back to the browser, and the fields are always masked.
- **Server-side checks:** every form is validated on the server (Zod). Each dashboard checks the user's role on the server, and the database's row-level security only lets users read their own data (admins can read everyone's).
- **Generic errors:** "Invalid email or password", the same reply whether or not an email is registered, including on sign-up and forgot-password.
- **Lockout:** after 5 wrong passwords, the account is locked for 12 hours. A successful login or password reset clears the count. The count also restarts after 12 quiet hours.
  - Known limit: the lockout runs in this website's login. Someone calling Supabase's login API directly is limited only by Supabase's own rate limits. On a paid Supabase plan, adding a "password verification" auth hook closes this gap.
  - Because the lock is per email, anyone could lock an account on purpose by typing 5 wrong passwords. Forgot-password still works while an account is locked.
- **Links:** after login, the app only redirects to pages on this site, so a crafted link can't send users elsewhere.

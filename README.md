<div align="center">
  <img src="public/images/logo.png" alt="Public School Crest Logo" width="110" height="110" />
  <h1>Public School — Open-Source K-12 Digital Campus &amp; School Management Platform</h1>
  <p>
    A full-stack, security-hardened K-12 school website, online admissions system, student &amp; parent portal, and 9-role administrative workspace built with <strong>Next.js 15</strong>, <strong>React 19</strong>, <strong>TypeScript</strong>, <strong>Tailwind CSS</strong>, and <strong>Firebase</strong>.
  </p>

  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0071E3.svg?style=for-the-badge" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Firebase-Firestore%20%2B%20Functions-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
    <img src="https://img.shields.io/badge/Vitest-Tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
  </p>

  <p>
    <a href="#-feature-tour--screenshots">Feature Tour</a> &bull;
    <a href="#-admin--faculty-workspace">Admin Workspace</a> &bull;
    <a href="#-security--privacy-architecture">Security Architecture</a> &bull;
    <a href="#-getting-started">Getting Started</a> &bull;
    <a href="#-project-structure">Project Structure</a>
  </p>
</div>

---

## ✨ Overview

**Public School** is an end-to-end digital campus platform designed for K-12 institutions (Nursery to Class XII). It unifies three core experiences under a single Next.js App Router codebase:

1. **Public Campus Website** — Institutional landing page, leadership messages, CBSE/NEP 2020 curriculum, transparent fee schedules, events calendar with `.ics` export, campus gallery, news/circulars, and an online admissions portal with automated PDF receipt generation.
2. **Private Student & Parent Portal (`/portal`)** — Authenticated per-student workspace where families view real-time attendance logs, printable examination admit cards, term-wise report cards, and month-wise tuition/bus fee ledgers.
3. **Role-Based Admin & Faculty Workspace (`/admin`)** — Multi-role management dashboard secured with Firebase Auth, mandatory 6-digit Email OTP verification, HMAC-SHA256 `HttpOnly` session cookies, strict Firestore Security Rules, and optional Google Cloud KMS envelope encryption.

---

## 📸 Feature Tour & Screenshots

> All screenshots below were captured directly from the running application (`1440×900`).

### 1. Public Homepage (`/`)
The landing page pairs a campus hero banner and key institutional metrics with a 4-column layout for **School at a Glance**, **Leadership Addresses**, **Latest News & Events**, **Academic Links**, **Official Circulars**, **Important Contacts**, and **Campus Gallery** — all dynamically synced from the CMS store and Firestore.

![Public School Homepage](docs/screenshots/home.png)

---

### 2. About, Vision & Leadership (`/about`)
Presents the school's Mission, Vision, and Core Values alongside leadership messages, a class-wise faculty directory, and campus facility cards (Science Labs, Computer & Coding Lab, Central Library, Sports, Smart Classrooms, and Transport). All content is editable live from the Admin CMS.

![About Public School](docs/screenshots/about.png)

---

### 3. CBSE & NEP 2020 Curriculum (`/curriculum`)
Breaks down the academic progression across **Foundational (Nursery–UKG)**, **Preparatory (Grades I–V)**, **Middle School (Grades VI–VIII)**, and **Secondary & Senior Secondary (Grades IX–XII)** Science and Commerce streams.

![Curriculum Page](docs/screenshots/curriculum.png)

---

### 4. Online Admissions & Automated PDF Receipt (`/admissions`)
An end-to-end admissions intake pipeline backed by `POST /api/admissions`:
- **Strict Validation:** Client- and server-side `zod` schema validation for applicant, DOB, target grade, guardian contact, email, and address.
- **Anti-Abuse Controls:** Honeypot anti-bot field, origin/referer verification, IP sliding-window rate limiting, and per-email dispatch cooldowns (`src/lib/security/admissionGuard.ts`).
- **Automated Email & A4 PDF Receipt:** Generates an institutional HTML email and attaches a multi-section A4 PDF receipt rendered via `pdf-lib` (`src/lib/email/admissionReceipt.ts`) when Brevo SMTP is configured.

![Online Admissions Form](docs/screenshots/admissions.png)

---

### 5. Transparent Fee Structure (`/fees`)
Displays the official academic year fee schedule (one-time admission, quarterly tuition, annual composite totals, and included facilities) synchronized with the Admin CMS, plus payment mode guidance and direct portal links.

![Fee Structure](docs/screenshots/fees.png)

---

### 6. Academic Calendar & `.ics` Export (`/events`, `/news`, `/gallery`, `/contact`, `/policies`)
- **Events Calendar (`/events`):** Filter campus events by audience (`All`, `Parents`, `Students`, `Public`) and export any event directly to Google Calendar / Apple Calendar / Outlook via one-click `.ics` file generation.
- **News & Circulars (`/news`, `/news/[slug]`):** Dynamic news feed and official circulars archive with sanitized author attribution.
- **Campus Gallery (`/gallery`):** Filterable photo showcase across campus, academics, sports, and cultural categories.
- **Contact & Governance (`/contact`, `/policies`):** Department directory, inquiry form, campus hours, FERPA/GDPR privacy alignment, child safeguarding policy, and WCAG 2.1 AA accessibility statement.

![Academic Events Calendar](docs/screenshots/events.png)

---

### 7. Unified Authentication Portal (`/login`)
A single clean authentication hub with a segmented switcher between **Student / Parent** login and **Teacher & Admin** login:
- **Student / Parent Login:** Verifies Student ID + portal password via `POST /api/portal/session` (supports server-side Firestore Service Account lookup with local cache fallback and IP rate limiting) and issues a signed `HttpOnly` session cookie.
- **Teacher & Admin Login:** Authenticates via Firebase Auth (`signInWithEmailAndPassword`), validates custom role claims or assigned class ownership in Firestore, and dispatches a single-use **6-digit Email OTP** (`POST /api/auth/session`) before unlocking `/admin`.

<p align="center">
  <img src="docs/screenshots/login.png" alt="Student Login" width="49%" />
  <img src="docs/screenshots/login-staff.png" alt="Teacher and Admin Login" width="49%" />
</p>

---

### 8. Student & Parent Portal (`/portal/*`)

#### Portal Overview (`/portal`)
Greets the signed-in student with class, section, roll number, and Student ID, highlights newly published exam admit cards, and displays live KPI cards for **Attendance Rate**, **Total Fees Billed**, **Fees Paid**, and **Balance Remaining**.

![Student Portal Overview](docs/screenshots/portal-overview.png)

#### Printable Examination Admit Cards (`/portal/admit-card`)
Displays official hall tickets released for the student's class section, complete with exam center, reporting time, verified candidate badge, subject-wise datesheet, exam instructions, and print-ready styling (`window.print()`).

![Student Admit Card](docs/screenshots/portal-admit-card.png)

#### Report Cards & Academic Results (`/portal/academics`)
Shows term-wise published results with theory marks, practical marks, subject totals, CBSE-style grades (`A1`, `A2`, etc.), overall percentage, pass/promoted status, and class teacher remarks in a print-friendly report card layout.

![Student Report Cards](docs/screenshots/portal-academics.png)

#### Daily Attendance Register (`/portal/attendance`)
Tracks overall attendance percentage against the 75% threshold, total logged present and absent days, punctuality score, and individual date-stamped roll-call entries marked by the class teacher.

![Student Attendance Register](docs/screenshots/portal-attendance.png)

#### Month-Wise Fee & Bus Ledger (`/portal/fees`)
Breaks down every monthly invoice into **Tuition**, **Bus Fee**, and **Other Charges** (e.g. Lab & Activity, Exam Fee), showing total billed, amount paid, remaining balance, payment mode, receipt numbers, and printable statements.

![Student Fee Ledger](docs/screenshots/portal-fees.png)

---

## 🛠 Admin & Faculty Workspace

The `/admin` workspace enforces strict **Role-Based Access Control (RBAC)** across both Next.js Edge Middleware (`src/middleware.ts`), server APIs (`/api/staff/workspace`, `/api/admin/staff/invite`), and Firestore/Storage Rules (`firestore.rules`, `storage.rules`).

### Role-Based Access Control Matrix

| Role | Default Landing | Permitted Modules |
| :--- | :--- | :--- |
| **`superadmin`** | `/admin` | Full system access: Approvals, Staff Accounts, System Settings, Audit Logs, Backup/Restore, All Academic & Finance Modules |
| **`admin`** (General Admin) | `/admin` | Classes, Students, Bulk CSV Import, Admissions Queue, Academics, Practice Tests, Finance & Fees, Reports |
| **`teacher`** | `/admin/classes` | Strictly scoped to **assigned class folders** (`classTeacherEmail` / `assignedClassIds`): Attendance, Admit Cards, Results, Own-Class Students |
| **`accountant`** (Finance Admin) | `/admin/fees` | Fee Ledger, Invoices, Payment Collection, Students Directory, Financial Reports |
| **`admissions_officer`** | `/admin/admissions` | Admissions Queue Review, Interview Scheduling, Status Updates, Reports |
| **`registrar`** | `/admin/classes` | Class Folders, Students Directory, Bulk CSV Import, Reports |
| **`app_admin`** | `/admin/cms` | Website & Campus CMS (News, Circulars, Gallery, About, Curriculum, Fees Page), Practice Tests |
| **`it_support`** (Support Admin) | `/admin/students` | Read-only Student Helpdesk Lookup, Admissions Status View, Audit Logs |
| **`counsellor`** | `/admin/students` | Students Directory & Confidential Counseling Notes (`/admin/counseling`) |

### Complete Admin Module Breakdown
- **Dashboard (`/admin`):** Role-scoped KPIs, quick action shortcuts, recent audit feed, and module launcher.
- **Approvals Queue (`/admin/approvals`):** SuperAdmin review queue for sensitive change requests (e.g. high-value fee edits, result overrides, backdated attendance).
- **Class Folders (`/admin/classes`):** Create/rename/delete class sections, assign class teachers by email, mark daily roll-call attendance, manage exam admit card schedules, publish term results, and import/export class result CSVs.
- **Students Directory (`/admin/students`) & Bulk CSV Import (`/admin/students/import`):** Full student CRUD, portal password management, and a **Dry-Run CSV Bulk Importer** (also backed by `bulkImportStudents` Cloud Function) that validates dates, class/section references, duplicate IDs, and auto-generates unique Student IDs, random portal passwords, and initial monthly fee invoices.
- **Admissions Queue (`/admin/admissions`):** Review incoming online applications, update pipeline stages (`Pending`, `Under Review`, `Interview Scheduled`, `Admitted`, `Rejected`), and enroll admitted applicants into classes atomically.
- **Exam & Academics (`/admin/academics`) & Practice Tests (`/admin/tests`):** Manage exam schedules, result publications, and online practice quizzes via `/api/tests`.
- **Finance & Fees (`/admin/fees`):** Month-wise billing with tuition, bus, and custom charges, partial/full payment recording, receipt generation, and Cloud Functions envelope-encrypted invoice/payment handlers (`createInvoice`, `recordPayment`, `getInvoiceDetails`, `getPaymentHistory`).
- **Website & Campus CMS (`/admin/cms`):** Live editor for Homepage News, Official Circulars, Campus Feed, Photo Gallery, Toppers, About Us / Leadership / Faculty, Curriculum Stages, Fee Schedule, and System Settings.
- **Communications (`/admin/communications`):** Audience-targeted broadcast composer with channel selection.
- **Staff Accounts (`/admin/staff`):** SuperAdmin-only staff directory and account provisioning (`POST /api/admin/staff/invite`) with Brevo welcome emails and SendGrid Cloud Function invites (`sendStaffInvite`).
- **Audit Logs (`/admin/audit`) & Reports (`/admin/reports`):** Security event logging (`audit_logs`) and one-click CSV exports for Admissions, Fee Collections, Student Roster, and Faculty Directory.
- **System Settings & Backup (`/admin/settings`):** Configure school name, trust name, affiliation number, active session, helpline/email/address, MFA enforcement, and full JSON backup/restore.

---

## 🔒 Security & Privacy Architecture

- **Edge Middleware (`src/middleware.ts`):** Applies sliding-window IP rate limiting across `/admin`, `/api/admin`, `/api/auth`, and `/login`, sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on private routes.
- **Signed `HttpOnly` Sessions (`src/lib/security/sessionToken.ts`):** Uses Web Crypto HMAC-SHA256 signatures for `mcs_admin_session`, `mcs_portal_session`, and short-lived `mcs_admin_otp_challenge` cookies.
- **2-Step Email OTP for Staff (`src/lib/security/adminOtpChallenge.ts`):** 6-digit CSPRNG OTP (`crypto.randomInt`), SHA-256 salted hash with `crypto.timingSafeEqual` verification, 5-minute TTL, 5-attempt lockout, 2-minute resend cooldown, and single-use invalidation.
- **Firestore & Storage Isolation (`firestore.rules`, `storage.rules`):** Single-SuperAdmin UID + email lock, `email_verified` requirement for staff, class-scoped teacher isolation, student/guardian read-only scoping, and immutable server-only `audit_logs` & `fee_invoices` writes.
- **Cloud KMS Envelope Encryption (`functions/src/security/encryption.ts`):** Generates per-record 256-bit DEKs for AES-256-GCM field encryption (`admin_profiles`, `fee_invoices`, `payments`) and wraps DEKs using Google Cloud KMS KEKs (with a local dev fallback for emulators).
- **Actor Sanitization (`src/lib/security/sanitizeActor.ts`):** Automatically strips staff email addresses from student-facing and public views, replacing them with institutional labels (e.g. `Examination Cell`, `School Administration`).

---

## 🧰 Tech Stack

- **Framework:** Next.js 15 (App Router, Turbopack/Webpack, Edge Middleware)
- **UI:** React 19, TypeScript 5.7, Tailwind CSS 3.4
- **Forms & Validation:** `react-hook-form`, `zod`, `@hookform/resolvers`
- **Backend & Auth:** Firebase Client SDK v11, Firebase Admin SDK, Google Identity Toolkit REST API, Firebase Cloud Functions v2
- **Security & Crypto:** Web Crypto HMAC-SHA256, Google Cloud KMS (`@google-cloud/kms`), Node `crypto` AES-256-GCM
- **Documents & Email:** `pdf-lib` (A4 PDF admission receipts), Brevo SMTP API, `@sendgrid/mail`
- **Testing:** Vitest 3, `@firebase/rules-unit-testing`

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 20+** and **npm**
- A **Firebase Project** (with Authentication, Firestore, and Storage enabled)
- *(Optional)* **Brevo** API key for Admin Login OTP and Admission PDF receipt emails
- *(Optional)* **SendGrid** API key & **Google Cloud KMS** keyring for Firebase Cloud Functions

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/workharshit/School-Management-System.git
cd School-Management-System

# Install Next.js app dependencies
npm install

# Install & build Firebase Cloud Functions (optional if deploying functions)
cd functions
npm install
npm run build
cd ..
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Key variables in `.env.local`:
- `NEXT_PUBLIC_SITE_URL` — Public base URL (e.g. `http://localhost:3000` in dev)
- `NEXT_PUBLIC_FIREBASE_*` — Firebase Web App config from Firebase Console
- `FIREBASE_SERVICE_ACCOUNT_KEY` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`) — Server-side service account for REST Admin operations & Student Portal login
- `SESSION_SECRET` — Strong random string (32+ chars) for signing session and OTP cookies
- `SUPERADMIN_EMAIL` — Primary SuperAdmin email address
- `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` — Transactional email delivery (Note: on `localhost` in `development` mode, if `BREVO_API_KEY` is omitted, Admin Login OTP prints directly to your server terminal!)

### 3. Configure Firebase Project & Security Rules

1. Update `.firebaserc` with your own Firebase project ID:
   ```json
   {
     "projects": {
       "default": "your-firebase-project-id"
     }
   }
   ```
2. Update `superAdminUid()` and `superAdminEmail()` in both `firestore.rules` and `storage.rules` to match your SuperAdmin Firebase Auth UID and email.
3. Deploy rules and promote your initial SuperAdmin account:
   ```bash
   npx firebase deploy --only firestore:rules,storage
   node scripts/make-admin.js your-superadmin@example.com superadmin
   ```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Testing & Verification

```bash
# Run unit & security tests (SchoolStore, Rate Limiter, HMAC Tokens, OTP, RBAC, PDF Receipts)
npm test

# TypeScript typecheck
npm run typecheck

# Production build
npm run build

# Start Firebase emulators (Auth + Firestore) for rules testing
npm run emulators

# Run Firestore Security Rules integration suite (while emulators are running)
npm run test:rules
```

---

## 📁 Project Structure

```text
.
├── docs/
│   └── screenshots/          # Real application screenshots used in README
├── functions/                # Firebase Cloud Functions (KMS encryption, bulk import, invites, invoices)
│   └── src/
│       ├── admin/            # Role claims & SendGrid staff invites
│       ├── admissions/       # Callable application submission
│       ├── auth/             # Auth user creation triggers
│       ├── config/           # KMS key path configuration
│       ├── finance/          # Envelope-encrypted invoice & payment callables
│       └── security/         # AES-256-GCM + Cloud KMS envelope encryption
├── public/images/            # School logo crest & campus banner
├── scripts/                  # Bootstrap CLI & emulator verification scripts
├── src/
│   ├── app/
│   │   ├── about/            # Mission, leadership, faculty & facilities
│   │   ├── admin/            # 15 role-protected Admin & Teacher modules
│   │   ├── admissions/       # Public admission form & PDF receipt workflow
│   │   ├── api/              # Next.js API routes (session, portal, admissions, sync, staff)
│   │   ├── contact/          # Department directory & inquiry form
│   │   ├── curriculum/       # Academic stages (Nursery–XII)
│   │   ├── events/           # Campus calendar with .ics export
│   │   ├── fees/             # Public fee structure page
│   │   ├── gallery/          # Categorized photo gallery
│   │   ├── login/            # Unified Student/Parent & Teacher/Admin login
│   │   ├── news/             # Official notices & circulars
│   │   ├── policies/         # Privacy, safeguarding & accessibility
│   │   └── portal/           # Student/Parent Portal (Overview, Admit Card, Academics, Attendance, Fees)
│   ├── components/           # Shared Navbar, Footer, SiteShell, Admin modals & UI components
│   ├── lib/
│   │   ├── email/            # Brevo OTP, staff welcome & admission PDF receipt builders
│   │   ├── firebase/         # Env-driven Firebase Client SDK & REST Server Admin helpers
│   │   ├── security/         # Session HMAC, OTP challenges, RBAC, rate limiter, sanitization
│   │   └── store/            # Reactive client/localStorage store & sync helpers
│   └── middleware.ts         # Edge rate limiting, security headers & RBAC route guard
├── tests/
│   ├── rules/                # Firestore Security Rules test suite
│   └── store/                # SchoolStore & security control unit tests
├── .env.example              # Environment variable template
├── .firebaserc               # Firebase project alias configuration
├── firestore.rules           # Firestore RBAC & field-isolation security rules
├── storage.rules             # Firebase Storage access rules
└── LICENSE                   # MIT License
```

---

## 🤝 Contributing

Contributions are welcome! Feel free to open an issue or submit a pull request:
1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Ensure `npm test`, `npm run typecheck`, and `npm run build` pass cleanly.
4. Open a pull request describing your changes.

---

## 📄 License

This project is open source and licensed under the [MIT License](LICENSE).

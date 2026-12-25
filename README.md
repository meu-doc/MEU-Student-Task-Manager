# MEU Student Task Manager

A university preliminary prototype that helps **students** organize their courses and tasks, lets **advisors** follow the progress of their assigned students, and lets **admins** manage users, courses and tasks.

> **SQLite version.** This copy of the project uses **SQLite** instead of MySQL, so it runs on any computer that has Node.js: there is no database server to install and no database password. The whole database is one file, `database/meu_task_manager.db`, created automatically on the first `npm start`. The screens, API and features are the same as the MySQL version.

The interface (17 screens) is converted from Google Stitch designs. Tailwind was replaced with plain, organized CSS that uses the same colors, fonts, spacing and components.

## Technologies

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (no frameworks) |
| Backend | Node.js, Express.js 5 |
| Database | SQLite (built into Node.js as `node:sqlite`) |
| Packages | `express`, `bcryptjs` (password hashing), `express-session` (login sessions), `dotenv` (settings from `.env`) |

Fonts and icons (Inter, Material Symbols) are loaded from Google Fonts, exactly like the Stitch designs.

## Project structure

```
MEU-Student-Task-Manager/
├── public/                 Everything the browser receives
│   ├── index.html          Sends the user to the login page
│   ├── pages/              The 17 application pages
│   ├── css/
│   │   ├── style.css       Design tokens + shared parts (header, cards, buttons, forms, badges, tables, pop-ups)
│   │   ├── auth.css        Login and Forgot Password
│   │   └── dashboard.css   Page layouts (summary cards, charts, calendar, lists, profile)
│   └── js/
│       ├── main.js         Shared helpers: apiRequest, initPage (login + role check), header, badges, dates
│       ├── auth.js         Login, student registration, forgot/reset password
│       ├── profile.js      Profile and change password
│       ├── dashboard.js    Student, Advisor and Admin dashboards
│       ├── courses.js      My Courses, Course Details, Course Management (+ course pop-up)
│       ├── tasks.js        My Tasks, Add/Edit Task, Task Management
│       ├── calendar.js     Monthly calendar
│       ├── notifications.js
│       ├── students.js     Advisor: Students List, Student Progress Report
│       └── users.js        Admin: User Management (+ user pop-up)
├── server/
│   ├── app.js              Starts Express, sessions, static files, routes, error handler
│   ├── config/database.js  Opens the SQLite database file
│   ├── middleware/auth.js  requireLogin and requireRole (role-based access control)
│   ├── routes/             Which URL calls which controller function
│   ├── controllers/        The logic for each URL (validation + SQL)
│   └── utils/              Small shared helpers (validation, task statistics)
├── database/
│   ├── schema.sql          Creates the database and the 6 tables
│   ├── sample-data.sql     Test data (not real people)
│   └── setup.js            Runs the SQL files and creates the first Admin
├── .env.example            Template for secret settings (copy to .env)
└── package.json
```

## How data flows

```
Browser page (HTML + JS)
   │  apiRequest('POST', '/api/tasks', {...})      ← public/js/main.js
   ▼
Express route   server/routes/taskRoutes.js        ← which function handles the URL
   │  requireLogin → requireRole('Student','Admin') ← server/middleware/auth.js
   ▼
Controller      server/controllers/taskController.js
   │  checks the data, then runs a parameterized SQL query (? placeholders)
   ▼
SQLite          task table (in database/meu_task_manager.db)
   │
   ▼  JSON answer goes back to the page, which re-draws the table / shows a message
```

## Installation

1. Install **Node.js 22.13 or newer** (the LTS version from https://nodejs.org). Nothing else is needed: no MySQL, no database password.
2. Open the project folder in VS Code and run in the terminal:
   ```
   npm install
   ```
3. Copy the settings template and fill it in:
   ```
   copy .env.example .env        (Windows)
   cp .env.example .env          (Mac / Linux)
   ```
   In `.env` set a long random `SESSION_SECRET`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD` for the first admin account.

## Database setup

You do not have to do anything: the first time you run `npm start`, the server finds an empty database and creates the tables, the test data and the first Admin by itself.

To start again from clean data at any time (stop the server first):

```
npm run db:setup:sample    # recreate tables + first Admin + test data
npm run db:setup           # recreate tables + first Admin only (no test data)
```

Both commands **delete all data** in `database/meu_task_manager.db`. To look inside the database you can open that file with a free viewer such as "DB Browser for SQLite".

The database file is listed in `.gitignore`, so each computer has its own data and nothing personal is uploaded to GitHub.

### Tables

| Table | Purpose | Key relationships |
|---|---|---|
| `user` | All accounts (Student / Advisor / Admin) | email and university ID are UNIQUE |
| `course` | A course of one student | `student_id` → user (CASCADE) |
| `task` | A task in one course | `course_id` → course (**ON DELETE CASCADE**: deleting a course deletes its tasks) |
| `notification` | Messages for a user | `user_id` → user, optional `task_id` → task |
| `progress_report` | Snapshots an advisor generates | `student_id`, `advisor_id` → user |
| `advisor_student` | Many-to-many advisors ↔ students | primary key (advisor_id, student_id) |

"Overdue" is not stored. A task is overdue when its status is not Completed and its due date is before today.

## Running the application

```
npm start          # normal start
npm run dev        # restarts automatically when you save a server file
```

Open http://localhost:3000. You will be taken to the login page.

## Test accounts (sample data only)

All sample students and advisors use the test password `Password123!`. The admin uses the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your own `.env`.

| Role | Email | Notes |
|---|---|---|
| Student | 202411591@meu.edu.jo (or ID 202411591) | 6 courses, 12 tasks |
| Student | 20210002@meu.edu.jo | |
| Student | 20210005@meu.edu.jo | deactivated: login is refused |
| Advisor | ahmad.hasan@meu.edu.jo | assigned: Hala, Omar |
| Advisor | lina.saleh@meu.edu.jo | assigned: Zaid |

New students can also create an account from the login page ("Create an account") with a `@meu.edu.jo` email and university ID.

## API summary

| Method | URL | Who |
|---|---|---|
| POST | /api/auth/login, /logout, /register, /forgot-password, /reset-password | everyone |
| GET | /api/auth/me | logged in |
| PUT | /api/profile, /api/profile/password | logged in |
| GET, POST, PUT, PATCH | /api/users, /api/users/:id, /api/users/:id/status | Admin |
| GET, POST, PUT, DELETE | /api/courses, /api/courses/:id | Student (own), Admin (all) |
| GET, POST, PUT, PATCH, DELETE | /api/tasks, /api/tasks/:id, /api/tasks/:id/status | Student (own), Admin (all) |
| GET, PATCH | /api/notifications, /unread-count, /:id/read, /read-all | logged in (own) |
| GET, POST | /api/advisor/students, /students/:id/report, /students/:id/reports | Advisor (assigned students only) |
| GET | /api/dashboard/student, /advisor, /admin | matching role |

## Security

- Passwords are hashed with bcrypt; plain passwords are never stored or returned.
- Every SQL query uses `?` placeholders (prevents SQL injection).
- Every private route checks the login **and the role on the server**; students only reach their own data, advisors only their assigned students.
- The session cookie is `httpOnly` and signed with `SESSION_SECRET`.
- Text from users is escaped before it is shown (prevents HTML/JS injection).
- Secrets live in `.env`, which is excluded by `.gitignore`.

## Known limitations (prototype)

- SQLite is meant for one computer and a small number of users at a time. That is enough for this prototype; a real university deployment would use a database server such as MySQL.

- **No email service**: the password-reset link is printed in the server terminal instead of being emailed.
- Sessions are kept in server memory, so everyone must log in again after the server restarts (all data in the SQLite file is kept).
- "Recent System Activity" on the admin dashboard is built from the created/updated dates of users, courses and tasks (there is no separate activity-log table), so deletions are not listed.
- Notifications for due-soon and overdue tasks are created when the student opens the app (there is no background scheduler).

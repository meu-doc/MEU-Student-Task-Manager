-- =============================================================
-- schema.sql - Creates the MEU Student Task Manager database
-- -------------------------------------------------------------
-- Tables (from the approved ERD):
--   1. user              - every account (Student, Advisor, Admin)
--   2. course            - a course that belongs to one student
--   3. task              - a task that belongs to one course
--   4. notification      - a message shown to one user
--   5. progress_report   - a report an advisor generates for a student
--   6. advisor_student   - links advisors and students (many-to-many)
--
-- This is the SQLite version. It is run by "npm run db:setup"
-- (database/setup.js). The whole database lives in one file:
--   database/meu_task_manager.db
--
-- Differences from MySQL, in short:
--   - INTEGER PRIMARY KEY AUTOINCREMENT instead of INT AUTO_INCREMENT
--   - CHECK (...) IN (...) instead of ENUM(...)
--   - 1 / 0 instead of TRUE / FALSE for BOOLEAN columns
--   - dates are stored as text: 'YYYY-MM-DD' and 'YYYY-MM-DD HH:MM:SS'
--   - triggers keep updated_at current (SQLite has no ON UPDATE)
--
-- WARNING: this script DELETES the old tables and creates them again.
-- =============================================================

-- Drop children before parents, because of the foreign keys
DROP TABLE IF EXISTS advisor_student;
DROP TABLE IF EXISTS progress_report;
DROP TABLE IF EXISTS notification;
DROP TABLE IF EXISTS task;
DROP TABLE IF EXISTS course;
DROP TABLE IF EXISTS user;

-- -------------------------------------------------------------
-- 1. USER
-- -------------------------------------------------------------
CREATE TABLE user (
  user_id             INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name           VARCHAR(100) NOT NULL,
  email               VARCHAR(150) NOT NULL UNIQUE,
  university_id       VARCHAR(20)  NULL UNIQUE,          -- students log in with email OR university ID
  password_hash       VARCHAR(255) NOT NULL,             -- bcrypt hash, never the plain password
  role                VARCHAR(10)  NOT NULL DEFAULT 'Student'
                      CHECK (role IN ('Student', 'Advisor', 'Admin')),
  is_active           BOOLEAN NOT NULL DEFAULT 1,        -- 0 = account deactivated by an admin
  reset_token_hash    VARCHAR(64)  NULL,                 -- used by "Forgot Password"
  reset_token_expires DATETIME     NULL,
  created_at          DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at          DATETIME NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- -------------------------------------------------------------
-- 2. COURSE  (one student has many courses)
-- Deleting a student deletes their courses.
-- -------------------------------------------------------------
CREATE TABLE course (
  course_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id  INT          NOT NULL,
  course_code VARCHAR(20)  NOT NULL,
  course_name VARCHAR(150) NOT NULL,
  semester    VARCHAR(30)  NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at  DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_course_student FOREIGN KEY (student_id)
    REFERENCES user (user_id) ON DELETE CASCADE,
  -- The same student cannot add the same course twice in one semester
  CONSTRAINT uq_course_per_student UNIQUE (student_id, course_code, semester)
);

-- -------------------------------------------------------------
-- 3. TASK  (one course has many tasks)
-- ON DELETE CASCADE: deleting a course also deletes its tasks.
-- "Overdue" is NOT stored: it is calculated
-- (status is not Completed AND due_date is before today).
-- -------------------------------------------------------------
CREATE TABLE task (
  task_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id    INT          NOT NULL,
  title        VARCHAR(200) NOT NULL,
  description  TEXT         NULL,
  due_date     DATE         NOT NULL,
  priority     VARCHAR(10)  NOT NULL DEFAULT 'Medium'
               CHECK (priority IN ('Low', 'Medium', 'High')),
  status       VARCHAR(15)  NOT NULL DEFAULT 'Pending'
               CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  completed_at DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at   DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_task_course FOREIGN KEY (course_id)
    REFERENCES course (course_id) ON DELETE CASCADE
);

-- -------------------------------------------------------------
-- 4. NOTIFICATION  (one user has many notifications)
-- task_id is optional: some notifications are about a task.
-- -------------------------------------------------------------
CREATE TABLE notification (
  notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INT NOT NULL,
  task_id         INT NULL,
  type            VARCHAR(10) NOT NULL DEFAULT 'Info'
                  CHECK (type IN ('Reminder', 'Overdue', 'Completed', 'Info')),
  message         VARCHAR(255) NOT NULL,
  is_read         BOOLEAN NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id)
    REFERENCES user (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_notification_task FOREIGN KEY (task_id)
    REFERENCES task (task_id) ON DELETE CASCADE
);

-- -------------------------------------------------------------
-- 5. PROGRESS_REPORT  (an advisor generates reports for a student)
-- The numbers are a snapshot taken when the report was generated.
-- -------------------------------------------------------------
CREATE TABLE progress_report (
  report_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id      INT NOT NULL,
  advisor_id      INT NOT NULL,
  total_tasks     INT NOT NULL DEFAULT 0,
  completed_tasks INT NOT NULL DEFAULT 0,
  pending_tasks   INT NOT NULL DEFAULT 0,
  overdue_tasks   INT NOT NULL DEFAULT 0,
  completion_rate REAL          NOT NULL DEFAULT 0,  -- percentage, e.g. 41.67
  generated_at    DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  CONSTRAINT fk_report_student FOREIGN KEY (student_id)
    REFERENCES user (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_report_advisor FOREIGN KEY (advisor_id)
    REFERENCES user (user_id) ON DELETE CASCADE
);

-- -------------------------------------------------------------
-- 6. ADVISOR_STUDENT  (associative table, many-to-many)
-- An advisor has many students, and a student can have many advisors.
-- The pair (advisor_id, student_id) is the primary key, so the same
-- pair cannot be stored twice.
-- -------------------------------------------------------------
CREATE TABLE advisor_student (
  advisor_id  INT NOT NULL,
  student_id  INT NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  PRIMARY KEY (advisor_id, student_id),
  CONSTRAINT fk_as_advisor FOREIGN KEY (advisor_id)
    REFERENCES user (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_as_student FOREIGN KEY (student_id)
    REFERENCES user (user_id) ON DELETE CASCADE
);

-- -------------------------------------------------------------
-- Triggers: keep updated_at current when a row changes
-- (MySQL does this with "ON UPDATE CURRENT_TIMESTAMP").
-- -------------------------------------------------------------
CREATE TRIGGER trg_user_updated AFTER UPDATE ON user
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE user SET updated_at = datetime('now', 'localtime') WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER trg_course_updated AFTER UPDATE ON course
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE course SET updated_at = datetime('now', 'localtime') WHERE course_id = NEW.course_id;
END;

CREATE TRIGGER trg_task_updated AFTER UPDATE ON task
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE task SET updated_at = datetime('now', 'localtime') WHERE task_id = NEW.task_id;
END;

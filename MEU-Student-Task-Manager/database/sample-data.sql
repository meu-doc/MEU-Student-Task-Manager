-- =============================================================
-- sample-data.sql - TEST DATA ONLY (not real people or passwords)
-- -------------------------------------------------------------
-- Every sample account below uses the test password:  Password123!
-- (stored as a bcrypt hash, never as plain text).
--
-- Task due dates are written relative to today (date('now', ...)), so the
-- "overdue", "due soon" and calendar examples always make sense
-- no matter which day you run this script.
--
-- The Admin account is NOT here. It is created by
-- "npm run db:setup" from the ADMIN_... values in your .env file.
-- =============================================================


-- -------------------------------------------------------------
-- Users: 2 advisors and 4 students
-- -------------------------------------------------------------
INSERT INTO user (full_name, email, university_id, password_hash, role, is_active) VALUES
  ('Dr. Ahmad Hasan',  'ahmad.hasan@meu.edu.jo',    NULL,        '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Advisor', 1),   -- id 1
  ('Dr. Lina Saleh',   'lina.saleh@meu.edu.jo',     NULL,        '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Advisor', 1),   -- id 2
  ('Hala alfayez',     '202411591@meu.edu.jo',   '202411591',  '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Student', 1),   -- id 3
  ('Omar Al-Zahrani',  '20210002@meu.edu.jo',   '20210002',  '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Student', 1),   -- id 4
  ('Zaid Al-Harbi',    '20210004@meu.edu.jo',   '20210004',  '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Student', 1),   -- id 5
  ('Rami Darwish',     '20210005@meu.edu.jo',   '20210005',  '$2b$10$5bwo/eTCUzLoIXvb7.l.2.UtDK4zobuiFGfEwQEg.wxdVhvDeZnPm', 'Student', 0);  -- id 6 (deactivated)

-- -------------------------------------------------------------
-- Advisor assignments (many-to-many)
-- Dr. Ahmad advises Hala and Omar. Dr. Lina advises Zaid.
-- -------------------------------------------------------------
INSERT INTO advisor_student (advisor_id, student_id) VALUES
  (1, 3), (1, 4),
  (2, 5);

-- -------------------------------------------------------------
-- Courses
-- -------------------------------------------------------------
INSERT INTO course (student_id, course_code, course_name, semester) VALUES
  (3, 'SE 320',   'Software Engineering',              'Fall 2026'),  -- id 1
  (3, 'CS 301',   'Data Structures & Algorithms',      'Fall 2026'),  -- id 2
  (3, 'DB 210',   'Database Systems',                  'Fall 2026'),  -- id 3
  (3, 'AI 340',   'Machine Learning Fundamentals',     'Fall 2026'),  -- id 4
  (3, 'NET 230',  'Computer Networks',                 'Fall 2026'),  -- id 5
  (3, 'MATH 205', 'Discrete Mathematics',              'Fall 2026'),  -- id 6
  (4, 'DB 210',   'Database Systems',                  'Fall 2026'),  -- id 7
  (4, 'SE 320',   'Software Engineering',              'Fall 2026'),  -- id 8
  (5, 'CS 330',   'Operating Systems',                 'Fall 2026'),  -- id 9
  (5, 'CS 301',   'Data Structures & Algorithms',      'Fall 2026');  -- id 10

-- -------------------------------------------------------------
-- Tasks for Hala (student id 3)
-- -------------------------------------------------------------
INSERT INTO task (course_id, title, description, due_date, priority, status, completed_at) VALUES
  (1, 'Submit SRS Document v2', 'Finalize use-case diagrams, non-functional requirements, and traceability matrix.', date('now', 'localtime', '+1 day'),  'High',   'In Progress', NULL),
  (1, 'Unit Testing Report for Auth Module', NULL,                    date('now', 'localtime', '+10 day'), 'Low',    'Pending',     NULL),
  (1, 'UML Sequence Diagrams Draft', NULL,                            date('now', 'localtime', '-9 day'),  'High',   'Completed',   datetime('now', 'localtime', '-10 day')),
  (2, 'Implement Binary Search Tree Lab', 'Insert, delete and in-order traversal.', date('now', 'localtime', '-2 day'),  'High',   'Pending',     NULL),
  (2, 'Graph Traversal Worksheet', NULL,                              date('now', 'localtime', '+8 day'),  'Medium', 'Pending',     NULL),
  (3, 'Normalize ER Diagram for Library DB', NULL,                    date('now', 'localtime', '+3 day'),  'Medium', 'Pending',     NULL),
  (3, 'SQL Joins & Indexing Quiz Prep', NULL,                         date('now', 'localtime', '-6 day'),  'Medium', 'Completed',   datetime('now', 'localtime', '-6 day')),
  (4, 'Train Linear Regression Baseline', NULL,                       date('now', 'localtime', '+5 day'),  'Medium', 'In Progress', NULL),
  (4, 'Data Preprocessing Notebook', NULL,                            date('now', 'localtime', '-13 day'), 'Medium', 'Completed',   datetime('now', 'localtime', '-13 day')),
  (5, 'Read Chapter 4: TCP Congestion Control', NULL,                 date('now', 'localtime', '-3 day'),  'Low',    'Pending',     NULL),
  (5, 'Subnetting Practice Set', NULL,                                date('now', 'localtime', '-4 day'),  'Low',    'Completed',   datetime('now', 'localtime', '-4 day')),
  (6, 'Graph Theory Problem Set 5', NULL,                             date('now', 'localtime', '+8 day'),  'Medium', 'Completed',   datetime('now', 'localtime', '-1 day'));

-- -------------------------------------------------------------
-- Tasks for the other students
-- -------------------------------------------------------------
INSERT INTO task (course_id, title, due_date, priority, status, completed_at) VALUES
  (7,  'Database Normalization Lab',          date('now', 'localtime', '-1 day'), 'Medium', 'Completed',   datetime('now', 'localtime', '-2 hour')),
  (7,  'Stored Procedures Exercise',          date('now', 'localtime', '+4 day'), 'Low',    'Pending',     NULL),
  (8,  'Requirements Elicitation Interview',  date('now', 'localtime', '+6 day'), 'High',   'In Progress', NULL),
  (9,  'Operating Systems Scheduling Report', date('now', 'localtime', '-2 day'), 'High',   'Completed',   datetime('now', 'localtime', '-2 day')),
  (9,  'Deadlock Detection Assignment',       date('now', 'localtime', '+2 day'), 'Medium', 'In Progress', NULL),
  (9,  'Memory Paging Quiz Prep',             date('now', 'localtime', '-1 day'), 'Low',    'Pending',     NULL),
  (10, 'Linked List Lab',                     date('now', 'localtime', '-5 day'), 'High',   'Pending',     NULL),
  (10, 'Heap Sort Implementation',            date('now', 'localtime', '-1 day'), 'Medium', 'Pending',     NULL),
  (10, 'Big-O Analysis Worksheet',            date('now', 'localtime', '+7 day'), 'Low',    'Completed',   datetime('now', 'localtime', '-1 day'));

-- -------------------------------------------------------------
-- A few notifications for Hala (more are created automatically
-- by the server for due-soon and overdue tasks)
-- -------------------------------------------------------------
INSERT INTO notification (user_id, task_id, type, message, is_read, created_at) VALUES
  (3, 7,  'Completed', 'Task marked as Completed: "SQL Joins & Indexing Quiz Prep" (DB 210)', 1, datetime('now', 'localtime', '-6 day')),
  (3, NULL, 'Info',    'Welcome to MEU Student Task Manager! Start by adding your courses.',  1, datetime('now', 'localtime', '-20 day'));

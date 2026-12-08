-- Demo data for departments, jobs, employees, and job history. Mirrors the
-- sample data in the browser prototype (.vscode/app.js).
-- Re-running is safe: existing rows are left unchanged.

INSERT INTO public.department (dept_code, dept_name, is_deleted, stamp)
VALUES
    ('D-001', 'Sales Floor',           false, 'CREATED system 2026-01-01 9:00 AM'),
    ('D-002', 'Repair & Service',      false, 'CREATED system 2026-01-01 9:00 AM'),
    ('D-003', 'Inventory & Receiving', false, 'CREATED system 2026-01-01 9:00 AM'),
    ('D-004', 'Administration',        true,  'DELETED user2 2026-10-13 1:01 PM')
ON CONFLICT (dept_code) DO NOTHING;

INSERT INTO public.job (job_code, job_desc, is_deleted, stamp)
VALUES
    ('J-001', 'Computer Sales Associate',   false, 'CREATED system 2026-01-01 9:00 AM'),
    ('J-002', 'Computer Repair Technician', false, 'CREATED system 2026-01-01 9:00 AM'),
    ('J-003', 'Inventory Specialist',       false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('J-004', 'Store Manager',              true,  'DELETED user2 2026-10-13 1:01 PM')
ON CONFLICT (job_code) DO NOTHING;

INSERT INTO public.employee (emp_no, last_name, first_name, gender, birth_date, hire_date, sep_date, is_deleted, stamp)
VALUES
    ('E-001', 'Santos', 'Maria', 'F', DATE '1990-05-12', DATE '2020-03-01', NULL,              false, 'CREATED system 2026-01-15 10:00 AM'),
    ('E-002', 'Reyes',  'Juan',  'M', DATE '1988-11-03', DATE '2019-07-15', NULL,              false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('E-003', 'Cruz',   'Ana',   'F', DATE '1995-02-20', DATE '2021-01-10', NULL,              false, 'CREATED system 2026-02-01 9:00 AM'),
    ('E-004', 'Garcia', 'Pedro', 'M', DATE '1985-08-30', DATE '2018-05-01', DATE '2025-12-31', true,  'DELETED user2 2026-10-13 1:01 PM')
ON CONFLICT (emp_no) DO NOTHING;

INSERT INTO public.job_history (emp_no, eff_date, job_code, dept_code, salary, is_deleted, stamp)
VALUES
    ('E-001', DATE '2020-03-01', 'J-001', 'D-001', 45000, false, 'CREATED system 2020-03-01 9:00 AM'),
    ('E-001', DATE '2023-01-01', 'J-001', 'D-001', 52000, false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('E-002', DATE '2019-07-15', 'J-002', 'D-002', 55000, false, 'CREATED system 2019-07-15 9:00 AM'),
    ('E-003', DATE '2021-01-10', 'J-003', 'D-003', 38000, false, 'CREATED system 2021-01-10 9:00 AM'),
    ('E-004', DATE '2018-05-01', 'J-004', 'D-004', 42000, true,  'DELETED user2 2026-10-13 1:01 PM')
ON CONFLICT (emp_no, eff_date) DO NOTHING;

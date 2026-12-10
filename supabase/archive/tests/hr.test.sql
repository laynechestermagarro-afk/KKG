BEGIN;

SELECT plan(20);

-- Employee current job and department ---------------------------------------

SELECT has_view('public', 'employee_current_job', 'employee_current_job view exists');

SELECT results_eq(
    $$SELECT job_code, dept_code, dept_name, salary, job_eff_date
      FROM public.employee_current_job
      WHERE emp_no = 'E-001'$$,
    $$VALUES ('J-001'::text, 'D-001'::text, 'Sales Floor'::text,
              52000.00::numeric, DATE '2023-01-01')$$,
    'current job is the latest job history row'
);
SELECT is(
    (SELECT job_desc FROM public.employee_current_job WHERE emp_no = 'E-002'),
    'Computer Repair Technician',
    'current job includes the job description'
);
SELECT ok(
    NOT EXISTS (SELECT 1 FROM public.employee_current_job WHERE emp_no = 'E-004'),
    'soft-deleted employees are hidden'
);
SELECT ok(
    (SELECT is_employed FROM public.employee_current_job WHERE emp_no = 'E-003'),
    'employees without a separation date are employed'
);

SELECT is(
    (SELECT salary FROM public.employee_job_as_of(DATE '2022-12-31') WHERE emp_no = 'E-001'),
    45000.00::numeric,
    'employee_job_as_of returns the job in effect on that date'
);
SELECT results_eq(
    $$SELECT emp_no FROM public.employee_job_as_of(DATE '2026-01-01')$$,
    ARRAY['E-003', 'E-002', 'E-001'],
    'employee_job_as_of lists employed staff sorted by last name'
);
SELECT is_empty(
    $$SELECT emp_no FROM public.employee_job_as_of(DATE '2019-01-01')$$,
    'employees without an active job on that date are left out'
);

-- Job history validation ------------------------------------------------------

SELECT throws_ok(
    $$INSERT INTO public.job_history (emp_no, eff_date, job_code, dept_code, salary)
      VALUES ('E-001', DATE '2023-01-01', 'J-002', 'D-002', 60000)$$,
    '23505', NULL,
    'rejects a second job history row on the same effective date'
);
SELECT lives_ok(
    $$INSERT INTO public.job_history (emp_no, eff_date, job_code, dept_code, salary)
      VALUES ('E-001', DATE '2024-06-01', 'J-002', 'D-002', 60000)$$,
    'accepts a job history row on a new effective date'
);
SELECT results_eq(
    $$SELECT job_code, dept_name FROM public.employee_current_job WHERE emp_no = 'E-001'$$,
    $$VALUES ('J-002'::text, 'Repair & Service'::text)$$,
    'current job follows the newest effective date'
);
SELECT throws_ok(
    $$INSERT INTO public.job_history (emp_no, eff_date, job_code, dept_code, salary)
      VALUES ('E-002', DATE '2025-01-01', 'J-002', 'D-002', 0)$$,
    '23514', NULL,
    'rejects a zero salary'
);
SELECT throws_ok(
    $$INSERT INTO public.employee (emp_no, last_name, first_name, gender, hire_date, sep_date)
      VALUES ('E-900', 'Test', 'Test', 'F', DATE '2026-01-01', DATE '2025-01-01')$$,
    '23514', NULL,
    'rejects a separation date before the hire date'
);
SELECT throws_ok(
    $$INSERT INTO public.employee (emp_no, last_name, first_name, gender, hire_date)
      VALUES ('E-901', 'Test', 'Test', 'X', DATE '2026-01-01')$$,
    '23514', NULL,
    'rejects an unknown gender code'
);

-- Child-record delete checks ------------------------------------------------

SELECT throws_ok(
    $$DELETE FROM public.job WHERE job_code = 'J-001'$$,
    '23503', NULL,
    'cannot hard-delete a job that has job history'
);
SELECT throws_ok(
    $$DELETE FROM public.department WHERE dept_code = 'D-002'$$,
    '23503', NULL,
    'cannot hard-delete a department that has job history'
);
SELECT is_empty(
    $$SELECT con.conrelid::regclass::text || '.' || con.conname
      FROM pg_catalog.pg_constraint AS con
      WHERE con.contype = 'f'
        AND con.confrelid IN (
            'public.employee'::regclass,
            'public.job'::regclass,
            'public.department'::regclass
        )
        AND con.confdeltype NOT IN ('r', 'a')$$,
    'every foreign key to employee/job/department uses ON DELETE RESTRICT or NO ACTION'
);

-- Soft-deleted history is ignored ------------------------------------------------

UPDATE public.job_history
SET is_deleted = true
WHERE emp_no = 'E-001' AND eff_date IN (DATE '2023-01-01', DATE '2024-06-01');

SELECT is(
    (SELECT salary FROM public.employee_current_job WHERE emp_no = 'E-001'),
    45000.00::numeric,
    'soft-deleted job history rows are skipped'
);

-- Lookup performance ----------------------------------------------------------------

CREATE FUNCTION pg_temp.plan_of(p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
    v_line text;
    v_plan text := '';
BEGIN
    FOR v_line IN EXECUTE 'EXPLAIN (COSTS OFF) ' || p_sql LOOP
        v_plan := v_plan || v_line || E'\n';
    END LOOP;
    RETURN v_plan;
END;
$$;

SET LOCAL enable_seqscan = off;

SELECT matches(
    pg_temp.plan_of($$SELECT job_code FROM public.job_history
                      WHERE emp_no = 'E-001' AND NOT is_deleted
                        AND eff_date <= DATE '2026-01-01'
                      ORDER BY eff_date DESC LIMIT 1$$),
    'Index (Only )?Scan using job_history_',
    'current-job lookup uses an index on job_history'
);

SELECT has_index(
    'public', 'job_history', 'job_history_active_lookup_idx',
    'job_history has the active lookup index'
);

SELECT * FROM finish();

ROLLBACK;

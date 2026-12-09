BEGIN;

SELECT plan(17);

SELECT has_view('public', 'employee_current_job', 'current job and department view exists');
SELECT is((SELECT count(*)::integer FROM public.department), 4, 'HR demo contains four departments');
SELECT is((SELECT count(*)::integer FROM public.job), 5, 'HR demo contains five jobs');
SELECT is((SELECT count(*)::integer FROM public.employee), 4, 'HR demo contains four employees');
SELECT is((SELECT count(*)::integer FROM public.employee_job_history), 6, 'HR demo contains six history rows');

SELECT results_eq(
  $$SELECT employee_code, job_title, department_name, salary
    FROM public.employee_current_job WHERE employee_code='E-001'$$,
  $$VALUES ('E-001'::text, 'Software Engineer'::text, 'Engineering'::text, 84000::numeric)$$,
  'current employee assignment resolves latest effective job, department, and salary'
);
SELECT results_eq(
  $$SELECT employee_code, job_title, department_name
    FROM public.employee_current_job WHERE employee_code='E-002'$$,
  $$VALUES ('E-002'::text, 'Sales Executive'::text, 'Sales'::text)$$,
  'current assignment uses the department stored in job history'
);
SELECT is_empty(
  $$SELECT employee_code FROM public.employee_current_job WHERE employee_code='E-004'$$,
  'separated employees are excluded from current assignment view'
);

INSERT INTO public.employee(employee_code,full_name,hire_date)
VALUES ('E-900','Employee without history',DATE '2026-01-01');
SELECT ok(
  EXISTS (SELECT 1 FROM public.employee_current_job WHERE employee_code='E-900' AND job_code IS NULL AND department_code IS NULL),
  'current assignment view retains active employees without history'
);

SELECT throws_ok(
  $$INSERT INTO public.employee_job_history(employee_code,job_code,department_code,effective_date,salary)
    VALUES ('E-001','J-001','D-001',DATE '2021-04-19',50000)$$,
  '23505', NULL,
  'an employee cannot have two history records with the same effective date'
);

SELECT throws_ok(
  $$DELETE FROM public.employee WHERE employee_code='E-001'$$,
  '23503', NULL,
  'cannot hard-delete an employee referenced by job history'
);
SELECT throws_ok(
  $$DELETE FROM public.department WHERE department_code='D-001'$$,
  '23503', NULL,
  'cannot hard-delete a department referenced by jobs or history'
);
SELECT throws_ok(
  $$DELETE FROM public.job WHERE job_code='J-001'$$,
  '23503', NULL,
  'cannot hard-delete a job referenced by employee history'
);

SELECT has_column('public','app_user','employee_code','app_user has an employee link');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
          WHERE conname='app_user_employee_code_fkey'
            AND conrelid='public.app_user'::regclass
            AND confrelid='public.employee'::regclass
            AND confdeltype='r'),
  'linked employees cannot be hard-deleted while an account references them'
);
SELECT ok(
  (SELECT count(*)::integer=6 FROM pg_catalog.pg_constraint
   WHERE contype='f'
     AND confrelid IN ('public.employee'::regclass,'public.department'::regclass,'public.job'::regclass)
     AND confdeltype='r'),
  'all employee, department, and job foreign keys use ON DELETE RESTRICT'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='employee_current_name_idx')
  AND EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='job_department_code_idx')
  AND EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='employee_job_history_job_code_idx')
  AND EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='employee_job_history_department_code_idx')
  AND EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='sale_employee_code_idx'),
  'HR current-directory and child-key indexes exist'
);

SELECT * FROM finish();
ROLLBACK;

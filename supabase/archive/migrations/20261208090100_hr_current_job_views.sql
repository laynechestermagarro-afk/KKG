-- Employee current job and department.
--
-- An employee's job and department on a date come from their latest
-- non-deleted job_history row whose eff_date is on or before that date.

-- Covering index so the "latest row per employee" lookup can be an
-- index-only scan that skips deleted history.
CREATE INDEX job_history_active_lookup_idx
    ON public.job_history (emp_no, eff_date DESC)
    INCLUDE (job_code, dept_code, salary)
    WHERE NOT is_deleted;

-- Every employee record that is not soft-deleted, with today's job and
-- department. Job columns are NULL for employees with no job history yet.
CREATE VIEW public.employee_current_job
WITH (security_invoker = true) AS
SELECT
    e.emp_no,
    e.last_name,
    e.first_name,
    e.hire_date,
    e.sep_date,
    (e.sep_date IS NULL OR e.sep_date >= current_date) AS is_employed,
    jh.job_code,
    j.job_desc,
    jh.dept_code,
    d.dept_name,
    jh.salary,
    jh.eff_date AS job_eff_date
FROM public.employee AS e
LEFT JOIN LATERAL (
    SELECT h.job_code, h.dept_code, h.salary, h.eff_date
    FROM public.job_history AS h
    WHERE h.emp_no = e.emp_no
      AND NOT h.is_deleted
      AND h.eff_date <= current_date
    ORDER BY h.eff_date DESC
    LIMIT 1
) AS jh ON true
LEFT JOIN public.job AS j ON j.job_code = jh.job_code
LEFT JOIN public.department AS d ON d.dept_code = jh.dept_code
WHERE NOT e.is_deleted;

-- Job and department of every employee who was employed on p_as_of
-- (hired on or before it and not yet separated). Includes employee records
-- that are soft-deleted today, so historical reports stay complete.
CREATE OR REPLACE FUNCTION public.employee_job_as_of(
    p_as_of date DEFAULT current_date
)
RETURNS TABLE (
    emp_no text,
    last_name text,
    first_name text,
    job_code text,
    job_desc text,
    dept_code text,
    dept_name text,
    salary numeric,
    job_eff_date date
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT
        e.emp_no,
        e.last_name,
        e.first_name,
        jh.job_code,
        j.job_desc,
        jh.dept_code,
        d.dept_name,
        jh.salary,
        jh.eff_date
    FROM public.employee AS e
    JOIN LATERAL (
        SELECT h.job_code, h.dept_code, h.salary, h.eff_date
        FROM public.job_history AS h
        WHERE h.emp_no = e.emp_no
          AND NOT h.is_deleted
          AND h.eff_date <= p_as_of
        ORDER BY h.eff_date DESC
        LIMIT 1
    ) AS jh ON true
    JOIN public.job AS j ON j.job_code = jh.job_code
    JOIN public.department AS d ON d.dept_code = jh.dept_code
    WHERE e.hire_date <= p_as_of
      AND (e.sep_date IS NULL OR e.sep_date >= p_as_of)
    ORDER BY e.last_name, e.first_name, e.emp_no;
$$;

REVOKE ALL ON FUNCTION public.employee_job_as_of(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_job_as_of(date) TO authenticated;

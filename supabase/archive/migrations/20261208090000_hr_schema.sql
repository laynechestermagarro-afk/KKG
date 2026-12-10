-- Human resources tables: department, job, employee, and job history.
--
-- Rows are soft-deleted with is_deleted. Foreign keys use ON DELETE RESTRICT
-- so a department, job, or employee that still has job history cannot be
-- hard-deleted.
--
-- Job history validation: an employee can have only one job history row per
-- effective date (primary key emp_no, eff_date), whatever the job or
-- department. To change an entry, edit or restore the existing row.

CREATE TABLE public.department (
    dept_code text PRIMARY KEY,
    dept_name text NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT department_dept_code_format
        CHECK (dept_code = btrim(dept_code) AND length(dept_code) BETWEEN 1 AND 20),
    CONSTRAINT department_dept_name_not_blank
        CHECK (length(btrim(dept_name)) BETWEEN 1 AND 100)
);

CREATE TABLE public.job (
    job_code text PRIMARY KEY,
    job_desc text NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT job_job_code_format
        CHECK (job_code = btrim(job_code) AND length(job_code) BETWEEN 1 AND 20),
    CONSTRAINT job_job_desc_not_blank
        CHECK (length(btrim(job_desc)) BETWEEN 1 AND 100)
);

CREATE TABLE public.employee (
    emp_no text PRIMARY KEY,
    last_name text NOT NULL,
    first_name text NOT NULL,
    gender text NOT NULL,
    birth_date date,
    hire_date date NOT NULL,
    sep_date date,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT employee_emp_no_format
        CHECK (emp_no = btrim(emp_no) AND length(emp_no) BETWEEN 1 AND 20),
    CONSTRAINT employee_last_name_not_blank
        CHECK (length(btrim(last_name)) BETWEEN 1 AND 60),
    CONSTRAINT employee_first_name_not_blank
        CHECK (length(btrim(first_name)) BETWEEN 1 AND 60),
    CONSTRAINT employee_gender_valid
        CHECK (gender IN ('M', 'F', 'O')),
    CONSTRAINT employee_sep_date_after_hire
        CHECK (sep_date IS NULL OR sep_date >= hire_date),
    CONSTRAINT employee_birth_date_before_hire
        CHECK (birth_date IS NULL OR birth_date < hire_date)
);

CREATE TABLE public.job_history (
    emp_no text NOT NULL
        REFERENCES public.employee(emp_no)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    eff_date date NOT NULL,
    job_code text NOT NULL
        REFERENCES public.job(job_code)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    dept_code text NOT NULL
        REFERENCES public.department(dept_code)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    salary numeric(12, 2) NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT job_history_no_duplicate_eff_date PRIMARY KEY (emp_no, eff_date),
    CONSTRAINT job_history_salary_positive CHECK (salary > 0)
);

-- Codes are unique regardless of case, like customer and product codes.
CREATE UNIQUE INDEX department_dept_code_lower_key
    ON public.department (lower(dept_code));
CREATE UNIQUE INDEX job_job_code_lower_key
    ON public.job (lower(job_code));
CREATE UNIQUE INDEX employee_emp_no_lower_key
    ON public.employee (lower(emp_no));

-- Indexes for the job/department foreign keys (used by delete checks and
-- "who works in this department" queries).
CREATE INDEX job_history_job_code_idx ON public.job_history (job_code);
CREATE INDEX job_history_dept_code_idx ON public.job_history (dept_code);

CREATE TRIGGER department_set_updated_at
    BEFORE UPDATE ON public.department
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER job_set_updated_at
    BEFORE UPDATE ON public.job
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER employee_set_updated_at
    BEFORE UPDATE ON public.employee
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER job_history_set_updated_at
    BEFORE UPDATE ON public.job_history
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.department ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_history ENABLE ROW LEVEL SECURITY;

-- [S2-DBA-04] pgTAP tests for Customer hard-delete and soft-delete child-record checks.
BEGIN;

SELECT plan(9);

-- Confirm FK constraint on sale.cust_no enforces RESTRICT ------------------

SELECT is(
    (SELECT count(*)::integer
     FROM pg_catalog.pg_constraint
     WHERE contype = 'f'
       AND conrelid = 'public.sale'::regclass
       AND confrelid = 'public.customer'::regclass
       AND confdeltype = 'r'),
    1,
    'sale.cust_no foreign key enforces ON DELETE RESTRICT'
);

SELECT has_function(
    'public',
    'customer_has_active_sales',
    ARRAY['text'],
    'customer_has_active_sales helper exists'
);

SELECT ok(
    has_function_privilege('service_role', 'public.customer_has_active_sales(text)', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.customer_has_active_sales(text)', 'EXECUTE'),
    'customer_has_active_sales is executable by service_role only'
);

-- Seed isolated test fixtures inside this rolled-back transaction ----------

INSERT INTO auth.users (id, email)
VALUES ('00000000-0000-0000-0000-00000000d004', 'dba04-tester@hope.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_user (id, email, full_name, role, status, blocked)
VALUES ('00000000-0000-0000-0000-00000000d004', 'dba04-tester@hope.local', 'DBA04 Tester', 'superadmin', 'Active', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
VALUES
    ('C-DEL-CHILD', 'Customer With Active Sale', '10 Commerce Way', 'Net 30'),
    ('C-DEL-FREE',  'Customer With No Sales',    '20 Commerce Way', 'COD');

INSERT INTO public.sale (sale_no, cust_no, employee_code, sale_date, total, is_deleted, created_by)
VALUES ('T-DEL-001', 'C-DEL-CHILD', 'E-001', DATE '2026-10-10', 100.00, false, '00000000-0000-0000-0000-00000000d004');

SELECT is(
    public.customer_has_active_sales('C-DEL-CHILD'),
    true,
    'customer_has_active_sales returns true when an active sale exists'
);

SELECT is(
    public.customer_has_active_sales('C-DEL-FREE'),
    false,
    'customer_has_active_sales returns false when no sales exist'
);

-- Hard delete blocked for customer with sales, allowed without sales -------

SELECT throws_ok(
    $$DELETE FROM public.customer WHERE cust_no = 'C-DEL-CHILD'$$,
    '23503', NULL,
    'cannot hard-delete a customer referenced by a sale'
);

SELECT lives_ok(
    $$DELETE FROM public.customer WHERE cust_no = 'C-DEL-FREE'$$,
    'can hard-delete a customer with no child sales'
);

-- Soft delete blocked while active sale exists, allowed once sale deleted --

SELECT throws_ok(
    $$UPDATE public.customer SET is_deleted = true WHERE cust_no = 'C-DEL-CHILD'$$,
    '23503', NULL,
    'cannot soft-delete a customer while active sales transactions exist'
);

UPDATE public.sale SET is_deleted = true WHERE sale_no = 'T-DEL-001';

SELECT lives_ok(
    $$UPDATE public.customer SET is_deleted = true WHERE cust_no = 'C-DEL-CHILD'$$,
    'can soft-delete a customer once all child sales are soft-deleted'
);

SELECT * FROM finish();

ROLLBACK;

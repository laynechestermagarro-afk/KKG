-- [S4-DEV-06] pgTAP tests for public.customer_balance view and balance aggregation.
BEGIN;

SELECT plan(7);

SELECT has_view('public', 'customer_balance', 'customer_balance view exists');

SELECT ok(
    has_table_privilege('service_role', 'public.customer_balance', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.customer_balance', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.customer_balance', 'SELECT'),
    'customer_balance is readable by service_role only'
);

-- Seed isolated multi-sale & multi-payment fixtures ------------------------

INSERT INTO auth.users (id, email)
VALUES ('00000000-0000-0000-0000-00000000b406', 's4dev06-tester@hope.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_user (id, email, full_name, role, status, blocked)
VALUES ('00000000-0000-0000-0000-00000000b406', 's4dev06-tester@hope.local', 'S4 Balance Tester', 'superadmin', 'Active', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
VALUES
    ('C-BAL-1', 'Balance Active Corp', '100 Ledger Way', 'Net 30'),
    ('C-BAL-2', 'Zero Sales Corp',     '200 Ledger Way', 'COD');

INSERT INTO public.sale (sale_no, cust_no, employee_code, sale_date, total, is_deleted, created_by)
VALUES
    ('T-BAL-001', 'C-BAL-1', 'E-001', DATE '2026-10-01', 300.00, false, '00000000-0000-0000-0000-00000000b406'),
    ('T-BAL-002', 'C-BAL-1', 'E-001', DATE '2026-10-05', 200.00, false, '00000000-0000-0000-0000-00000000b406'),
    ('T-BAL-DEL', 'C-BAL-1', 'E-001', DATE '2026-10-06', 999.00, true,  '00000000-0000-0000-0000-00000000b406');

INSERT INTO public.sale_detail (sale_no, prod_code, quantity, unit_price)
VALUES
    ('T-BAL-001', 'P-001', 2, 100.00),
    ('T-BAL-001', 'P-002', 1, 100.00),
    ('T-BAL-002', 'P-003', 4,  50.00),
    ('T-BAL-DEL', 'P-001', 1, 999.00);

INSERT INTO public.payment (payment_no, sale_no, payment_date, method, reference, amount, created_by)
VALUES
    ('PAY-BAL-1', 'T-BAL-001', DATE '2026-10-02', 'Cash',          'REF-1', 120.00, '00000000-0000-0000-0000-00000000b406'),
    ('PAY-BAL-2', 'T-BAL-001', DATE '2026-10-03', 'Bank transfer', 'REF-2', 180.00, '00000000-0000-0000-0000-00000000b406'),
    ('PAY-BAL-3', 'T-BAL-002', DATE '2026-10-06', 'Card',          'REF-3',  50.00, '00000000-0000-0000-0000-00000000b406');

SELECT is(
    (SELECT total_sales FROM public.customer_balance WHERE cust_no = 'C-BAL-1'),
    500.00::numeric,
    'customer_balance sums active sales from line items and excludes soft-deleted sales'
);

SELECT is(
    (SELECT total_paid FROM public.customer_balance WHERE cust_no = 'C-BAL-1'),
    350.00::numeric,
    'customer_balance sums all recorded payments across active sales without duplication'
);

SELECT is(
    (SELECT outstanding_balance FROM public.customer_balance WHERE cust_no = 'C-BAL-1'),
    150.00::numeric,
    'customer_balance computes exact remaining balance across sales'
);

SELECT is(
    (SELECT open_sales_count FROM public.customer_balance WHERE cust_no = 'C-BAL-1'),
    1,
    'customer_balance counts only active sales with remaining balance > 0'
);

SELECT is(
    (SELECT ROW(sales_count, total_sales, total_paid, outstanding_balance)::text
     FROM public.customer_balance WHERE cust_no = 'C-BAL-2'),
    '(0,0.00,0.00,0.00)',
    'customers with no sales appear with zeroed financial totals'
);

SELECT * FROM finish();

ROLLBACK;

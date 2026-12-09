-- [S2-DBA-05] pgTAP tests verifying Customer demo data integrity and idempotency.
BEGIN;

SELECT plan(7);

-- Baseline migration seed checks ------------------------------------------

SELECT ok(
    (SELECT count(*) FROM public.customer WHERE cust_no IN ('C-001', 'C-002', 'C-003', 'C-004', 'C-005')) = 5,
    'baseline demo customers C-001 through C-005 are present'
);

SELECT ok(
    EXISTS (SELECT 1 FROM public.customer WHERE NOT is_deleted)
    AND EXISTS (SELECT 1 FROM public.customer WHERE is_deleted),
    'baseline seed includes both active and soft-deleted customers'
);

-- Extended demo dataset insert & idempotency ------------------------------

INSERT INTO public.customer (cust_no, cust_name, address, pay_terms, is_deleted, stamp)
VALUES
    ('C-006', 'Summit Logistics Co.',        '410 Harbor Blvd, Cebu City',         'Net 60',  false, 'CREATED system 2026-10-06 08:30 AM'),
    ('C-007', 'Greenfield Medical Clinic',   '88 Rizal Ave, Makati City',          'Net 30',  false, 'CREATED system 2026-10-06 09:15 AM'),
    ('C-008', 'Aurora Design Collective',    '15 Bonifacio High St, Taguig',       'Net 7',   false, 'CREATED system 2026-10-07 10:00 AM'),
    ('C-009', 'Pacific Rim Hardware Supply', '902 Ortigas Center, Pasig City',     'Net 90',  false, 'CREATED system 2026-10-07 11:45 AM'),
    ('C-010', 'Solstice Roasters & Cafe',    '24 Maginhawa St, Quezon City',       'COD',     false, 'CREATED system 2026-10-08 01:20 PM'),
    ('C-011', 'Vanguard Security Systems',   '500 Ayala Ave, Makati City',         'Net 45',  false, 'CREATED system 2026-10-08 02:10 PM'),
    ('C-012', 'Bluewave Marine Services',    '77 Pier South Rd, Davao City',       'Prepaid', false, 'CREATED system 2026-10-09 03:05 PM'),
    ('C-013', 'Crestline Office Interiors',  '312 Shaw Blvd, Mandaluyong City',    'Net 15',  false, 'CREATED system 2026-10-09 04:40 PM'),
    ('C-014', 'Legacy Printworks Ltd.',      '19 Escolta St, Manila',              'Net 30',  true,  'DELETED system 2026-10-12 05:00 PM'),
    ('C-015', 'Horizon Cloud Partners',      '1400 IT Park, Cebu City',            'Net 60',  false, 'CREATED system 2026-10-14 09:00 AM')
ON CONFLICT (cust_no) DO NOTHING;

SELECT is(
    (SELECT count(*)::integer FROM public.customer WHERE cust_no BETWEEN 'C-001' AND 'C-015'),
    15,
    'combined baseline and extended demo data contains 15 customers'
);

SELECT is(
    (SELECT count(DISTINCT pay_terms)::integer FROM public.customer WHERE cust_no BETWEEN 'C-001' AND 'C-015'),
    8,
    'combined demo dataset covers all 8 supported payment terms'
);

SELECT is(
    (SELECT count(*)::integer FROM public.customer WHERE cust_no BETWEEN 'C-001' AND 'C-015' AND is_deleted),
    2,
    'combined demo dataset contains two soft-deleted customers for restore testing'
);

SELECT is(
    (SELECT count(*)::integer FROM public.customer WHERE cust_no BETWEEN 'C-001' AND 'C-015' AND search_text IS NOT NULL),
    15,
    'generated search_text is populated for every demo customer'
);

-- Re-running the seed with ON CONFLICT DO NOTHING leaves row count intact -

INSERT INTO public.customer (cust_no, cust_name, address, pay_terms, is_deleted, stamp)
VALUES ('C-006', 'Duplicate Ignored', 'Elsewhere', 'COD', false, 'IGNORED')
ON CONFLICT (cust_no) DO NOTHING;

SELECT is(
    (SELECT cust_name FROM public.customer WHERE cust_no = 'C-006'),
    'Summit Logistics Co.',
    're-running demo seed preserves existing customer rows idempotently'
);

SELECT * FROM finish();

ROLLBACK;

-- [S2-DBA-05] Extended realistic Customer demo dataset for QA and demonstrations.
--
-- Supplements the five baseline prototype customers (C-001 through C-005) from
-- supabase/migrations/20261206090200_seed_customer_product_demo.sql with ten
-- additional accounts spanning all supported pay_terms values (COD, Prepaid,
-- Net 7, Net 15, Net 30, Net 45, Net 60, Net 90) plus active and soft-deleted
-- states. Safe to re-run: existing rows are preserved via ON CONFLICT DO NOTHING.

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

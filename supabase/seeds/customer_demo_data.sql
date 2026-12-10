-- [S2-DBA-05] Extra customer demo data for QA and demonstrations.
--
-- Rewritten 2026-12-09 for the live HOPE customer table (custno varchar(5),
-- custname varchar(20), address varchar(50), payterm COD / 30D / 45D). The
-- first version used the archived cust_no / cust_name / pay_terms columns and
-- pay terms such as 'Net 60' that the live pay_ck check does not allow.
--
-- 20261028090000_hope_base_schema.sql already loads customers C0001-C0082.
-- This adds ten more (C0083-C0092) covering all three pay terms, with C0091
-- soft-deleted so the restore flow can be demonstrated.
--
-- Loaded by `npx.cmd supabase db reset` (config.toml [db.seed]). Safe to run
-- again: existing customers are left as they are. The stamp and audit
-- triggers fill stamp and audit_log as for any other insert.

insert into public.customer (custno, custname, address, payterm)
values
    ('C0083', 'Summit Logistics Co',  '410 Harbor Blvd, Cebu City',      '45D'),
    ('C0084', 'Greenfield Clinic',    '88 Rizal Ave, Makati City',       '30D'),
    ('C0085', 'Aurora Design Co',     '15 Bonifacio High St, Taguig',    'COD'),
    ('C0086', 'Pacific Rim Hardware', '902 Ortigas Center, Pasig City',  '45D'),
    ('C0087', 'Solstice Roasters',    '24 Maginhawa St, Quezon City',    'COD'),
    ('C0088', 'Vanguard Security',    '500 Ayala Ave, Makati City',      '45D'),
    ('C0089', 'Bluewave Marine',      '77 Pier South Rd, Davao City',    'COD'),
    ('C0090', 'Crestline Interiors',  '312 Shaw Blvd, Mandaluyong City', '30D'),
    ('C0091', 'Legacy Printworks',    '19 Escolta St, Manila',           '30D'),
    ('C0092', 'Horizon Cloud',        '1400 IT Park, Cebu City',         '45D')
on conflict (custno) do nothing;

-- One soft-deleted customer for the restore flow (it has no sales, so the
-- child-record check allows it).
update public.customer
   set is_deleted = true
 where custno = 'C0091'
   and not is_deleted;

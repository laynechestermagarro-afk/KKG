-- Demo data for customer, product, and price history. Mirrors the sample
-- data in the browser prototype (.vscode/app.js) so both show the same rows.
-- Re-running is safe: existing rows are left unchanged.

INSERT INTO public.customer (cust_no, cust_name, address, pay_terms, is_deleted, stamp)
VALUES
    ('C-001', 'Northstar Gaming Lounge', '123 Main St, Metro City',      'Net 30',  false, 'CREATED system 2026-10-01 9:00 AM'),
    ('C-002', 'PixelPoint Studio',       '456 Oak Ave, Harbor Town',     'Net 45',  false, 'CREATED system 2026-10-02 10:15 AM'),
    ('C-003', 'Jordan Lee',              '789 Pine Rd, Silicon Valley',  'COD',     false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('C-004', 'ByteWorks IT Supply',     '1 Raccoon City Blvd',          'Prepaid', true,  'DELETED user2 2026-10-13 1:01 PM'),
    ('C-005', 'Maya Patel',              '200 Park Avenue, New York',    'Net 15',  false, 'EDITED user1 2026-10-13 1:01 PM')
ON CONFLICT (cust_no) DO NOTHING;

INSERT INTO public.product (prod_code, description, unit, is_deleted, stamp)
VALUES
    ('P-001', 'Apex 16 Gaming Laptop',                'unit', false, 'CREATED system 2026-10-01 9:00 AM'),
    ('P-002', 'GeForce RTX 4070 Super Graphics Card', 'unit', false, 'CREATED system 2026-10-02 10:00 AM'),
    ('P-003', '1TB NVMe SSD',                         'unit', false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('P-004', 'Mechanical RGB Keyboard',              'unit', true,  'DELETED user2 2026-10-13 1:01 PM'),
    ('P-005', 'Wireless Gaming Mouse',                'unit', false, 'CREATED system 2026-10-05 3:00 PM')
ON CONFLICT (prod_code) DO NOTHING;

INSERT INTO public.price_hist (prod_code, eff_date, unit_price, is_deleted, stamp)
VALUES
    ('P-001', DATE '2026-01-01', 1249.99, false, 'CREATED system 2026-01-01 8:00 AM'),
    ('P-001', DATE '2026-06-01', 1199.99, false, 'CREATED system 2026-06-01 8:00 AM'),
    ('P-002', DATE '2026-01-15',  629.99, false, 'CREATED system 2026-01-15 9:00 AM'),
    ('P-002', DATE '2026-03-01',  599.99, false, 'EDITED user1 2026-10-13 1:01 PM'),
    ('P-003', DATE '2026-02-01',   99.99, false, 'CREATED system 2026-02-01 10:00 AM'),
    ('P-004', DATE '2026-04-01',   89.99, true,  'DELETED user2 2026-10-13 1:01 PM'),
    ('P-005', DATE '2026-05-01',   39.99, false, 'CREATED system 2026-05-01 11:00 AM'),
    ('P-005', DATE '2026-09-01',   34.99, false, 'CREATED system 2026-09-01 11:00 AM')
ON CONFLICT (prod_code, eff_date) DO NOTHING;

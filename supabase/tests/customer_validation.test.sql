-- [S2-DBA-03] pgTAP tests for Customer field, pay_terms, and Product unit constraints.
BEGIN;

SELECT plan(10);

-- Customer pay_terms validation -------------------------------------------

SELECT lives_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-1', 'Valid Terms Corp', '100 Market St', 'Net 60')$$,
    'accepts valid pay_terms and trimmed fields'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-2', 'Bad Terms Corp', '100 Market St', 'Net 120')$$,
    '23514', NULL,
    'rejects unsupported pay_terms'
);

-- Customer length & trim validation ---------------------------------------

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-3', ' Leading Space', '100 Market St', 'COD')$$,
    '23514', NULL,
    'rejects untrimmed cust_name'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-4', 'Valid Name', 'Trailing Space ', 'COD')$$,
    '23514', NULL,
    'rejects untrimmed address'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-5', 'Spoofed' || E'\x1f' || 'Name', '100 Market St', 'COD')$$,
    '23514', NULL,
    'rejects control characters (including search separator) in cust_name'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-6', 'Valid Name', 'Bad' || E'\x1f' || 'Addr', 'COD')$$,
    '23514', NULL,
    'rejects control characters in address'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES (repeat('C', 21), 'Valid Name', '100 Market St', 'COD')$$,
    '23514', NULL,
    'rejects cust_no exceeding 20 characters'
);

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-VAL-7', repeat('A', 101), '100 Market St', 'COD')$$,
    '23514', NULL,
    'rejects cust_name exceeding 100 characters'
);

-- Product unit & description validation -----------------------------------

SELECT throws_ok(
    $$INSERT INTO public.product (prod_code, description, unit)
      VALUES ('P-VAL-1', 'Valid Product', 'crate')$$,
    '23514', NULL,
    'rejects unsupported product unit'
);

SELECT throws_ok(
    $$INSERT INTO public.product (prod_code, description, unit)
      VALUES ('P-VAL-2', 'Bad' || E'\x1f' || 'Product', 'unit')$$,
    '23514', NULL,
    'rejects control characters in product description'
);

SELECT * FROM finish();

ROLLBACK;

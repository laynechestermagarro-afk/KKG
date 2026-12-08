BEGIN;

SELECT plan(12);

SELECT is((SELECT count(*)::integer FROM public."role"), 3, 'three default roles are seeded');
SELECT is((SELECT count(*)::integer FROM public."module"), 5, 'five guide modules are seeded');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue), 36, 'the guide catalogue has exactly 36 rights');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue r JOIN public."module" m ON m.id=r.module_id WHERE m.code='customer'), 3, 'Customer has 3 rights');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue r JOIN public."module" m ON m.id=r.module_id WHERE m.code='product'), 6, 'Product has 6 rights');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue r JOIN public."module" m ON m.id=r.module_id WHERE m.code='human_resources'), 13, 'Human Resources has 13 rights');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue r JOIN public."module" m ON m.id=r.module_id WHERE m.code='sales'), 7, 'Sales has 7 rights');
SELECT is((SELECT count(*)::integer FROM public.rights_catalogue r JOIN public."module" m ON m.id=r.module_id WHERE m.code='reports'), 7, 'Reports has 7 rights');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.app_user'::regclass), 'app_user has row-level security enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.user_permission'::regclass), 'user_permission has row-level security enabled');
SELECT ok(NOT has_table_privilege('authenticated','public.password_reset_token','SELECT'), 'authenticated users cannot read reset-token hashes');
SELECT ok(has_table_privilege('service_role','public.password_reset_token','SELECT'), 'server service role can read reset tokens');

SELECT * FROM finish();
ROLLBACK;

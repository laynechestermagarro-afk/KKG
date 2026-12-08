-- Server-side catalog APIs use the service-role client only after checking the
-- caller's active account and per-action rights. Browser clients retain no
-- direct privileges on customer, product, or price records.
grant all on public.customer, public.product, public.price_hist to service_role;

grant execute on function public.search_customers(text, boolean) to service_role;
grant execute on function public.search_products(text, boolean) to service_role;
grant execute on function public.product_price_as_of(text, date) to service_role;
grant execute on function public.product_prices_as_of(date) to service_role;

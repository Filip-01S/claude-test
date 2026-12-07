do $$
declare
  t text;
begin
  foreach t in array array['income', 'expenses', 'bills', 'savings_goals', 'invoices']
  loop
    execute format('alter table public.%I add column if not exists enc text', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_enc_size');
    execute format($c$alter table public.%I add constraint %I check (enc is null or (char_length(enc) <= 20000 and enc ~ '^v1\.'))$c$, t, t || '_enc_size');
  end loop;
end
$$;

notify pgrst, 'reload schema';

-- Plano único: só "pro" é aceito em subscriptions.plano
alter table public.subscriptions drop constraint if exists subscriptions_plano_check;
alter table public.subscriptions add constraint subscriptions_plano_check check (plano is null or plano = 'pro');

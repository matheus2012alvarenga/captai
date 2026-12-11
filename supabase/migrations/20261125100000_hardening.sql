-- Reforço de segurança (defesa em profundidade, além do RLS que já protege tudo)
--
-- 1. Visitante sem login (anon) não precisa de NENHUMA tabela: tira todos os privilégios.
--    (A landing é estática; login e cadastro passam pelo Supabase Auth, não por tabelas.)
-- 2. TRUNCATE ignora o RLS: ninguém além do service_role pode usar.
-- 3. Colunas: o usuário só altera os campos que o app realmente edita.
-- 4. Tabelas e funções criadas no futuro já nascem fechadas para anon.

-- 1 e 2
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- 3. profiles: a linha é criada pelo gatilho handle_new_user; o app só atualiza estes campos
revoke insert, update, delete on public.profiles from authenticated;
grant update (nome, empresa, o_que_vende, ticket_medio, diferencial, oferta, onboarding_passo, onboarding_completo)
  on public.profiles to authenticated;

-- quick_replies: cria (com o próprio user_id, checado pelo RLS), apaga e edita só título/texto
revoke update on public.quick_replies from authenticated;
grant update (titulo, texto) on public.quick_replies to authenticated;

-- 4. Padrões para objetos futuros
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

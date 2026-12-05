-- ============================================================================
-- Arquivo: supabase/schema.sql
-- Papel na arquitetura: Schema PostgreSQL do Compras Fácil com autenticação
-- Supabase Auth e Row Level Security (RLS) isolando os dados de cada usuário
-- via (select auth.uid()) = user_id.
--
-- Boas práticas de segurança e performance aplicadas:
-- - RLS habilitado em todas as tabelas do schema public;
-- - Cláusula explícita TO authenticated (nunca auth.role());
-- - (select auth.uid()) em subconsulta para evitar reavaliação por linha;
-- - Índices em user_id em todas as tabelas com RLS por usuário;
-- - Políticas de UPDATE com USING e WITH CHECK impedindo trocar o user_id;
-- - GRANT explícito para a role authenticated.
-- ============================================================================

-- 1) Tabela de compras por usuário autenticado
create table if not exists public.compras (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  marca text not null default '',
  mercado text not null,
  preco numeric(10, 2) not null check (preco > 0),
  conteudo numeric(10, 3) not null check (conteudo > 0),
  unidade text not null check (unidade in ('un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz')),
  codigo_barras text not null default '',
  data date not null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_compras_user_id on public.compras (user_id);
create index if not exists idx_compras_user_data on public.compras (user_id, data desc, criado_em desc);
create index if not exists idx_compras_codigo_barras on public.compras (codigo_barras);

-- 2) Tabela de orçamento mensal (1 registro por usuário autenticado)
create table if not exists public.orcamentos (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  valor numeric(10, 2) not null default 0 check (valor >= 0),
  atualizado_em timestamptz not null default now()
);

-- 3) Tabela de mercados (catálogo compartilhado somente leitura para usuários logados)
create table if not exists public.mercados (
  id text primary key,
  nome text not null,
  rede text not null default '',
  bairro text not null,
  endereco text not null,
  horario text not null default '',
  telefone text not null default '',
  ativo boolean not null default true,
  latitude double precision not null,
  longitude double precision not null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_mercados_bairro on public.mercados (bairro);

-- Carga inicial de supermercados da Zona Oeste de Natal/RN (idempotente)
insert into public.mercados (id, nome, rede, bairro, endereco, horario, telefone, latitude, longitude)
values
  ('zo1', 'RedeMais Felipe Camarão', 'RedeMais', 'Felipe Camarão', 'R. Joaquim de Castro, 249 - Felipe Camarão, Natal/RN', '07h às 20h (dom. até 18h)', '(84) 3205-8083', -5.8255088, -35.2560537),
  ('zo2', 'Super Show Gomes Felipe Camarão', 'Super Show', 'Felipe Camarão', 'R. Santa Cristina, 239 - Felipe Camarão, Natal/RN', '07h às 20h (dom. até 18h)', '(84) 3204-2417', -5.8251107, -35.2521029),
  ('zo3', 'Superbox Felipe Camarão', 'Superbox', 'Felipe Camarão', 'R. Prof. Antônio Trigueiro, 766 - Felipe Camarão, Natal/RN', 'Horário não informado', '(84) 3205-0130', -5.8285924, -35.2548319),
  ('zo4', 'RedeMais Cidade da Esperança (R. Conceição)', 'RedeMais', 'Cidade da Esperança', 'R. Conceição, 01/03 - Cidade da Esperança, Natal/RN', '07h às 20h (dom. até 19h)', '(84) 3205-1098', -5.821875, -35.236192),
  ('zo5', 'RedeMais Cidade da Esperança (R. Recife)', 'RedeMais', 'Cidade da Esperança', 'R. Recife, 50 - Cidade da Esperança, Natal/RN', '07h às 20h (dom. até 18h)', '(84) 3205-7881', -5.8267552, -35.2378186),
  ('zo6', 'Supermercado São Francisco', 'Independente', 'Cidade Nova', 'R. Senador José Arimateia, 240 - Cidade Nova, Natal/RN', '07h30 às 20h30 (dom. até 12h30)', '(84) 3205-4646', -5.8296601, -35.2438202),
  ('zo7', 'Superbox Cidade Nova', 'Superbox', 'Cidade Nova', 'R. Augusto Calheiros, 88 - Cidade Nova, Natal/RN', '07h às 20h', '(84) 3605-3494', -5.8321493, -35.2418312),
  ('zo8', 'Roberto''s Little Market', 'Little Market', 'Cidade Nova', 'R. Laranjal, 274 - Cidade Nova, Natal/RN', '07h às 20h (dom. até 12h30)', '(84) 3205-4475', -5.8326464, -35.2434185),
  ('zo9', 'Superbox Nazaré', 'Superbox', 'Nossa Sra. de Nazaré', 'R. Leopoldo Bretano, 156 - Nossa Sra. de Nazaré, Natal/RN', '07h às 19h40 (dom. até 12h10)', '(84) 2020-6457', -5.8212952, -35.2308895),
  ('zo10', 'Bis Supermarket - Super Show', 'Super Show', 'Nossa Sra. de Nazaré', 'Av. Interventor Mário Câmara, 2386 - Nossa Sra. de Nazaré, Natal/RN', '07h às 21h (dom. até 14h)', '(84) 3213-9085', -5.8141111, -35.2273878),
  ('zo11', 'RedeMais 9th Avenue', 'RedeMais', 'Dix-Sept Rosado', 'Av. Coronel Estevam, 2458 - Dix-Sept Rosado, Natal/RN', '07h às 20h (dom. até 13h)', '(84) 2020-1212', -5.8072675, -35.2288951),
  ('zo12', 'RedeMais Planalto', 'RedeMais', 'Planalto', 'R. Mira Mangue, 675 - Planalto, Natal/RN', '07h às 21h (dom. até 18h)', '(84) 2020-8000', -5.8535675, -35.2524281),
  ('zo13', 'Rede Potyguar - Supermercado Bom Jesus', 'Potyguar', 'Planalto', 'R. Mira Mangue, 960 - Planalto, Natal/RN', '07h às 21h (dom. até 13h30)', '(84) 99464-1031', -5.8502519, -35.2535391),
  ('zo14', 'Little Market São Paulo', 'Little Market', 'Planalto', 'R. Paracati, 96 - Planalto, Natal/RN', '07h às 20h (dom. até 12h)', '(84) 3218-9260', -5.8472678, -35.2486675),
  ('zo15', 'SuperFácil Rodoviária', 'SuperFácil', 'Cidade da Esperança', 'Av. Capitão-Mor Gouveia, 1361 - Cidade da Esperança, Natal/RN', '07h às 22h (dom. até 20h)', '(84) 3615-4832', -5.8192704, -35.2367415)
on conflict (id) do nothing;

-- ============================================================================
-- 4) Permissões de tabela (Data API) + Row Level Security (RLS)
-- ============================================================================

revoke all on public.compras from anon;
revoke all on public.orcamentos from anon;
revoke all on public.mercados from anon;

grant select, insert, update, delete on public.compras to authenticated;
grant select, insert, update, delete on public.orcamentos to authenticated;
grant select on public.mercados to authenticated;

alter table public.compras enable row level security;
alter table public.orcamentos enable row level security;
alter table public.mercados enable row level security;

-- Políticas de public.compras (usuário só lê, cria, altera e remove suas próprias compras)
drop policy if exists "compras_acesso_demo_anon" on public.compras;
drop policy if exists "compras_select_proprio" on public.compras;
drop policy if exists "compras_insert_proprio" on public.compras;
drop policy if exists "compras_update_proprio" on public.compras;
drop policy if exists "compras_delete_proprio" on public.compras;

create policy "compras_select_proprio"
  on public.compras
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "compras_insert_proprio"
  on public.compras
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "compras_update_proprio"
  on public.compras
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "compras_delete_proprio"
  on public.compras
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas de public.orcamentos (usuário só acessa seu próprio orçamento mensal)
drop policy if exists "orcamentos_acesso_demo_anon" on public.orcamentos;
drop policy if exists "orcamentos_select_proprio" on public.orcamentos;
drop policy if exists "orcamentos_insert_proprio" on public.orcamentos;
drop policy if exists "orcamentos_update_proprio" on public.orcamentos;
drop policy if exists "orcamentos_delete_proprio" on public.orcamentos;

create policy "orcamentos_select_proprio"
  on public.orcamentos
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "orcamentos_insert_proprio"
  on public.orcamentos
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "orcamentos_update_proprio"
  on public.orcamentos
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "orcamentos_delete_proprio"
  on public.orcamentos
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas de public.mercados (catálogo compartilhado somente leitura para usuários autenticados)
drop policy if exists "mercados_leitura_publica" on public.mercados;
drop policy if exists "mercados_select_autenticado" on public.mercados;

create policy "mercados_select_autenticado"
  on public.mercados
  for select
  to authenticated
  using (true);

-- ============================================================================
-- 5) Tabela de consulta de produtos cadastrados por código de barras + trigger
-- Mantida automaticamente atualizada sempre que public.compras sofrer INSERT,
-- UPDATE ou DELETE, permitindo consulta rápida, atualização de preço e análise
-- de variação de valores por código de barras.
-- ============================================================================

create table if not exists public.produtos_codigo_barras (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  codigo_barras text not null check (char_length(trim(codigo_barras)) >= 8),
  nome text not null,
  marca text not null default '',
  conteudo_padrao numeric(10, 3) not null check (conteudo_padrao > 0),
  unidade_padrao text not null check (unidade_padrao in ('un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz')),
  unidade_base text not null default 'un',
  ultimo_preco numeric(10, 2) not null check (ultimo_preco > 0),
  ultimo_preco_base numeric(12, 4) not null check (ultimo_preco_base > 0),
  preco_base_anterior numeric(12, 4),
  variacao_percentual numeric(8, 2),
  menor_preco_base numeric(12, 4) not null check (menor_preco_base > 0),
  maior_preco_base numeric(12, 4) not null check (maior_preco_base > 0),
  ultimo_mercado text not null,
  melhor_mercado text not null,
  total_registros integer not null default 1 check (total_registros >= 0),
  ultima_data date not null,
  ativo boolean not null default true,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, codigo_barras)
);

create index if not exists idx_produtos_cb_user_atualizado
  on public.produtos_codigo_barras (user_id, atualizado_em desc);

revoke all on public.produtos_codigo_barras from anon;
grant select, insert, update, delete on public.produtos_codigo_barras to authenticated;

alter table public.produtos_codigo_barras enable row level security;

drop policy if exists "produtos_cb_select_proprio" on public.produtos_codigo_barras;
drop policy if exists "produtos_cb_insert_proprio" on public.produtos_codigo_barras;
drop policy if exists "produtos_cb_update_proprio" on public.produtos_codigo_barras;
drop policy if exists "produtos_cb_delete_proprio" on public.produtos_codigo_barras;

create policy "produtos_cb_select_proprio"
  on public.produtos_codigo_barras
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "produtos_cb_insert_proprio"
  on public.produtos_codigo_barras
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "produtos_cb_update_proprio"
  on public.produtos_codigo_barras
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "produtos_cb_delete_proprio"
  on public.produtos_codigo_barras
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.fator_unidade_base(p_unidade text)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case p_unidade
    when 'g' then 0.001::numeric
    when 'ml' then 0.001::numeric
    when 'dz' then 12::numeric
    else 1::numeric
  end;
$$;

create or replace function public.nome_unidade_base(p_unidade text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_unidade
    when 'g' then 'kg'
    when 'kg' then 'kg'
    when 'ml' then 'L'
    when 'L' then 'L'
    when 'dz' then 'un'
    when 'pct' then 'pct'
    when 'cx' then 'cx'
    else 'un'
  end;
$$;

create or replace function public.recalcular_produto_codigo_barras(
  p_user_id uuid,
  p_codigo_barras text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_codigo text := trim(coalesce(p_codigo_barras, ''));
  v_ultima record;
  v_anterior record;
  v_melhor record;
  v_maior_base numeric(12, 4);
  v_total integer;
  v_variacao numeric(8, 2);
begin
  if p_user_id is null or char_length(v_codigo) < 8 then
    return;
  end if;

  select count(*)::integer
    into v_total
  from public.compras
  where user_id = p_user_id
    and trim(codigo_barras) = v_codigo;

  if coalesce(v_total, 0) = 0 then
    update public.produtos_codigo_barras
    set
      total_registros = 0,
      ativo = false,
      atualizado_em = now()
    where user_id = p_user_id
      and codigo_barras = v_codigo;
    return;
  end if;

  select
    nome,
    marca,
    mercado,
    preco,
    conteudo,
    unidade,
    data,
    public.nome_unidade_base(unidade) as unidade_base,
    (preco / (conteudo * public.fator_unidade_base(unidade)))::numeric(12, 4) as preco_base
  into v_ultima
  from public.compras
  where user_id = p_user_id
    and trim(codigo_barras) = v_codigo
  order by data desc, criado_em desc, id desc
  limit 1;

  select
    (preco / (conteudo * public.fator_unidade_base(unidade)))::numeric(12, 4) as preco_base
  into v_anterior
  from public.compras
  where user_id = p_user_id
    and trim(codigo_barras) = v_codigo
  order by data desc, criado_em desc, id desc
  offset 1
  limit 1;

  select
    mercado,
    (preco / (conteudo * public.fator_unidade_base(unidade)))::numeric(12, 4) as preco_base
  into v_melhor
  from public.compras
  where user_id = p_user_id
    and trim(codigo_barras) = v_codigo
  order by (preco / (conteudo * public.fator_unidade_base(unidade))) asc, data desc, criado_em desc
  limit 1;

  select
    max((preco / (conteudo * public.fator_unidade_base(unidade)))::numeric(12, 4))
  into v_maior_base
  from public.compras
  where user_id = p_user_id
    and trim(codigo_barras) = v_codigo;

  if v_anterior.preco_base is not null and v_anterior.preco_base > 0 then
    v_variacao := round(((v_ultima.preco_base - v_anterior.preco_base) / v_anterior.preco_base) * 100, 2);
  else
    v_variacao := null;
  end if;

  insert into public.produtos_codigo_barras (
    user_id, codigo_barras, nome, marca, conteudo_padrao, unidade_padrao,
    unidade_base, ultimo_preco, ultimo_preco_base, preco_base_anterior,
    variacao_percentual, menor_preco_base, maior_preco_base, ultimo_mercado,
    melhor_mercado, total_registros, ultima_data, ativo, atualizado_em
  )
  values (
    p_user_id, v_codigo, v_ultima.nome, coalesce(v_ultima.marca, ''),
    v_ultima.conteudo, v_ultima.unidade, v_ultima.unidade_base,
    v_ultima.preco, v_ultima.preco_base, v_anterior.preco_base, v_variacao,
    v_melhor.preco_base, v_maior_base, v_ultima.mercado, v_melhor.mercado,
    v_total, v_ultima.data, true, now()
  )
  on conflict (user_id, codigo_barras) do update set
    nome = excluded.nome,
    marca = excluded.marca,
    conteudo_padrao = excluded.conteudo_padrao,
    unidade_padrao = excluded.unidade_padrao,
    unidade_base = excluded.unidade_base,
    ultimo_preco = excluded.ultimo_preco,
    ultimo_preco_base = excluded.ultimo_preco_base,
    preco_base_anterior = excluded.preco_base_anterior,
    variacao_percentual = excluded.variacao_percentual,
    menor_preco_base = excluded.menor_preco_base,
    maior_preco_base = excluded.maior_preco_base,
    ultimo_mercado = excluded.ultimo_mercado,
    melhor_mercado = excluded.melhor_mercado,
    total_registros = excluded.total_registros,
    ultima_data = excluded.ultima_data,
    ativo = true,
    atualizado_em = now();
end;
$$;

create or replace function public.trg_compras_sync_codigo_barras()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalcular_produto_codigo_barras(old.user_id, old.codigo_barras);
    return old;
  end if;

  if tg_op = 'UPDATE' and (
    old.codigo_barras is distinct from new.codigo_barras
    or old.user_id is distinct from new.user_id
  ) then
    perform public.recalcular_produto_codigo_barras(old.user_id, old.codigo_barras);
  end if;

  perform public.recalcular_produto_codigo_barras(new.user_id, new.codigo_barras);
  return new;
end;
$$;

create or replace trigger compras_sync_codigo_barras
  after insert or update or delete on public.compras
  for each row
  execute function public.trg_compras_sync_codigo_barras();

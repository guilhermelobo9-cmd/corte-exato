-- Corte Exato: Schema Supabase para Ranking Global do Desafio Diário
-- Cole e execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.daily_scores (
  id uuid default gen_random_uuid() primary key,
  date_key text not null check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  daily_number integer not null check (daily_number >= 1),
  player_id text not null check (char_length(player_id) between 6 and 64),
  player_name text not null check (char_length(player_name) between 2 and 18),
  score integer not null check (score >= 0 and score <= 1050),
  avg_err numeric(5,1) check (avg_err >= 0 and avg_err <= 100),
  best_err numeric(5,1) check (best_err >= 0 and best_err <= 100),
  perfects integer not null default 0 check (perfects >= 0 and perfects <= 7),
  emojis text not null default '' check (char_length(emojis) <= 32),
  rank_letter text not null default 'C' check (rank_letter in ('S+', 'S', 'A', 'B', 'C')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (date_key, player_id)
);

create index if not exists idx_daily_scores_board
  on public.daily_scores (date_key, score desc, avg_err asc);

alter table public.daily_scores enable row level security;

-- Qualquer jogador pode ver o ranking do dia
drop policy if exists "Leitura publica do ranking diario" on public.daily_scores;
create policy "Leitura publica do ranking diario"
  on public.daily_scores for select
  using (true);

-- Qualquer jogador pode enviar seu proprio placar diario
drop policy if exists "Insercao de placar diario" on public.daily_scores;
create policy "Insercao de placar diario"
  on public.daily_scores for insert
  with check (true);

-- Atualiza caso reenvie com mesmo player_id na mesma data (ex.: mudou o apelido)
drop policy if exists "Atualizacao de placar diario" on public.daily_scores;
create policy "Atualizacao de placar diario"
  on public.daily_scores for update
  using (true)
  with check (true);

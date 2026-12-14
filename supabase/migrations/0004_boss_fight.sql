-- Boss Fight: the host sets a 30-second click score, the team tries to beat it on average.
-- Safe to run again.
create table if not exists boss_fights (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons(id) on delete cascade,
  game_date date not null,
  boss_clicks int,
  boss_started_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'resolved', 'cancelled')),
  result jsonb,
  created_at timestamptz not null default now(),
  unique (season_id, game_date)
);

create table if not exists boss_attempts (
  fight_id uuid not null references boss_fights(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  started_at timestamptz not null,
  clicks int,
  submitted_at timestamptz,
  primary key (fight_id, player_id)
);

alter table boss_fights enable row level security;
alter table boss_attempts enable row level security;
revoke all on boss_fights, boss_attempts from anon, authenticated;

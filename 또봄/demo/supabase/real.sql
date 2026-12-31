-- 실제 사용자의 자료를 두는 표. Supabase의 SQL Editor에 그대로 붙여 넣고 한 번 실행한다. 다시 실행해도 자료는 지워지지 않는다.
-- state: 회원, 초대, 글, 편지, 친구를 담은 자료 한 줄. files: 올린 사진과 목소리. 쓰는 방법은 lib/state.ts에 있다.
create table if not exists public.state (
  id int primary key check (id = 1),
  version bigint not null default 0,
  data text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.state (id) values (1) on conflict (id) do nothing;
create table if not exists public.files (
  name uuid primary key,
  data text not null,
  created_at timestamptz not null default now()
);

-- 서버의 비밀 키로만 읽고 쓴다. 브라우저에서 쓰는 공개 키로는 아무것도 볼 수 없다.
alter table public.state enable row level security;
alter table public.files enable row level security;
revoke all on public.state, public.files from anon, authenticated;
grant select, insert, update, delete on public.state, public.files to service_role;

-- 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';

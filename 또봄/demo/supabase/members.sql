-- 가입 정보 표. Supabase의 SQL Editor에 그대로 붙여 넣고 한 번 실행한다. 다시 실행해도 자료는 지워지지 않는다.
-- 별명, 좋아하는 것, 만나고 싶은 친구, 시·군·구, 가입 시각만 담는다. 실명, 전화번호, 상세 주소, 하신 말씀, 신분증, 녹음은 넣지 않는다.
create table if not exists public.members (
  id bigint primary key,
  nick text not null unique check (char_length(nick) between 1 and 10),
  interests text[] not null,
  relation text[] not null default '{}',
  gu text,
  joined_at timestamptz not null,
  updated_at timestamptz not null default now()
);

-- 서버의 비밀 키로만 읽고 쓴다. 브라우저에서 쓰는 공개 키로는 아무것도 볼 수 없다.
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select, insert, update, delete on public.members to service_role;

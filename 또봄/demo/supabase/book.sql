-- 나의 인생 이야기 표. members.sql을 먼저 실행한 뒤 SQL Editor에 그대로 붙여 넣고 한 번 실행한다. 다시 실행해도 자료는 지워지지 않는다.
-- 회원마다 정리한 글 한 편만 담는다. 봄이와 나눈 대화와 목소리는 넣지 않는다. 회원이 떠나 members에서 지워지면 글도 함께 지워진다.
create table if not exists public.book (
  user_id bigint primary key references public.members (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 3000),
  covered text[] not null default '{}',
  shared boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 서버의 비밀 키로만 읽고 쓴다. 브라우저에서 쓰는 공개 키로는 아무것도 볼 수 없다.
alter table public.book enable row level security;
revoke all on public.book from anon, authenticated;
grant select, insert, update, delete on public.book to service_role;

-- 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';

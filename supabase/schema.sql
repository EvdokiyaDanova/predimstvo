-- Тренажор „Предимство“ – база данни в Supabase.
-- Пуска се веднъж: Supabase → SQL Editor → New query → постави целия файл → Run.
-- Безопасно е да се пусне повторно (create ... if not exists / or replace).
--
-- Роли: student (по подразбиране), teacher (учител), admin (администратор).
-- Учител и администратор могат да коригират отговори; само администраторът сменя роли.

-- 1. Профили -------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'student' check (role in ('student','teacher','admin')),
  created_at timestamptz not null default now()
);

-- Нов акаунт → профил с името от регистрацията и роля „курсист“.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Помощни проверки (security definer, за да не се зацикли RLS).
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('teacher','admin'), false)
$$;

alter table public.profiles enable row level security;
drop policy if exists "profiles: read own or staff" on public.profiles;
create policy "profiles: read own or staff" on public.profiles for select
  using (id = auth.uid() or public.is_staff());
-- Всеки сменя само името си; ролята не може да се пипа директно.
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;
drop policy if exists "profiles: update own name" on public.profiles;
create policy "profiles: update own name" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- Смяна на роля – само от администратор.
create or replace function public.set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then
    raise exception 'Само администраторът сменя роли';
  end if;
  if new_role not in ('student','teacher','admin') then
    raise exception 'Непозната роля %', new_role;
  end if;
  update public.profiles set role = new_role where id = target;
end $$;
revoke execute on function public.set_role(uuid, text) from anon;

-- 2. Прогрес (резултати на всеки курсист) --------------------------------
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
drop policy if exists "progress: own read" on public.progress;
create policy "progress: own read" on public.progress for select
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists "progress: own insert" on public.progress;
create policy "progress: own insert" on public.progress for insert
  with check (user_id = auth.uid());
drop policy if exists "progress: own update" on public.progress;
create policy "progress: own update" on public.progress for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3. Корекции на отговори (само добавяне – историята не се губи) -----------
-- kind: 'worksheet' (ключ на схема от курса) или 'question' (изпитен въпрос).
-- value: {"key":"4,10,9 … 5,11"} или {"correct":[0,2]}; null = върни оригинала.
create table if not exists public.corrections (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('worksheet','question')),
  item_id text not null,
  value jsonb,
  note text not null default '',
  author uuid not null default auth.uid() references auth.users(id),
  author_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists corrections_item on public.corrections (kind, item_id, created_at desc);
alter table public.corrections enable row level security;
-- Всички (и гостите) четат – така корекцията важи за всеки курсист.
drop policy if exists "corrections: read all" on public.corrections;
create policy "corrections: read all" on public.corrections for select using (true);
drop policy if exists "corrections: staff insert" on public.corrections;
create policy "corrections: staff insert" on public.corrections for insert
  with check (public.is_staff() and author = auth.uid());
-- Няма update/delete: грешна корекция се поправя с нова.

grant select on public.corrections to anon, authenticated;
grant insert on public.corrections to authenticated;
grant select, insert, update on public.progress to authenticated;
grant select on public.profiles to authenticated;

-- 4. Сигнали за грешка (учител/администратор → известия) -------------------
-- Учителят маркира схема или въпрос като грешен и пише обяснение.
-- Администраторът (и учителите) ги виждат като известия и ги затварят.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('worksheet','question')),
  item_id text not null,
  note text not null check (length(trim(note)) > 0),
  author uuid not null default auth.uid() references auth.users(id),
  author_name text not null default '',
  status text not null default 'open' check (status in ('open','fixed','rejected')),
  answer text not null default '',
  resolved_by text not null default '',
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reports_status on public.reports (status, created_at desc);
alter table public.reports enable row level security;
drop policy if exists "reports: staff read" on public.reports;
create policy "reports: staff read" on public.reports for select using (public.is_staff());
drop policy if exists "reports: staff insert" on public.reports;
create policy "reports: staff insert" on public.reports for insert
  with check (public.is_staff() and author = auth.uid() and status = 'open');
drop policy if exists "reports: staff resolve" on public.reports;
create policy "reports: staff resolve" on public.reports for update
  using (public.is_staff()) with check (public.is_staff());
revoke update on public.reports from authenticated, anon;
grant select, insert on public.reports to authenticated;
grant update (status, answer, resolved_by, resolved_at) on public.reports to authenticated;

-- 5. Имейл за известия (по желание, отделно от входа) ----------------------
-- Служебните профили влизат с потребителско име (вътрешно <име>@staff.predimstvo.app),
-- а тук всеки може да остави истински имейл за статистики и новини.
alter table public.profiles add column if not exists contact_email text not null default '';
alter table public.profiles add column if not exists notify_stats boolean not null default false;
alter table public.profiles add column if not exists notify_news boolean not null default false;
grant update (display_name, contact_email, notify_stats, notify_news) on public.profiles to authenticated;

-- 6. Кога администраторът последно е видял корекциите на учителите ---------
alter table public.profiles add column if not exists seen_at timestamptz not null default now();
grant update (display_name, contact_email, notify_stats, notify_news, seen_at) on public.profiles to authenticated;

-- 7. Въпроси на курсистите към учителя (с отговорите) ----------------------
create table if not exists public.asks (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_name text not null default '',
  kind text not null check (kind in ('worksheet','question')),
  item_id text not null,
  item_title text not null default '',
  image text not null default '',
  snapshot text not null default '' check (length(snapshot) < 300000),
  body text not null check (length(trim(body)) > 0 and length(body) <= 2000),
  answer text not null default '',
  answered_by text not null default '',
  answered_at timestamptz,
  student_seen boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists asks_user on public.asks (user_id, created_at desc);
create index if not exists asks_open on public.asks (answered_at, created_at desc);
alter table public.asks enable row level security;
drop policy if exists "asks: own or staff read" on public.asks;
create policy "asks: own or staff read" on public.asks for select
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists "asks: own insert" on public.asks;
create policy "asks: own insert" on public.asks for insert
  with check (user_id = auth.uid() and answer = '' and answered_at is null);
-- Няма директни промени: отговор и „видяно“ минават през функциите по-долу.
revoke update, delete on public.asks from authenticated, anon;
grant select, insert on public.asks to authenticated;

create or replace function public.answer_ask(ask_id bigint, txt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Само учител или администратор отговаря'; end if;
  if length(trim(coalesce(txt, ''))) = 0 then raise exception 'Празен отговор'; end if;
  update public.asks set answer = trim(txt),
    answered_by = coalesce((select display_name from public.profiles where id = auth.uid()), ''),
    answered_at = now(), student_seen = false
  where id = ask_id;
end $$;
revoke execute on function public.answer_ask(bigint, text) from anon;

create or replace function public.asks_seen() returns void
language sql security definer set search_path = public as $$
  update public.asks set student_seen = true where user_id = auth.uid() and not student_seen
$$;
revoke execute on function public.asks_seen() from anon;

-- 8. Забележки от учителя към администратора (функционалност, изглед) -------
-- Учителят (или администраторът) пише какво да се промени в приложението.
-- Администраторът отговаря и отбелязва „направено“ / „няма да се прави“;
-- авторът вижда отговора като известие.
create table if not exists public.notes (
  id bigint generated always as identity primary key,
  topic text not null default 'feature' check (topic in ('feature','design','other')),
  body text not null check (length(trim(body)) > 0 and length(body) <= 3000),
  author uuid not null default auth.uid() references auth.users(id),
  author_name text not null default '',
  status text not null default 'open' check (status in ('open','done','declined')),
  answer text not null default '',
  answered_by text not null default '',
  answered_at timestamptz,
  author_seen boolean not null default true,
  created_at timestamptz not null default now()
);
-- Задача и снимка към записа (по желание).
alter table public.notes add column if not exists kind text not null default '' check (kind in ('','worksheet','question'));
alter table public.notes add column if not exists item_id text not null default '' check (length(item_id) <= 40);
alter table public.notes add column if not exists item_title text not null default '' check (length(item_title) <= 300);
alter table public.notes add column if not exists snapshot text not null default '' check (length(snapshot) < 300000);
alter table public.notes add column if not exists photo text not null default '' check (photo = '' or (photo like 'data:image/%' and length(photo) < 1200000));
create index if not exists notes_status on public.notes (status, created_at desc);
alter table public.notes enable row level security;
drop policy if exists "notes: staff read" on public.notes;
create policy "notes: staff read" on public.notes for select using (public.is_staff());
drop policy if exists "notes: staff insert" on public.notes;
create policy "notes: staff insert" on public.notes for insert
  with check (public.is_staff() and author = auth.uid() and status = 'open' and answer = '');
-- Няма директни промени: отговор и „видяно“ минават през функциите по-долу.
revoke update, delete on public.notes from authenticated, anon;
grant select, insert on public.notes to authenticated;

create or replace function public.answer_note(note_id bigint, new_status text, txt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Само администраторът отговаря на забележките'; end if;
  if new_status not in ('open','done','declined') then raise exception 'Непознат статус %', new_status; end if;
  update public.notes set status = new_status, answer = trim(coalesce(txt, '')),
    answered_by = coalesce((select display_name from public.profiles where id = auth.uid()), ''),
    answered_at = now(), author_seen = (author = auth.uid())
  where id = note_id;
end $$;
revoke execute on function public.answer_note(bigint, text, text) from anon;

create or replace function public.notes_seen() returns void
language sql security definer set search_path = public as $$
  update public.notes set author_seen = true where author = auth.uid() and not author_seen
$$;
revoke execute on function public.notes_seen() from anon;

-- 9. Сигурност: имена от профила, лични данни, права ------------------------
-- Името на автора не се взима от браузъра, а от профила (не може да се подправи).
create or replace function public.fill_author_name() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text := coalesce((select nullif(display_name, '') from public.profiles where id = auth.uid()), '');
begin
  if auth.uid() is null then return new; end if;
  return jsonb_populate_record(new, jsonb_build_object(tg_argv[0], nm));
end $$;
drop trigger if exists corrections_author_name on public.corrections;
create trigger corrections_author_name before insert on public.corrections for each row execute function public.fill_author_name('author_name');
drop trigger if exists reports_author_name on public.reports;
create trigger reports_author_name before insert on public.reports for each row execute function public.fill_author_name('author_name');
drop trigger if exists reports_resolved_by on public.reports;
create trigger reports_resolved_by before update on public.reports for each row execute function public.fill_author_name('resolved_by');
drop trigger if exists notes_author_name on public.notes;
create trigger notes_author_name before insert on public.notes for each row execute function public.fill_author_name('author_name');
drop trigger if exists asks_user_name on public.asks;
create trigger asks_user_name before insert on public.asks for each row execute function public.fill_author_name('user_name');

-- Сигнал се затваря само от администратора (учителят само го изпраща).
drop policy if exists "reports: staff resolve" on public.reports;
drop policy if exists "reports: admin resolve" on public.reports;
create policy "reports: admin resolve" on public.reports for update
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- Имейлът за известия е личен: учителят вижда само имена и роли.
revoke select on public.profiles from authenticated, anon;
grant select (id, display_name, role, created_at, seen_at) on public.profiles to authenticated;
create or replace function public.my_contact() returns table (contact_email text, notify_stats boolean, notify_news boolean)
language sql stable security definer set search_path = public as $$
  select contact_email, notify_stats, notify_news from public.profiles where id = auth.uid()
$$;
create or replace function public.admin_profiles() returns table (id uuid, display_name text, role text, created_at timestamptz, contact_email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Само администраторът вижда имейлите'; end if;
  return query select p.id, p.display_name, p.role, p.created_at, p.contact_email from public.profiles p order by p.created_at;
end $$;

-- Функциите са само за влезли потребители (по подразбиране и PUBLIC може да ги вика).
revoke execute on function public.set_role(uuid, text) from public;
revoke execute on function public.answer_ask(bigint, text) from public;
revoke execute on function public.asks_seen() from public;
revoke execute on function public.answer_note(bigint, text, text) from public;
revoke execute on function public.notes_seen() from public;
revoke execute on function public.my_contact() from public;
revoke execute on function public.admin_profiles() from public;
grant execute on function public.set_role(uuid, text), public.answer_ask(bigint, text), public.asks_seen(),
  public.answer_note(bigint, text, text), public.notes_seen(), public.my_contact(), public.admin_profiles() to authenticated;

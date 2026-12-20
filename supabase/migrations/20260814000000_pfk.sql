-- No legacy data becomes a staging publication.
alter publication supabase_realtime drop table public.payout_cases, public.firms;
drop trigger payout_case_count_trigger on public.payout_cases;
drop trigger payout_cases_proof_defaults on public.payout_cases;
drop trigger case_votes_refresh_counts on public.case_votes;
drop policy "Anyone can view screenshots" on storage.objects;
drop policy "Anyone can upload screenshots" on storage.objects;
update storage.buckets set public=false where id='screenshots';
insert into storage.buckets(id,name,public) values ('pfk-original','pfk-original',false),('pfk-copy','pfk-copy',false);
-- Server only writes. Eliminate permissive OR policies, including profile email reads.
do $$ declare p record;
begin
 for p in select * from pg_policies where schemaname='public' and tablename in
 ('firms','payout_cases','profiles','user_roles','audit_logs','case_votes','firm_follows')
 loop execute format('drop policy %I on public.%I',p.policyname,p.tablename); end loop;
end $$;
revoke all on public.firms, public.payout_cases, public.profiles, public.user_roles, public.audit_logs, public.case_votes, public.firm_follows from public,anon,authenticated;
revoke execute on function public.log_audit(text,text,uuid,jsonb),public.has_role(uuid,public.app_role),public.is_admin(uuid) from public,anon,authenticated;

alter table public.firms add column demo boolean not null default false,
 add column source text, add column effective date;
alter table public.payout_cases
 add column stage text not null default 'legacy' check(stage in ('legacy','submitted','needs evidence','under review','published','merged','removed')),
 add column market text, add column plan text, add column currency text,
 add column alias text, add column purchase text, add column request text,
 add column posting boolean not null default false, add column social boolean not null default false,
 add column revision int not null default 0, add column merged_into uuid references public.payout_cases;
create index pfk_queue on public.payout_cases(stage,created_at desc);
create index pfk_owner on public.payout_cases(user_id);
create schema pfk;
revoke all on schema pfk from public,anon,authenticated;
create table pfk.evidence(id uuid primary key, case_id uuid not null references public.payout_cases, created timestamptz default now());
create index evidence_case on pfk.evidence(case_id);
create table pfk.consents(case_id uuid references public.payout_cases,actor uuid not null,posting boolean not null,social boolean not null,created timestamptz default now());
create table pfk.versions(case_id uuid references public.payout_cases, revision int, fields jsonb not null,
 copy_id uuid, correction text, created timestamptz default now(), primary key(case_id,revision));
create table pfk.reps(user_id uuid references auth.users on delete cascade,firm_id uuid references public.firms, primary key(user_id,firm_id));
create table pfk.messages(id uuid primary key default gen_random_uuid(),case_id uuid references public.payout_cases,author uuid not null,
 kind text check(kind in ('reply','firm','report','correction')), body text not null, approved_text text,
 state text default 'pending',created timestamptz default now());
create index message_case on pfk.messages(case_id,state);
create table pfk.drafts(case_id uuid,revision int,platform text default 'X',caption text not null,state text default 'pending',
 primary key(case_id,revision,platform),foreign key(case_id,revision) references pfk.versions);
create table pfk.limits(key text primary key, hits int, expires timestamptz);
create function public.pfk_reader(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.payout_cases c where c.id=cid and c.stage<>'legacy' and
 (c.user_id=auth.uid() or exists(select 1 from public.user_roles r where user_id=auth.uid() and role in ('admin','super_admin','moderator'))))
 and exists(select 1 from public.profiles where id=auth.uid() and banned is false)
$$;
revoke all on function public.pfk_reader(uuid) from public,anon;
grant execute on function public.pfk_reader(uuid) to authenticated;
grant select on public.payout_cases to authenticated;
create policy own_or_review on public.payout_cases for select to authenticated using (public.pfk_reader(id));
-- Storage downloads are proxied after a case check. No direct writes, listings or signed links.
alter table pfk.evidence enable row level security;
create policy evidence_reader on pfk.evidence for select to authenticated using(public.pfk_reader(case_id));

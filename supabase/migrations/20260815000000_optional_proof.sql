-- Keep referrals and pasted evidence out of the exposed API schema.
create table pfk.private_intake (
  case_id uuid primary key references public.payout_cases on delete cascade,
  influencer_name text check (length(influencer_name) <= 100),
  influencer_code text check (length(influencer_code) <= 80),
  proof_text text check (length(proof_text) <= 4000)
);
alter table pfk.private_intake enable row level security;
revoke all on pfk.private_intake from public, anon, authenticated;

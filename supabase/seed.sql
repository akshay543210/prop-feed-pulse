-- Isolated fictional staging only. Real legacy firms remain quarantined.
insert into public.firms(id,name,demo,description,source,effective) values
('a0000000-0000-4000-8000-000000000001','Aurex Peak',true,'A single day may contribute at most 40% of cycle profit. Traders can request a new review after their next eligible session.','https://aurex.example/rules/consistency','2026-01-12'),
('a0000000-0000-4000-8000-000000000002','Vertex Harbor',true,'New positions are restricted within two minutes of scheduled high-impact releases. Closing a position is allowed.','https://vertex.example/news','2026-02-03'),
('a0000000-0000-4000-8000-000000000003','Orbit Crest',true,'The daily loss limit includes unrealized losses. The limit resets each day at midnight UTC.','https://orbit.example/risk','2026-01-04'),
('a0000000-0000-4000-8000-000000000004','Kite Meridian',true,'Payouts require five distinct trading days and identity verification. A session is counted by its closing date.','https://kite.example/payouts','2025-10-18')
on conflict do nothing;
with samples(n,f,amount,market,plan,claim,status,finding,alias) as (values
(1,1,4250,'Forex/CFD','100K · Two-step','The firm cited its consistency rule. I calculated my best day at 37% of total profits and requested a breakdown.','Open','Disputed','DeltaTrades'),
(2,2,2800,'CME Futures','50K · Express','The news trading restriction was cited. I closed an existing position during the restricted window.','Firm replied','Disputed',null),
(3,3,6150,'Perps','150K · Pro','My request was declined for a daily loss breach. After reviewing the reset time, the firm released the payout.','Resolved','Reversed','NorthStar'),
(4,4,1250,'Forex/CFD','25K · Core','Not provided','Open','Insufficient evidence',null),
(5,1,3700,'Forex/CFD','100K · Two-step','My best day accounted for 48% of profits. The firm asked me to continue trading.','Resolved','Consistent with published rule','WavePilot'),
(6,2,940,'CME Futures','25K · Express','The firm cited trading during a news event. I requested the applicable event calendar.','Open','Insufficient evidence',null),
(7,4,2030,'Perps','50K · Core','Only four sessions were counted after my overnight trade. My revised request was approved.','Resolved','Reversed','Halcyon')
)
insert into public.payout_cases(id,firm_id,status,amount,payout_date,notes,market,plan,currency,alias,posting,stage,revision,created_at)
select ('b0000000-0000-4000-8000-00000000000'||n)::uuid,('a0000000-0000-4000-8000-00000000000'||f)::uuid,'denied',amount,current_date-n,claim,market,plan,'USD',alias,true,'published',1,now()-n*interval '1 day' from samples on conflict do nothing;
insert into pfk.versions(case_id,revision,fields,created)
select c.id,1,jsonb_build_object('amount',amount,'currency',currency,'date',payout_date,'market',market,'plan',plan,'claim',notes,'alias',alias,
'status',(array['Open','Firm replied','Resolved','Open','Resolved','Open','Resolved'])[right(c.id::text,1)::int],
'finding',(array['Disputed','Disputed','Reversed','Insufficient evidence','Consistent with published rule','Insufficient evidence','Reversed'])[right(c.id::text,1)::int],
'rule',source,'effective',effective),c.created_at from public.payout_cases c join public.firms f on f.id=c.firm_id where c.id::text like 'b0000000-0000-4000-8000-00000000000%' on conflict do nothing;
insert into pfk.messages(id,case_id,author,kind,body,approved_text,state) values
(gen_random_uuid(),'b0000000-0000-4000-8000-000000000002',gen_random_uuid(),'firm','Review','We are checking the execution timestamps to distinguish a close from a new order.','approved');

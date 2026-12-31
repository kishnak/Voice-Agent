-- Apply once after schema.sql, first on a staging copy. Existing appointments
-- are never silently removed or moved to make the constraints pass.
begin;
alter table users enable row level security;
alter table users add column terms_at timestamptz, add column terms_version text;
-- This API uses its own signed sessions. There are no direct browser writes.
revoke all on tenants,contacts,calls,knowledge_chunks,messages,usage_logs,invoices,events,deletion_requests,erasure_audit from public,anon,authenticated;
alter table tenants alter column call_recording set default 0;
alter table tenants add column booking_open time default '09:00' not null,
  add column booking_close time default '19:00' not null,
  add column booking_days smallint[] not null default '{1,2,3,4,5,6}',
  add column booking_enabled boolean not null default false,
  add column wa_enabled boolean not null default false,
  add column crm_enabled boolean not null default false,
  add column brand text,
  add column partner_id uuid references users(id) on delete set null,
  add constraint valid_schedule check(booking_close>booking_open);
alter table calls add column permission_ref text, add column review jsonb, add column notice_at timestamptz,
  add column transfer_state text, add column handover_context text,
  add column simulated boolean not null default false;
alter table appointments add column version integer not null default 1,
  add column paid_inr numeric(12,2) not null default 0 check(paid_inr>=0),
  add column origin text not null default 'staff',
  add column request_key text;
create unique index appointment_request on appointments(tenant_id,request_key) where request_key is not null;
create unique index appointment_slot on appointments(tenant_id,datetime) where status in ('confirmed','pending');
alter table knowledge_chunks add column public_faq boolean not null default false;
create table message_permissions (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants on delete cascade,
  phone text not null, allowed boolean not null, evidence text not null, changed_at timestamptz not null default now(),
  last_inbound timestamptz, unique(tenant_id,phone)
);
create table reception_jobs (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants on delete cascade,
  appointment_id uuid references appointments on delete cascade, version integer,
  call_id uuid references calls on delete cascade, phone text, kind text not null,
  job_key text not null, status text not null default 'queued', run_at timestamptz not null default now(),
  attempts int not null default 0, remote_id text, reason text, content text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(tenant_id,job_key)
);
create index due_jobs on reception_jobs (run_at) where status='queued';
create unique index provider_receipts on reception_jobs (tenant_id,remote_id);
alter table message_permissions enable row level security;
alter table reception_jobs enable row level security;

-- This application authenticates its own JWT, not a PostgREST client JWT.
revoke all on reception_jobs,message_permissions,appointments,users from public,anon,authenticated;
grant all on reception_jobs,message_permissions to service_role;

create function reception_slots(p_tenant uuid,p_date date)
returns table(slot timestamptz) language sql stable set search_path=public,pg_temp as $$
 select x at time zone 'Asia/Kolkata' from tenants t
 cross join lateral generate_series(p_date+t.booking_open,p_date+t.booking_close-interval '30 minutes',interval '30 minutes') x
 where t.id=p_tenant and t.booking_enabled and extract(isodow from p_date)=any(t.booking_days)
 and (x at time zone 'Asia/Kolkata') > now() and (x at time zone 'Asia/Kolkata') < now()+interval '180 days'
 and not exists(select 1 from appointments a where a.tenant_id=t.id and a.status in ('pending','confirmed')
   and a.datetime > (x at time zone 'Asia/Kolkata')-interval '30 minutes'
   and a.datetime < (x at time zone 'Asia/Kolkata')+interval '30 minutes')
 order by x
$$;

-- One source of truth. One transaction includes contact, slot, staff alert
-- and any permitted delivery intents. Never do HTTP in a database transaction.
create function reception_write(p_tenant uuid,p_input jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 t tenants%rowtype; a appointments%rowtype; c contacts%rowtype;
 aid uuid:=nullif(p_input->>'id','')::uuid;
 cid uuid:=nullif(p_input->>'contact_id','')::uuid;
 source_call uuid:=nullif(p_input->>'call_id','')::uuid;
 req text:=nullif(left(p_input->>'request_key',150),'');
 dt timestamptz:=nullif(p_input->>'datetime','')::timestamptz;
 ph text:=nullif(p_input->>'phone','');
 state text:=coalesce(p_input->>'status','confirmed');
 action text; k text; label text:=coalesce(nullif(trim(p_input->>'service'),''),'Appointment');
begin
 select * into strict t from tenants where id=p_tenant for update;
 if aid is null and req is not null then
   select * into a from appointments where tenant_id=p_tenant and request_key=req;
   if found then
     if a.datetime is distinct from dt or a.service is distinct from left(label,100) or a.status<>state or a.call_id is distinct from source_call or
        not exists(select 1 from contacts where tenant_id=p_tenant and id=a.contact_id and (phone=ph or id=cid))
     then raise exception 'request_changed'; end if;
     return to_jsonb(a);
   end if;
 end if;
 if source_call is not null and not exists(select 1 from calls where tenant_id=p_tenant and id=source_call and not simulated)
 then raise exception 'invalid_call'; end if;
 if aid is not null then
   select * into strict a from appointments where tenant_id=p_tenant and id=aid for update;
   if a.version is distinct from (p_input->>'version')::integer then raise exception 'stale_version'; end if;
   if a.status not in ('confirmed','pending') or state not in ('confirmed','cancelled','attended','no-show')
      or (state in ('attended','no-show') and (a.datetime>now() or a.status<>'confirmed'))
      or (state<>'confirmed' and dt is not null and dt<>a.datetime)
   then raise exception 'invalid_transition'; end if;
   if exists(select 1 from reception_jobs where appointment_id=aid and status='sending') then raise exception 'dispatch_in_progress'; end if;
   cid:=a.contact_id; dt:=coalesce(dt,a.datetime);
   action:=case when state<>'confirmed' then state when a.datetime<>dt then 'rescheduled' else 'confirmed' end;
   if state='confirmed' and a.status=state and dt=a.datetime then return to_jsonb(a); end if;
 else
   if state not in ('confirmed','pending') or req is null then raise exception 'invalid_request'; end if;
   action:=state;
 end if;
 if state in ('confirmed','pending') then
   if dt is null or not t.booking_enabled or dt<=now() or
      (dt is distinct from a.datetime and not exists(select 1 from reception_slots(p_tenant,(dt at time zone 'Asia/Kolkata')::date) where slot=dt))
   then raise exception 'slot_unavailable'; end if;
 end if;
 if cid is not null then
   select * into strict c from contacts where tenant_id=p_tenant and id=cid for update;
   ph:=regexp_replace(c.phone,'[^0-9]','','g');
   if length(ph)=10 then ph:='91'||ph; end if;
 elsif aid is null then
   if ph is null or ph !~ '^91[6-9][0-9]{9}$' or nullif(trim(p_input->>'name'),'') is null then raise exception 'invalid_contact'; end if;
   select * into c from contacts where tenant_id=p_tenant and phone=ph order by created_at limit 1;
   if not found then
     insert into contacts(tenant_id,name,phone) values(p_tenant,left(trim(p_input->>'name'),100),ph) returning * into c;
   end if;
 end if;
 if aid is null then
   if source_call is not null and exists (
     select 1 from calls where tenant_id=p_tenant and id=source_call and (
       scrubbed_at is not null or (state='confirmed' and (right(regexp_replace(coalesce(caller_number,''),'[^0-9]','','g'),10)<>right(ph,10)
       or ph !~ '^91[6-9][0-9]{9}$'))))
   then raise exception 'invalid_caller'; end if;
   insert into appointments(tenant_id,contact_id,datetime,call_id,service,status,origin,request_key)
   values(p_tenant,c.id,dt,source_call,left(label,100),state,case when source_call is null then 'staff' else 'call' end,req) returning * into a;
 else
   update reception_jobs set status='superseded',updated_at=now() where appointment_id=aid and status in ('queued','open');
   update appointments set status=state,datetime=dt,version=version+1,
     paid_inr=case when state='attended' then coalesce((p_input->>'paid_inr')::numeric,0) else 0 end
     where tenant_id=p_tenant and id=aid returning * into a;
 end if;
 if state='confirmed' and a.call_id is not null then
   update reception_jobs set status='reviewed',updated_at=now()
    where tenant_id=p_tenant and call_id=a.call_id and kind in ('missed','followup') and status='open';
 end if;
 k:=a.id::text||':'||a.version;
 insert into events(tenant_id,type,message,meta) values(p_tenant,'appointment','Appointment '||action,
   jsonb_build_object('id',a.id,'version',a.version,'datetime',dt));
 insert into reception_jobs(tenant_id,appointment_id,version,call_id,kind,job_key,status)
   values(p_tenant,a.id,a.version,a.call_id,'desk_'||action,k||':desk','open');
 if state in ('confirmed','cancelled') and t.wa_enabled and ph ~ '^91[6-9][0-9]{9}$' and
   exists(select 1 from message_permissions where tenant_id=p_tenant and phone=ph and allowed) then
   insert into reception_jobs(tenant_id,appointment_id,version,phone,kind,job_key)
     values(p_tenant,a.id,a.version,ph,action,k||':now');
   if state='confirmed' and dt>now()+interval '2 hours' then
     insert into reception_jobs(tenant_id,appointment_id,version,phone,kind,job_key,run_at)
       values(p_tenant,a.id,a.version,ph,'reminder',k||':reminder',dt-interval '2 hours');
   end if;
 end if;
 return to_jsonb(a);
end $$;

-- Avoid double sends after a lost provider response. Review abandoned leases manually.
create function claim_reception_job() returns setof reception_jobs language plpgsql set search_path=public,pg_temp as $$
begin
 update reception_jobs set status='uncertain',reason='lease expired',updated_at=now()
   where status='sending' and updated_at<now()-interval '3 minutes';
 return query
 with q as (select id from reception_jobs where status='queued' and run_at<=now()
    order by run_at for update skip locked limit 1)
 update reception_jobs j set status='sending',attempts=attempts+1,updated_at=now() from q where j.id=q.id returning j.*;
end $$;

-- Operator work queue. Do not place outbound calls or infer channel permissions.
create function queue_call_review() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare kind text;
begin
 if new.simulated then return new; end if;
 kind:=case when new.escalated then 'handover' when new.missed then 'missed'
    when new.status='completed' and not exists(select 1 from appointments where tenant_id=new.tenant_id and call_id=new.id and status='confirmed')
    then 'followup' end;
 if kind is not null then
   insert into reception_jobs(tenant_id,call_id,kind,job_key,status,phone,run_at)
   values(new.tenant_id,new.id,kind,'call:'||new.id,'open',new.caller_number,
          now()+case when kind='followup' then interval '1 hour' else interval '0' end)
   on conflict (tenant_id,job_key) do update set kind=excluded.kind,updated_at=now(),run_at=least(reception_jobs.run_at,excluded.run_at);
 end if;
 return new;
end $$;
create trigger review_call after insert or update of status,missed,escalated on calls
  for each row execute function queue_call_review();

revoke execute on function reception_slots(uuid,date),reception_write(uuid,jsonb),claim_reception_job(),queue_call_review() from public,anon,authenticated;
grant execute on function reception_slots(uuid,date),reception_write(uuid,jsonb),claim_reception_job(),queue_call_review() to service_role;
commit;

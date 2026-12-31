begin;
create unique index one_provider_call on calls(tenant_id,voicelink_call_id)
 where voicelink_call_id is not null and voicelink_call_id<>'';
alter table calls add column scrubbed_at timestamptz;
-- Both the carrier and the websocket can finish a call. Serialize by tenant.
create function reception_finish(p_tenant uuid,p_call text,p_duration integer,p_text text,p_summary text,p_sentiment text)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare c calls%rowtype; u usage_logs%rowtype; mins numeric; seconds integer;
begin
 perform 1 from tenants where id=p_tenant for update;
 select * into strict c from calls where tenant_id=p_tenant and (id::text=p_call or voicelink_call_id=p_call) for update;
 if c.scrubbed_at is not null or c.caller_number='SCRUBBED' then return false; end if;
 seconds:=greatest(p_duration,c.duration_sec,0);
 update calls set ended_at=coalesce(ended_at,now()),status='completed',duration_sec=seconds,
    resolved=not (escalated or missed),transcript=coalesce(nullif(p_text,''),transcript),
    summary=case when p_text<>'' or summary is null then p_summary else summary end,
    sentiment=case when p_text<>'' or sentiment is null then p_sentiment else sentiment end
    where id=c.id;
 if seconds>0 and not c.simulated then
    mins:=round(seconds/60.0,2);
    select * into u from usage_logs where call_id=c.id and tenant_id=p_tenant order by created_at limit 1;
    if not found then
       insert into usage_logs(tenant_id,call_id,minutes,cost_inr) values(p_tenant,c.id,mins,round(mins*2.35,2));
    else
       update usage_logs set minutes=mins,cost_inr=round(mins*2.35,2) where id=u.id;
    end if;
    update tenants set minutes_used=minutes_used+mins-coalesce(u.minutes,0) where id=p_tenant;
 end if;
 return true;
end $$;

-- Erase a call, including copies of turns and queued payloads. Keep separately
-- governed visit/ledger records and consent evidence for their own review.
create function reception_scrub(p_tenant uuid,p_call uuid,p_actor uuid default null,p_request uuid default null)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare c calls%rowtype;
begin
 select * into strict c from calls where tenant_id=p_tenant and id=p_call for update;
 if c.legal_hold or c.recording_key is not null or c.recording_url is not null or c.status<>'completed'
    or exists(select 1 from reception_jobs where status='sending' and (call_id=p_call or appointment_id in(select id from appointments where call_id=p_call)))
 then raise exception 'hold_or_unverified_media'; end if;
 if p_request is not null then
   update deletion_requests set status='approved',reviewed_at=now(),reviewed_by=p_actor
     where id=p_request and tenant_id=p_tenant and call_id=p_call and status='pending';
   if not found then raise exception 'invalid_request'; end if;
 end if;
 delete from messages where tenant_id=p_tenant and call_id=p_call;
 update reception_jobs set phone=null,content=null,status=case when status in ('queued','open') then 'suppressed' else status end
   where tenant_id=p_tenant and (call_id=p_call or appointment_id in(select id from appointments where call_id=p_call));
 update calls set caller_number='SCRUBBED',caller_name=null,handover_context=null,review=null,summary=null,transcript=null,scrubbed_at=now()
   where id=p_call;
 insert into erasure_audit(tenant_id,call_id,deletion_request_id,action,performed_by) values(p_tenant,p_call,p_request,'call_scrubbed',p_actor);
 return true;
end $$;
revoke execute on function reception_finish(uuid,text,integer,text,text,text),reception_scrub(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function reception_finish(uuid,text,integer,text,text,text),reception_scrub(uuid,uuid,uuid,uuid) to service_role;
commit;

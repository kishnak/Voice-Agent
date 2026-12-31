begin;
-- Webhook deduplication, preferences and queued responses commit together.
create function reception_inbound(p_tenant uuid,p_phone text,p_message text,p_stamp timestamptz,
 p_command text,p_reply text,p_human boolean,p_context text default null) returns boolean language plpgsql set search_path=public,pg_temp as $$
declare pref message_permissions%rowtype; t tenants%rowtype; seen uuid; human boolean;
 a appointments%rowtype; dt timestamptz; day date; times text;
begin
 select * into strict t from tenants where id=p_tenant for update;
 if nullif(p_message,'') is null or p_stamp is null or p_phone is null or p_phone !~ '^91[6-9][0-9]{9}$' or length(p_message)>300 or p_stamp>now()+interval '5 minutes' then raise exception 'invalid message'; end if;
 insert into reception_jobs(tenant_id,phone,kind,job_key,status)
 values(p_tenant,p_phone,'inbound','in:'||p_message,'received')
 on conflict do nothing returning id into seen;
 if seen is null then return false; end if;
 select * into pref from message_permissions where tenant_id=p_tenant and phone=p_phone for update;
 if p_command='start' and (not t.wa_enabled or not t.is_live or p_stamp<now()-interval '24 hours') then return true; end if;
 if p_command='stop' or (p_command='start' and (pref.changed_at is null or p_stamp>pref.changed_at)) then
   insert into message_permissions(tenant_id,phone,allowed,evidence,changed_at,last_inbound)
   values(p_tenant,p_phone,p_command='start',p_command||':'||p_message,p_stamp,p_stamp)
   on conflict(tenant_id,phone) do update set allowed=excluded.allowed,evidence=excluded.evidence,
     changed_at=greatest(message_permissions.changed_at,excluded.changed_at),last_inbound=greatest(message_permissions.last_inbound,excluded.last_inbound);
   if p_command='stop' then
     update reception_jobs set status='suppressed',reason='opt out',updated_at=now(),content=null
      where tenant_id=p_tenant and phone=p_phone and status in ('open','queued') and kind in ('confirmed','cancelled','rescheduled','reminder','reply','wa_staff');
     return true;
   end if;
 elsif pref.allowed=false and pref.evidence<>'session only' then return true;
 else
   insert into message_permissions(tenant_id,phone,allowed,evidence,changed_at,last_inbound)
   values(p_tenant,p_phone,false,'session only',p_stamp,p_stamp)
   on conflict(tenant_id,phone) do update set last_inbound=greatest(message_permissions.last_inbound,excluded.last_inbound);
 end if;
 if not t.is_live or not t.wa_enabled or p_stamp<now()-interval '24 hours' then return true; end if;
 human:=p_human or exists(select 1 from reception_jobs where tenant_id=p_tenant and phone=p_phone and kind='wa_staff' and status='open');
 if p_command='lead' and not exists(select 1 from contacts where tenant_id=p_tenant and phone=p_phone) then
   insert into contacts(tenant_id,phone,name) values(p_tenant,p_phone,'WhatsApp enquiry');
 end if;
 if p_command='slots' and not human then
   begin
     day:=p_reply::date;
     select string_agg(to_char(slot at time zone 'Asia/Kolkata','HH24:MI'),', ' order by slot)
       into times from reception_slots(p_tenant,day);
     p_reply:=case when times is null then 'No free slots. Reply HUMAN for help.'
       else day::text||' IST: '||times||'. To move an appointment reply to its current confirmation with CONFIRM MOVE YYYY-MM-DD HH:MM IST. Availability can change.' end;
   exception when datetime_field_overflow or invalid_datetime_format then
     p_reply:='Check the date. Send SLOTS YYYY-MM-DD or HUMAN for help.';
   end;
 end if;
 if p_command='move' and not human then
   -- The quoted outbound message binds the change to this sender, appointment and version.
   select x.* into a from appointments x join reception_jobs j on j.appointment_id=x.id
     join contacts c on c.id=x.contact_id and c.tenant_id=x.tenant_id
     where j.tenant_id=p_tenant and x.tenant_id=p_tenant and j.phone=p_phone and j.remote_id=p_context
       and j.kind in ('confirmed','reminder','rescheduled') and j.status in ('accepted','sent','delivered','read')
       and j.version=x.version and x.status='confirmed' and x.datetime>now()
       and right(regexp_replace(c.phone,'[^0-9]','','g'),10)=right(p_phone,10);
   if found and pref.allowed and p_stamp>now()-interval '10 minutes' and p_stamp>=pref.changed_at then
     begin
       dt:=p_reply::timestamp at time zone 'Asia/Kolkata';
       if dt=a.datetime then
          p_reply:='That is the current time. Reply HUMAN for assistance.';
       else
          perform reception_write(p_tenant,jsonb_build_object('id',a.id,'version',a.version,'datetime',dt));
          return true;
       end if;
     exception when raise_exception or unique_violation or datetime_field_overflow or invalid_datetime_format then
       p_reply:='Time unavailable or invalid. No change made. Request SLOTS YYYY-MM-DD or HUMAN.';
     end;
   else
     p_reply:='Unable to verify this request. No change made. Reply HUMAN for help.';
   end if;
 end if;
 if human and p_command in ('slots','move') then p_reply:='Schedule request needs staff review.'; end if;
 if human then
   insert into reception_jobs(tenant_id,phone,kind,job_key,status,content)
    values(p_tenant,p_phone,'wa_staff','desk:'||p_message,'open',left(p_reply,500));
 else
   insert into reception_jobs(tenant_id,phone,kind,job_key,content)
    values(p_tenant,p_phone,'reply','reply:'||p_message,left(p_reply,800));
 end if;
 return true;
end $$;
revoke execute on function reception_inbound(uuid,text,text,timestamptz,text,text,boolean,text) from public,anon,authenticated;
grant execute on function reception_inbound(uuid,text,text,timestamptz,text,text,boolean,text) to service_role;
commit;

-- Apply AFTER phase one. No actual employees or historical entries in public GitHub.
begin;
alter table public.coaching_leaders add column access_after timestamptz not null default now();

create table public.coaching_employees (
 employee_id text primary key check (char_length(employee_id) between 1 and 80),
 full_name text not null check (char_length(full_name) between 1 and 200),
 project text not null default '', supervisor text not null default '', designation text not null default '',
 active boolean not null default true
);
create table public.coaching_assignments (
 leader_id uuid not null references public.coaching_leaders(user_id) on delete restrict,
 employee_id text not null references public.coaching_employees(employee_id) on delete restrict,
 primary key(leader_id,employee_id)
);
create table public.coaching_records (
 serial text primary key,
 employee_id text not null references public.coaching_employees(employee_id) on delete restrict,
 coaching_date date not null,
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 created_by uuid references public.coaching_leaders(user_id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 version integer not null default 1 check(version>0),
 archived_at timestamptz
);
create index coaching_records_employee_date_idx on public.coaching_records(employee_id,coaching_date desc);
create table public.coaching_requests (
 request_id uuid primary key, actor uuid not null references public.coaching_leaders(user_id),
 fingerprint jsonb not null, result jsonb not null, created_at timestamptz not null default now()
);
create table public.coaching_audit_log (
 id bigint generated always as identity primary key, actor uuid references public.coaching_leaders(user_id),
 action text not null, subject text not null, before_value jsonb, after_value jsonb,
 created_at timestamptz not null default now()
);
create table public.coaching_guides (
 id text primary key, title text not null, content text not null, sort_order integer not null default 0
);
-- No direct client grants. RLS remains enabled with no public policies; only the trusted function has access.
alter table public.coaching_employees enable row level security;
alter table public.coaching_assignments enable row level security;
alter table public.coaching_records enable row level security;
alter table public.coaching_requests enable row level security;
alter table public.coaching_audit_log enable row level security;
alter table public.coaching_guides enable row level security;
revoke all on public.coaching_employees,public.coaching_assignments,public.coaching_records,public.coaching_requests,public.coaching_audit_log,public.coaching_guides from public,anon,authenticated;

-- Check a real Supabase Auth session, not just a token's issue time (refreshing an old session must not bypass resets).
create function public.coaching_session_valid(p_actor uuid,p_email text,p_session uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.coaching_leaders l join auth.sessions s on s.user_id=l.user_id
  where l.user_id=p_actor and l.active and l.email=lower(p_email)
    and s.id=p_session and s.created_at>=l.access_after);
$$;
revoke all on function public.coaching_session_valid(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.coaching_session_valid(uuid,text,uuid) to service_role;

create function private.coaching_actor(p_actor uuid,p_email text,p_session uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare r text;
begin
 if not public.coaching_session_valid(p_actor,p_email,p_session) then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 select role into r from public.coaching_leaders where user_id=p_actor and active and not must_change_password;
 if r is null then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 return r;
end $$;
revoke all on function private.coaching_actor(uuid,text,uuid) from public,anon,authenticated;

create or replace function private.coaching_role()
returns text language sql stable security definer set search_path='' as $$
 select l.role from public.coaching_leaders l join auth.sessions s on s.user_id=l.user_id
 where l.user_id=(select auth.uid()) and l.active and not l.must_change_password
 and l.email=lower(coalesce((select auth.jwt())->>'email',''))
 and s.id::text=coalesce((select auth.jwt())->>'session_id','') and s.created_at>=l.access_after;
$$;
revoke all on function private.coaching_role() from public,anon;
grant execute on function private.coaching_role() to authenticated;

create function private.coaching_record_json(r public.coaching_records)
returns jsonb language sql stable set search_path='' as $$
 select r.payload || jsonb_build_object('serial',r.serial,'employeeId',r.employee_id,
 'date',to_char(r.coaching_date,'YYYY-MM-DD'),'createdBy',r.created_by,'version',r.version);
$$;
revoke all on function private.coaching_record_json(public.coaching_records) from public,anon,authenticated;

create function public.coaching_workspace(p_actor uuid,p_email text,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text; employees jsonb; records jsonb; guides jsonb; leaders jsonb;
begin
 r:=private.coaching_actor(p_actor,p_email,p_session);
 select coalesce(jsonb_agg(jsonb_build_object('employeeId',e.employee_id,'name',e.full_name,
  'project',e.project,'supervisor',e.supervisor,'designation',e.designation,'active',e.active) order by e.full_name),'[]') into employees
 from public.coaching_employees e where r='manager' or exists(select 1 from public.coaching_assignments a where a.leader_id=p_actor and a.employee_id=e.employee_id);
 select coalesce(jsonb_agg(private.coaching_record_json(c) order by c.coaching_date desc,c.serial desc),'[]') into records
 from public.coaching_records c where c.archived_at is null and (r='manager' or exists(select 1 from public.coaching_assignments a where a.leader_id=p_actor and a.employee_id=c.employee_id));
 select coalesce(jsonb_agg(jsonb_build_array(g.title,g.content) order by g.sort_order,g.id),'[]') into guides from public.coaching_guides g;
 select case when r='manager' then coalesce(jsonb_agg(jsonb_build_object('user_id',l.user_id,'full_name',l.full_name,'role',l.role,'active',l.active) order by l.full_name),'[]') else '[]'::jsonb end into leaders from public.coaching_leaders l;
 return jsonb_build_object('employees',employees,'records',records,'guides',guides,'leaders',leaders);
end $$;
revoke all on function public.coaching_workspace(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.coaching_workspace(uuid,text,uuid) to service_role;

create function public.coaching_save_record(p_actor uuid,p_email text,p_session uuid,p_record jsonb,p_serial text,p_version integer,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r text; e public.coaching_employees%rowtype; old public.coaching_records%rowtype; saved public.coaching_records%rowtype;
 d date; q text; cat text; prefix text; serial_no text; seq bigint; actor_name text; body jsonb; fingerprint jsonb; prior public.coaching_requests%rowtype;
begin
 r:=private.coaching_actor(p_actor,p_email,p_session);
 if p_request is null or p_record is null or jsonb_typeof(p_record)<>'object' or octet_length(p_record::text)>150000 then raise exception 'INVALID_RECORD'; end if;
 fingerprint:=jsonb_build_object('record',p_record,'serial',p_serial,'version',p_version);
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,13));
 select * into prior from public.coaching_requests where request_id=p_request;
 if found then
  if prior.actor<>p_actor or prior.fingerprint<>fingerprint then raise exception 'DUPLICATE_REQUEST'; end if;
  if r<>'manager' and not exists(select 1 from public.coaching_assignments a where a.leader_id=p_actor and a.employee_id=prior.result->>'employeeId') then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
  return prior.result;
 end if;
 if coalesce(p_record->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'INVALID_DATE'; end if;
 d:=(p_record->>'date')::date;
 if d<date '2000-01-01' or d>date '2100-12-31' then raise exception 'INVALID_DATE'; end if;
 select * into e from public.coaching_employees where employee_id=p_record->>'employeeId';
 if not found then raise exception 'INVALID_EMPLOYEE'; end if;
 if r<>'manager' and not exists(select 1 from public.coaching_assignments a where a.leader_id=p_actor and a.employee_id=e.employee_id) then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 cat:=p_record->>'category';
 if cat is null or cat not in ('Not Applicable','Performance Coaching','Undertime/Tardiness/Overbreak','NCNS/Unauthorized Absence/CWD Absence','Conduct and Behavior','Neglect of Duty','Job Abandonment','Attendance','Use of Company Property','Confidentiality of Work Environment','Inappropriate / Prohibited Attire','Business and Confidentiality','Others: AUP - GLOBAL POLICY','Positive Behavior / Recognition','Performance Excellence','Career Development / Readiness','Engagement & Team Contribution','GoPerform','Attendance & Adherence','Productivity & Performance','Quality & Accuracy','Documentation & Reporting','Compliance & Policy Violation','Customer Experience / Communication','Process & Procedural Adherence','Knowledge & Skill Gap','Behavioral / Conduct','Escalation Management') then raise exception 'INVALID_CATEGORY'; end if;
 if coalesce(p_record->>'level','') not in ('Not Applicable','Level 1 (6 Months Rolloff Period)','Level 2 (9 Months Rolloff Period)','Level 3 (12 Months Rolloff Period)')
 or coalesce(p_record->>'instance','') not in ('Not Applicable','1st Instance','2nd Instance','3rd Instance','4th Instance')
 or coalesce(p_record->>'closure','') not in ('Not Applicable','Documented Coaching','Final Verbal Warning','First Written Warning','Final Written Warning')
 or coalesce(p_record->>'rca','') not in ('Not Applicable','Knowledge Gap','Skill Gap','Behavioral')
 or coalesce(p_record->>'handbook','') not in ('Not Applicable','11.0 Undertime/Tardiness/Overbreak','11.0 Attendance – NCNS/Unauthorized Absence','11.0 Conduct and Behavior','11.0 Neglect of Duty','11.0 Job Abandonment','11.0 Use of Company Property','11.0 Confidentiality of Work Environment','11.0 Inappropriate/Prohibited Attire','11.0 Business Confidentiality','AUP - Global Policy','NCNS/Unauthorized Absence/CWD Absence','Performance Coaching','Undertime/Tardiness/Overbreak','Conduct and Behavior','Neglect of Duty','Job Abandonment','Attendance','Use of Company Property','Confidentiality of Work Environment','Inappropriate / Prohibited Attire','Business and Confidentiality','Others: AUP - GLOBAL POLICY')
 then raise exception 'INVALID_DROPDOWN'; end if;
 q:=case extract(quarter from d) when 1 then 'Q1 (Jan-Mar)' when 2 then 'Q2 (Apr-Jun)' when 3 then 'Q3 (Jul-Sep)' else 'Q4 (Oct-Dec)' end;
 select full_name into actor_name from public.coaching_leaders where user_id=p_actor;
 body:=jsonb_build_object('name',e.full_name,'project',e.project,'supervisor',e.supervisor,'coach',actor_name,
 'quarter',q,'year',extract(year from d)::integer,'category',cat,
 'redFlag',case when cat in ('NCNS/Unauthorized Absence/CWD Absence','Conduct and Behavior','Job Abandonment','Confidentiality of Work Environment','Business and Confidentiality','Others: AUP - GLOBAL POLICY') then '🚩 RED FLAG' else '✔ Standard' end,
 'level',p_record->>'level','instance',p_record->>'instance','closure',p_record->>'closure','handbook',p_record->>'handbook',
 'topic',coalesce(p_record->>'topic',''),'facts',coalesce(p_record->>'facts',''),'rca',p_record->>'rca','explanation',coalesce(p_record->>'explanation',''),
 'action',coalesce(p_record->>'action',''),'supervisorAction',coalesce(p_record->>'supervisorAction',''),'followup',coalesce(p_record->>'followup',''));
 if p_serial is null then
  if not e.active then raise exception 'INVALID_EMPLOYEE'; end if;
  prefix:=to_char(d,'YYYY-MM')||'-'||left(regexp_replace(e.employee_id,'[[:space:]]','','g'),4);
  perform pg_advisory_xact_lock(hashtextextended(prefix,29));
  select coalesce(max(substring(c.serial from length(prefix)+2)::bigint),0)+1 into seq from public.coaching_records c
   where left(c.serial,length(prefix)+1)=prefix||'-' and substring(c.serial from length(prefix)+2) ~ '^[0-9]{1,12}$';
  serial_no:=prefix||'-'||lpad(seq::text,greatest(3,length(seq::text)),'0');
  insert into public.coaching_records(serial,employee_id,coaching_date,payload,created_by) values(serial_no,e.employee_id,d,body,p_actor) returning * into saved;
  insert into public.coaching_audit_log(actor,action,subject,after_value) values(p_actor,'create',saved.serial,private.coaching_record_json(saved));
 else
  select * into old from public.coaching_records where serial=p_serial for update;
  if not found or old.archived_at is not null then raise exception 'RECORD_UNAVAILABLE'; end if;
  if r<>'manager' and (old.created_by is distinct from p_actor or not exists(select 1 from public.coaching_assignments a where a.leader_id=p_actor and a.employee_id=old.employee_id)) then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
  if p_version is distinct from old.version then raise exception 'VERSION_CONFLICT'; end if;
  -- Keep original employee identity, date/serial and coach attribution. Historical names do not change after a transfer.
  if old.employee_id<>e.employee_id or old.coaching_date<>d then raise exception 'IMMUTABLE_IDENTITY'; end if;
  body:=body||jsonb_build_object('name',old.payload->>'name','project',old.payload->>'project','supervisor',old.payload->>'supervisor','coach',old.payload->>'coach');
  update public.coaching_records set payload=body,version=version+1,updated_at=now() where serial=p_serial returning * into saved;
  insert into public.coaching_audit_log(actor,action,subject,before_value,after_value) values(p_actor,'edit',saved.serial,private.coaching_record_json(old),private.coaching_record_json(saved));
 end if;
 body:=private.coaching_record_json(saved);
 insert into public.coaching_requests(request_id,actor,fingerprint,result) values(p_request,p_actor,fingerprint,body);
 return body;
end $$;
revoke all on function public.coaching_save_record(uuid,text,uuid,jsonb,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.coaching_save_record(uuid,text,uuid,jsonb,text,integer,uuid) to service_role;

create function public.coaching_archive_record(p_actor uuid,p_email text,p_session uuid,p_serial text,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.coaching_records%rowtype;
begin
 if private.coaching_actor(p_actor,p_email,p_session)<>'manager' then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 select * into old from public.coaching_records where serial=p_serial for update;
 if not found or old.archived_at is not null or old.version is distinct from p_version then raise exception 'VERSION_CONFLICT'; end if;
 update public.coaching_records set archived_at=now(),updated_at=now(),version=version+1 where serial=p_serial;
 insert into public.coaching_audit_log(actor,action,subject,before_value) values(p_actor,'archive',p_serial,private.coaching_record_json(old));
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.coaching_archive_record(uuid,text,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.coaching_archive_record(uuid,text,uuid,text,integer) to service_role;

create function public.coaching_save_employee(p_actor uuid,p_email text,p_session uuid,p_employee jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.coaching_employees%rowtype; old public.coaching_employees%rowtype;
begin
 if private.coaching_actor(p_actor,p_email,p_session)<>'manager' then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 if coalesce(trim(p_employee->>'employeeId'),'')='' or coalesce(trim(p_employee->>'name'),'')='' or octet_length(p_employee::text)>10000 then raise exception 'INVALID_EMPLOYEE'; end if;
 select * into old from public.coaching_employees where employee_id=trim(p_employee->>'employeeId') for update;
 insert into public.coaching_employees(employee_id,full_name,project,supervisor,designation,active) values(trim(p_employee->>'employeeId'),trim(p_employee->>'name'),coalesce(p_employee->>'project',''),coalesce(p_employee->>'supervisor',''),coalesce(p_employee->>'designation',''),coalesce((p_employee->>'active')::boolean,true))
 on conflict(employee_id) do update set full_name=excluded.full_name,project=excluded.project,supervisor=excluded.supervisor,designation=excluded.designation,active=excluded.active returning * into e;
 insert into public.coaching_audit_log(actor,action,subject,before_value,after_value) values(p_actor,'employee-save',e.employee_id,to_jsonb(old),to_jsonb(e));
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.coaching_save_employee(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.coaching_save_employee(uuid,text,uuid,jsonb) to service_role;

create function public.coaching_assign(p_actor uuid,p_email text,p_session uuid,p_leader uuid,p_employee text,p_grant boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if private.coaching_actor(p_actor,p_email,p_session)<>'manager' then raise exception 'COACHING_ACCESS_DENIED' using errcode='42501'; end if;
 if p_grant then
  if not exists(select 1 from public.coaching_leaders l where l.user_id=p_leader and l.active and l.role<>'manager') then raise exception 'INVALID_LEADER'; end if;
  insert into public.coaching_assignments values(p_leader,p_employee) on conflict do nothing;
 else delete from public.coaching_assignments where leader_id=p_leader and employee_id=p_employee; end if;
 insert into public.coaching_audit_log(actor,action,subject,after_value) values(p_actor,'assignment',p_employee,jsonb_build_object('leader',p_leader,'granted',p_grant));
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.coaching_assign(uuid,text,uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.coaching_assign(uuid,text,uuid,uuid,text,boolean) to service_role;
commit;

begin;
-- Keep historical rows intact. Only explicitly paid listings carry pay terms.
alter table public.projects add column compensation text,
 drop constraint projects_category_check,
 add constraint projects_category_check check (category in ('project','research_paper','internship','paid_project')),
 add constraint project_pay check (category <> 'paid_project' or (compensation is not null and char_length(compensation)<=100 and compensation ~ '[1-9]'));
alter table public.openings add column compensation text,
 drop constraint openings_opening_type_check,
 add constraint openings_opening_type_check check (opening_type in ('project','research_paper','internship','paid_project')),
 add constraint opening_pay check (opening_type <> 'paid_project' or (compensation is not null and char_length(compensation)<=100 and compensation ~ '[1-9]'));
drop function public.publish_opening(uuid,uuid,text,text,text,integer,integer,text[]);
create function public.publish_opening(p_owner uuid,p_project uuid,p_title text,
 p_description text,p_kind text,p_size integer,p_hours integer,p_skills text[],p_compensation text default null)
returns public.openings language plpgsql security invoker set search_path = '' as $$
declare result public.openings;
begin
 perform 1 from public.projects where id=p_project and owner_id=p_owner and approval_status='approved' and (category<>'paid_project' or p_kind='paid_project') for share;
 if not found then raise exception 'Project unavailable'; end if;
 insert into public.openings(project_id,owner_id,title,description,opening_type,team_size,min_hours_per_week,compensation,approval_status)
 values(p_project,p_owner,p_title,p_description,p_kind,p_size,p_hours,p_compensation,
 case when exists(select 1 from public.users where id=p_owner and role='admin') then 'approved' else 'pending' end)
 returning * into result;
 insert into public.opening_skills(opening_id,skill_id) select result.id,unnest(p_skills);
 return result;
end;
$$;
revoke execute on function public.publish_opening(uuid,uuid,text,text,text,integer,integer,text[],text) from public,anon,authenticated;
grant execute on function public.publish_opening(uuid,uuid,text,text,text,integer,integer,text[],text) to service_role;
commit;

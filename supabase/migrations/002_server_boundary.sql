begin;
-- Only the Next.js service accesses these tables. Auth still uses the public auth endpoint.
revoke all on public.users,public.skills,public.user_skills,public.projects,public.openings,
 public.opening_skills,public.applications,public.ratings,public.embeddings,public.reports,
 public.sus_responses from public,anon,authenticated;
grant select,insert,update,delete on public.users,public.skills,public.user_skills,public.projects,
 public.openings,public.opening_skills,public.applications,public.ratings,public.embeddings,
 public.reports,public.sus_responses to service_role;
alter table public.projects add column if not exists skills text[] not null default '{}';
create index if not exists openings_visible on public.openings(created_at desc)
 where approval_status='approved' and status='open';
create index if not exists applications_review on public.applications(opening_id,status);

-- A failed skill insert must roll back the entire profile update.
create or replace function public.save_profile(p_user uuid,p_patch jsonb,p_skills text[])
returns void language plpgsql security invoker set search_path = '' as $$
declare u public.users;
begin
 select * into strict u from public.users where id=p_user for update;
 u := jsonb_populate_record(u,p_patch);
 update public.users set full_name=u.full_name,department=u.department,bio=u.bio,
 graduation_year=u.graduation_year,github_username=u.github_username,github_repos=u.github_repos,
 availability_hours_per_week=u.availability_hours_per_week,is_available=u.is_available,
 past_activity_score=u.past_activity_score,updated_at=now() where id=p_user;
 if p_skills is not null then
   delete from public.user_skills where user_id=p_user;
   insert into public.user_skills(user_id,skill_id) select p_user,unnest(p_skills);
 end if;
end;
$$;

create or replace function public.publish_opening(p_owner uuid,p_project uuid,p_title text,
 p_description text,p_kind text,p_size integer,p_hours integer,p_skills text[])
returns public.openings language plpgsql security invoker set search_path = '' as $$
declare result public.openings;
begin
 perform 1 from public.projects where id=p_project and owner_id=p_owner and approval_status='approved' for share;
 if not found then raise exception 'Project unavailable'; end if;
 insert into public.openings(project_id,owner_id,title,description,opening_type,team_size,min_hours_per_week,approval_status)
 values(p_project,p_owner,p_title,p_description,p_kind,p_size,p_hours,
 case when exists(select 1 from public.users where id=p_owner and role='admin') then 'approved' else 'pending' end)
 returning * into result;
 insert into public.opening_skills(opening_id,skill_id) select result.id,unnest(p_skills);
 return result;
end;
$$;
revoke execute on function public.save_profile(uuid,jsonb,text[]),
 public.publish_opening(uuid,uuid,text,text,text,integer,integer,text[]) from public,anon,authenticated;
grant execute on function public.save_profile(uuid,jsonb,text[]),
 public.publish_opening(uuid,uuid,text,text,text,integer,integer,text[]) to service_role;
commit;

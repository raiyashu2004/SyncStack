begin;
create table if not exists public.moderation_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  target_id uuid not null,
  kind text not null,
  decision text not null,
  created_at timestamptz not null default now()
);
alter table public.moderation_events enable row level security;
revoke all on public.moderation_events from public,anon,authenticated,service_role;
grant select,insert on public.moderation_events to service_role;
create or replace function public.review_item(actor uuid,kind text,target uuid,decision text,note text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.users where id=actor and role='admin' for share;
  if not found then raise insufficient_privilege; end if;
  if kind='project' and decision in ('approved','rejected') then
    update public.projects set approval_status=decision,updated_at=now() where id=target and approval_status='pending';
  elsif kind='opening' and decision in ('approved','rejected') then
    update public.openings set approval_status=decision,updated_at=now() where id=target and approval_status='pending';
  elsif kind='report' and decision in ('resolved','dismissed') then
    update public.reports set status=decision,admin_note=note where id=target and status='open';
  else
    return false;
  end if;
  if not found then return false; end if;
  insert into public.moderation_events(actor_id,target_id,kind,decision) values(actor,target,kind,decision);
  return true;
end;
$$;
revoke execute on function public.review_item(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_item(uuid,text,uuid,text,text) to service_role;
commit;

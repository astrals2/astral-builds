-- A notification that names somebody goes away with that person's account.
alter table notifications add column actor_id uuid references users(id) on delete cascade;

-- Old counters are removed whoever they belong to. Earlier rows could hold an email address, so they go now.
delete from rate_limits;
alter table rate_limits add column expires_at timestamptz not null default now();
create index rate_limits_expiry on rate_limits (expires_at);

-- The log refers to accounts by id. The name is looked up when shown, and is gone once the account is.
update audit_logs a set target = coalesce((select p.user_id::text from profiles p where p.handle = a.target), 'deleted account') where a.action like 'user.%';

-- A comment is as visible as its build. The build's own policy decides that.
drop policy see_comments on comments;
create policy see_comments on comments for select to app_user using ((not hidden or user_id = app_uid() or app_is_staff()) and exists (select 1 from builds b where b.id = build_id));

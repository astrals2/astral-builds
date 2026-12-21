-- Every request made for a visitor runs as this role with app.user_id set, so the
-- database itself refuses access even if application code forgets a check.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then create role app_user nologin; end if;
end $$;
do $$ begin execute format('grant app_user to %I', current_user); exception when others then null; end $$;
grant usage on schema public to app_user;

create function app_uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create function app_is_staff() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from users where id = app_uid() and role in ('moderator', 'admin') and not suspended) $$;
revoke all on function app_is_staff() from public;
grant execute on function app_uid(), app_is_staff() to app_user;

do $$ declare t text; begin
  foreach t in array array['games','game_versions','sources','items','item_changes','users','profiles','sessions','builds','build_items','build_revisions','ratings','favorites','collections','collection_builds','follows','comments','reports','notifications','guides','ingestion_jobs','audit_logs','rate_limits','daily_events'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
-- users, sessions, ingestion_jobs, audit_logs, rate_limits and daily_events get no policy: app_user cannot touch them.

grant select on games, game_versions, sources, items, item_changes, profiles, builds, build_items, build_revisions, ratings, comments, guides, follows to app_user;
create policy read_all on games for select to app_user using (true);
create policy read_all on game_versions for select to app_user using (true);
create policy read_all on sources for select to app_user using (true);
create policy read_all on items for select to app_user using (true);
create policy read_all on item_changes for select to app_user using (true);
create policy read_all on profiles for select to app_user using (true);
create policy read_published on guides for select to app_user using (published or app_is_staff());

grant update (display_name, bio) on profiles to app_user;
create policy own_profile on profiles for update to app_user using (user_id = app_uid()) with check (user_id = app_uid());

-- Authors may write content; origin, freshness and verification belong to staff and the system.
grant insert (game_slug, slug, author_id, visibility, title, summary, guide, category, difficulty, config, metrics, version_id, adapter_version, forked_from) on builds to app_user;
grant update (visibility, title, summary, guide, category, difficulty, config, metrics, version_id, adapter_version, revision, updated_at) on builds to app_user;
grant delete on builds to app_user;
create policy see_builds on builds for select to app_user using (visibility = 'published' or author_id = app_uid() or app_is_staff());
create policy add_builds on builds for insert to app_user with check (author_id = app_uid() and visibility <> 'hidden');
create policy edit_builds on builds for update to app_user using (author_id = app_uid() and visibility <> 'hidden') with check (author_id = app_uid() and visibility <> 'hidden');
create policy delete_builds on builds for delete to app_user using (author_id = app_uid());

grant insert, delete on build_items to app_user;
create policy see_build_items on build_items for select to app_user using (exists (select 1 from builds b where b.id = build_id));
create policy add_build_items on build_items for insert to app_user with check (exists (select 1 from builds b where b.id = build_id and b.author_id = app_uid()));
create policy delete_build_items on build_items for delete to app_user using (exists (select 1 from builds b where b.id = build_id and b.author_id = app_uid()));
grant insert on build_revisions to app_user;
create policy see_revisions on build_revisions for select to app_user using (exists (select 1 from builds b where b.id = build_id));
create policy add_revisions on build_revisions for insert to app_user with check (editor_id = app_uid() and exists (select 1 from builds b where b.id = build_id and b.author_id = app_uid()));

grant insert, update (score), delete on ratings to app_user;
create policy see_ratings on ratings for select to app_user using (true);
create policy rate on ratings for insert to app_user with check (user_id = app_uid() and exists (select 1 from builds b where b.id = build_id and b.visibility = 'published' and b.author_id is distinct from app_uid()));
create policy rerate on ratings for update to app_user using (user_id = app_uid()) with check (user_id = app_uid());
create policy unrate on ratings for delete to app_user using (user_id = app_uid());

grant select, insert, delete on favorites, collection_builds, collections to app_user;
grant update (name, is_public) on collections to app_user;
create policy own_favorites on favorites for all to app_user using (user_id = app_uid()) with check (user_id = app_uid());
create policy see_collections on collections for select to app_user using (is_public or user_id = app_uid());
create policy add_collections on collections for insert to app_user with check (user_id = app_uid());
create policy edit_collections on collections for update to app_user using (user_id = app_uid()) with check (user_id = app_uid());
create policy delete_collections on collections for delete to app_user using (user_id = app_uid());
create policy see_collection_builds on collection_builds for select to app_user using (exists (select 1 from collections c where c.id = collection_id));
create policy add_collection_builds on collection_builds for insert to app_user with check (exists (select 1 from collections c where c.id = collection_id and c.user_id = app_uid()));
create policy delete_collection_builds on collection_builds for delete to app_user using (exists (select 1 from collections c where c.id = collection_id and c.user_id = app_uid()));

grant insert, delete on follows to app_user;
create policy see_follows on follows for select to app_user using (true);
create policy follow on follows for insert to app_user with check (follower_id = app_uid());
create policy unfollow on follows for delete to app_user using (follower_id = app_uid());

grant insert (build_id, user_id, body), delete on comments to app_user;
create policy see_comments on comments for select to app_user using (not hidden or user_id = app_uid() or app_is_staff());
create policy add_comments on comments for insert to app_user with check (user_id = app_uid() and exists (select 1 from builds b where b.id = build_id and b.visibility = 'published'));
create policy delete_comments on comments for delete to app_user using (user_id = app_uid());

grant insert (reporter_id, target_type, target_id, reason, details) on reports to app_user;
create policy add_reports on reports for insert to app_user with check (reporter_id is not distinct from app_uid());
grant select, update (read_at) on notifications to app_user;
create policy own_notifications on notifications for select to app_user using (user_id = app_uid());
create policy read_notifications on notifications for update to app_user using (user_id = app_uid()) with check (user_id = app_uid());

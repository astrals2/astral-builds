-- Hosts such as Supabase expose the public schema to their own API roles. With no policy, only the owner can read or write this.
alter table schema_migrations enable row level security;

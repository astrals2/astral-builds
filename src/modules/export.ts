import type { Db } from '@/db/client'
import type { SessionUser } from './auth'

/** Everything stored about one person (LGPD art. 18, GDPR art. 15). The password hash is left out on purpose. */
export async function exportData(db: Db, user: SessionUser) {
  const all = (sql: string) => db.system(sql, [user.id])
  const [account, profile, builds, revisions, comments, ratings, favorites, collections, follows, notifications, reports] = await Promise.all([
    all('select email, role, created_at from users where id = $1'), all('select handle, display_name, bio, reputation, created_at from profiles where user_id = $1'), all('select * from builds where author_id = $1'),
    all('select r.* from build_revisions r join builds b on b.id = r.build_id where b.author_id = $1'), all('select * from comments where user_id = $1'), all('select * from ratings where user_id = $1'), all('select * from favorites where user_id = $1'),
    all(`select c.*, (select coalesce(jsonb_agg(x.build_id), '[]') from collection_builds x where x.collection_id = c.id) as builds from collections c where c.user_id = $1`), all('select * from follows where follower_id = $1'), all('select kind, message, href, created_at from notifications where user_id = $1'), all('select target_type, target_id, reason, details, status, created_at from reports where reporter_id = $1'),
  ])
  return { exportedAt: new Date().toISOString(), account, profile, builds, revisions, comments, ratings, favorites, collections, follows, notifications, reports }
}

import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/account'
import { loc, meta, one, type Params, type Search } from '@/server/page'
import { currentUser } from '@/server/session'
type P = { params: Params; searchParams: Search }
export async function generateMetadata({ params }: P) { const t = loc((await params).locale); return meta(t, '/register', { title: t('Create account'), index: false }) }
export default async function Page({ params, searchParams }: P) { const t = loc((await params).locale); if (await currentUser()) redirect(t.href('/my-builds')); return <><h1 className="mb-6">{t('Create account')}</h1><AuthForm mode="register" next={one((await searchParams).next)} /></> }

export const dynamic = 'force-dynamic'

'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, type User } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'

const links = [
  ['/dashboard', '⌂', 'Início'],
  ['/atendimento', '＋', 'Pré-atendimento'],
  ['/dashboard/pacientes', '♧', 'Pacientes'],
  ['/dashboard/radiologia', '▣', 'Radiologia Digital'],
  ['/dashboard/assinatura', '◈', 'Assinatura'],
  ['/dashboard/admin/assinaturas', '⚙', 'Administração'],
]

export function DashboardSidebar({ user, dirty = false }: { user: User; dirty?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const [adminUid, setAdminUid] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    getDoc(doc(db, 'admins', user.uid)).then(s => {
      if (active) setAdminUid(s.exists() && s.data().enabled === true ? user.uid : null)
    }).catch(() => { if (active) setAdminUid(null) })
    return () => { active = false }
  }, [user.uid])
  const canLeave = () => !dirty || window.confirm('Sair sem salvar as alterações?')
  async function logout() {
    if (!canLeave()) return
    setLeaving(true); setError('')
    try { await signOut(auth); router.replace('/acesso') }
    catch { setLeaving(false); setError('Não foi possível sair. Tente novamente.') }
  }
  return <aside className="dashboard-sidebar">
    <Link href="/dashboard" className="dashboard-brand" onClick={e => { if (!canLeave()) e.preventDefault() }}><span className="dashboard-brand-mark">D</span><span>Dentiscan</span></Link>
    <div className="dashboard-sidebar-label">MENU PRINCIPAL</div>
    <nav className="dashboard-nav" aria-label="Navegação principal">
      {links.filter(([href]) => !href.includes('/admin/') || adminUid === user.uid).map(([href, icon, label]) => {
        const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href + '/'))
        return <Link key={href} href={href} className={'dashboard-nav-item' + (active ? ' active' : '')} aria-current={active ? 'page' : undefined} onClick={e => { if (pathname !== href && !canLeave()) e.preventDefault() }}><span aria-hidden="true">{icon}</span>{label}</Link>
      })}
    </nav>
    <div className="dashboard-sidebar-bottom"><div className="dashboard-user"><span className="dashboard-avatar">{(user.displayName || user.email || 'D').charAt(0).toUpperCase()}</span><span className="dashboard-user-info"><strong>{user.displayName || 'Profissional'}</strong><small>{user.email}</small></span></div><button type="button" className="dashboard-logout" disabled={leaving} onClick={logout}><span aria-hidden="true">↪</span>{leaving ? 'Saindo…' : 'Sair'}</button>{error && <p role="alert">{error}</p>}</div>
  </aside>
}

export function DashboardTopbar({ title }: { title: string }) {
  return <header className="dashboard-topbar"><div><p className="dashboard-eyebrow">ÁREA PROFISSIONAL</p><h1>{title}</h1></div><span className="dashboard-session"><i /> Sessão ativa</span></header>
}

export function DashboardLayout({ user, title, children, dirty = false }: { user: User; title: string; children: ReactNode; dirty?: boolean }) {
  return <div className="dashboard-shell"><DashboardSidebar user={user} dirty={dirty}/><main className="dashboard-main"><DashboardTopbar title={title}/>{children}</main></div>
}

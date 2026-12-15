'use client'
import { DashboardSidebar, DashboardTopbar } from '@/components/dashboard-layout'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '@/lib/firebase'

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.replace('/acesso')
        return
      }
      setUser(currentUser)
      setCheckingSession(false)
    })
    return unsubscribe
  }, [router])


  if (checkingSession || !user) {
    return <main className="dashboard-loading" aria-live="polite">Verificando sessão…</main>
  }

  return (
    <main className="dashboard-shell">
      <DashboardSidebar user={user}/>

      <section className="dashboard-main">
        <DashboardTopbar title="Início"/>
        <div className="dashboard-welcome">
          <p className="dashboard-welcome-kicker">PAINEL DENTISCAN</p>
          <h2>Bem-vindo{user.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}.</h2>
          <p>Este é o espaço de acesso às ferramentas e informações da sua área profissional.</p>
          <div className="dashboard-subscription-callout">
            <div><strong>Plano e assinatura</strong><span>Consulte a situação da sua assinatura e gerencie sua contratação.</span></div>
            <Link href="/dashboard/assinatura">Ver assinatura <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>
    </main>
  )
}

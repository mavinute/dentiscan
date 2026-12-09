'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth, db } from '@/lib/firebase'
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore'

type Intake = { id: string; patient?: { name?: string; phone?: string }; treatment?: string; appointment?: { date?: string; time?: string; status?: string } }
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export default function PatientsPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  const [date, setDate] = useState(today)
  const [result, setResult] = useState<{ key: string; rows: Intake[]; error: string } | null>(null)
  const key = `${user?.uid ?? ''}:${date}`
  const current = result?.key === key ? result : null
  useEffect(() => {
    if (!user || !date) return
    const q = query(collection(db, 'users', user.uid, 'patientIntakes'), where('ownerUid', '==', user.uid), where('appointment.date', '==', date))
    return onSnapshot(q, snapshot => {
      const rows = snapshot.docs.map(d => ({ ...d.data(), id: d.id }) as Intake)
      rows.sort((a, b) => (a.appointment?.time ?? '').localeCompare(b.appointment?.time ?? ''))
      setResult({ key, rows, error: '' })
    }, error => {
      console.error('Erro ao consultar agenda:', error.code)
      setResult({ key, rows: [], error: 'Não foi possível consultar os atendimentos. Verifique a conexão e as permissões do Firestore.' })
    })
  }, [user, date, key])

  function moveDay(offset: number) {
    const next = new Date(`${date}T12:00:00Z`)
    next.setUTCDate(next.getUTCDate() + offset)
    setDate(next.toISOString().slice(0, 10))
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        setUser(null)
        router.replace('/acesso')
        return
      }
      setUser(currentUser)
      void getDoc(doc(db, 'admins', currentUser.uid)).then((adminDoc) => {
        setIsAdmin(adminDoc.exists() && adminDoc.data().enabled === true)
      }).catch((error) => console.error('Não foi possível verificar perfil administrativo:', error))
      setCheckingSession(false)
    })
    return unsubscribe
  }, [router])

  async function handleSignOut() {
    setLeaving(true)
    try {
      await signOut(auth)
      router.replace('/acesso')
    } catch (error) {
      console.error('Não foi possível encerrar a sessão:', error)
      setLeaving(false)
    }
  }

  if (checkingSession || !user) {
    return <main className="dashboard-loading" aria-live="polite">Verificando sessão…</main>
  }

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <Link href="/dashboard" className="dashboard-brand" aria-label="Dentiscan — início do painel">
          <span className="dashboard-brand-mark">D</span>
          <span>Dentiscan</span>
        </Link>

        <div className="dashboard-sidebar-label">MENU PRINCIPAL</div>
        <nav className="dashboard-nav" aria-label="Navegação principal">
          <Link href="/dashboard" className="dashboard-nav-item">
            <span aria-hidden="true">⌂</span> Início
          </Link>
          <Link href="/atendimento" className="dashboard-nav-item">
            <span aria-hidden="true">＋</span> Pré-atendimento
          </Link>
          <Link href="/dashboard/pacientes" className="dashboard-nav-item active" aria-current="page">
            <span aria-hidden="true">♧</span> Pacientes
          </Link>
          <Link href="/dashboard/assinatura" className="dashboard-nav-item">
            <span aria-hidden="true">◈</span> Assinatura
          </Link>
          {isAdmin && <Link href="/dashboard/admin/assinaturas" className="dashboard-nav-item">
            <span aria-hidden="true">⚙</span> Administração
          </Link>}
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-user">
            <span className="dashboard-avatar">{(user.displayName || user.email || 'D').charAt(0).toUpperCase()}</span>
            <span className="dashboard-user-info">
              <strong>{user.displayName || 'Profissional'}</strong>
              <small>{user.email}</small>
            </span>
          </div>
          <button className="dashboard-logout" type="button" onClick={handleSignOut} disabled={leaving}>
            <span aria-hidden="true">↪</span> {leaving ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div><p className="dashboard-eyebrow">ÁREA PROFISSIONAL</p><h1>Pacientes</h1></div>
          <span className="dashboard-session"><i /> Sessão ativa</span>
        </header>
        <div className="agenda-heading">
          <div><h2>Agenda de atendimentos</h2><p>Consulte os pacientes agendados por dia.</p></div>
          <Link className="agenda-new" href="/atendimento">+ Novo atendimento</Link>
        </div>
        <div className="agenda-panel">
          <div className="agenda-filter">
            <label htmlFor="agenda-date">Data do atendimento</label>
            <div className="agenda-controls">
              <button type="button" onClick={() => moveDay(-1)} aria-label="Dia anterior">‹</button>
              <input id="agenda-date" type="date" value={date} onChange={e => { if (e.target.value) setDate(e.target.value) }} />
              <button type="button" onClick={() => moveDay(1)} aria-label="Próximo dia">›</button>
              <button type="button" onClick={() => setDate(today())}>Hoje</button>
            </div>
          </div>
          <div aria-live="polite" className="agenda-count">{!current ? 'Carregando atendimentos…' : current.error ? 'Agenda indisponível' : `${current.rows.length} atendimento(s) registrado(s)`}</div>
          {current?.error && <p role="alert" className="agenda-error">{current.error}</p>}
          {current && !current.error && (current.rows.length === 0 ? <p className="agenda-empty">Nenhum atendimento agendado para esta data.</p> :
            <div className="agenda-table-wrap"><table className="agenda-table"><thead><tr><th>Horário</th><th>Paciente</th><th>Telefone</th><th>Procedimento</th><th>Situação</th></tr></thead><tbody>
              {current.rows.map(row => <tr key={row.id}><td><strong>{row.appointment?.time || '—'}</strong></td><td>{row.patient?.name || '—'}</td><td>{row.patient?.phone || '—'}</td><td>{row.treatment || '—'}</td><td>{({ scheduled: 'Agendado', completed: 'Concluído', cancelled: 'Cancelado', canceled: 'Cancelado' } as Record<string,string>)[row.appointment?.status ?? ''] || 'Não informado'}</td></tr>)}
            </tbody></table></div>)}
        </div>
      </section>
    </main>
  )
}

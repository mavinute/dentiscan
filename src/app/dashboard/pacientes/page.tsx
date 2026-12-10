'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth, db } from '@/lib/firebase'
import { collection, doc, getDoc, onSnapshot, query, where, runTransaction, serverTimestamp } from 'firebase/firestore'

type Intake = { id: string; patient?: { name?: string; phone?: string; birthDate?: string }; treatment?: string; appointment?: { date?: string; time?: string; status?: string } }
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

function ageAt(birthDate: string | undefined, date: string): string {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > date) return '—'
  const birth = new Date(`${birthDate}T00:00:00Z`)
  if (Number.isNaN(birth.getTime()) || birth.toISOString().slice(0, 10) !== birthDate) return '—'
  const age = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (date.slice(5) < birthDate.slice(5) ? 1 : 0)
  return `${age} anos`
}
const statusLabel = (status?: string) => ({ scheduled: 'Agendado', cancelled: 'Cancelado', canceled: 'Cancelado', completed: 'Concluído' } as Record<string, string>)[status ?? ''] || 'Não informado'

export default function PatientsPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  const [canceling, setCanceling] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ key: string; message: string; error: boolean } | null>(null)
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

  async function cancelAppointment(row: Intake) {
    if (!user || canceling || row.appointment?.status !== 'scheduled') return
    if (!window.confirm(`Cancelar o atendimento de ${row.patient?.name || 'este paciente'} por não comparecimento? A ficha será preservada.`)) return
    setCanceling(row.id)
    setFeedback(null)
    try {
      const ref = doc(db, 'users', user.uid, 'patientIntakes', row.id)
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref)
        if (!snapshot.exists() || snapshot.data().ownerUid !== user.uid || snapshot.data().appointment?.status !== 'scheduled') {
          throw new Error('Agendamento não disponível para cancelamento.')
        }
        transaction.update(ref, {
          'appointment.status': 'cancelled',
          'appointment.cancelledAt': serverTimestamp(),
          'appointment.cancellationReason': 'no_show',
          updatedAt: serverTimestamp(),
        })
      })
      setFeedback({ key, message: 'Atendimento cancelado. A ficha do paciente foi preservada.', error: false })
    } catch {
      setFeedback({ key, message: 'Não foi possível cancelar o atendimento. Verifique a conexão e o status atual.', error: true })
    } finally {
      setCanceling(null)
    }
  }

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
          <Link href="/dashboard/radiologia" className="dashboard-nav-item"><span aria-hidden="true">▣</span> Radiologia Digital</Link>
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
          <div aria-live="polite" className="agenda-count">{!current ? 'Carregando atendimentos…' : current.error ? 'Agenda indisponível' : `${current.rows.filter(r => r.appointment?.status === 'scheduled').length} agendado(s) · ${current.rows.filter(r => ['cancelled', 'canceled'].includes(r.appointment?.status ?? '')).length} cancelado(s) · ${current.rows.length} total`}</div>
          {feedback?.key === key && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'agenda-error' : 'agenda-success'}>{feedback.message}</p>}
          {current?.error && <p role="alert" className="agenda-error">{current.error}</p>}
          {current && !current.error && (current.rows.length === 0 ? <p className="agenda-empty">Nenhum atendimento agendado para esta data.</p> :
            <div className="agenda-table-wrap"><table className="agenda-table"><thead><tr><th>Horário</th><th>Nome do paciente</th><th>Tipo de atendimento</th><th>Idade</th><th>Status</th><th>Ações</th></tr></thead><tbody>
              {current.rows.map(row => <tr key={row.id}>
                <td><strong>{row.appointment?.time || '—'}</strong></td>
                <td>{row.patient?.name || '—'}</td>
                <td>{row.treatment || '—'}</td>
                <td>{ageAt(row.patient?.birthDate, date)}</td>
                <td><span className={`agenda-status ${row.appointment?.status === 'scheduled' ? 'scheduled' : ['cancelled', 'canceled'].includes(row.appointment?.status ?? '') ? 'cancelled' : ''}`}>{statusLabel(row.appointment?.status)}</span></td>
                <td>{['scheduled','completed'].includes(row.appointment?.status ?? '') && <Link className="agenda-new" href={`/dashboard/pacientes/${row.id}`}>{row.appointment?.status === 'completed' ? 'Consultar ficha' : 'Iniciar atendimento'}</Link>} {row.appointment?.status === 'scheduled' ? <button type="button" className="agenda-cancel" disabled={canceling !== null} onClick={() => void cancelAppointment(row)} aria-label={`Cancelar atendimento de ${row.patient?.name || 'paciente'}`}>{canceling === row.id ? 'Cancelando…' : 'Cancelar'}</button> : '—'}</td>
              </tr>)}
            </tbody></table></div>)}
        </div>
      </section>
    </main>
  )
}

'use client'

import { FormEvent, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'

const TREATMENTS = [
  'Avaliação odontológica',
  'Restauração dentária',
  'Tratamento de canal',
  'Extração dentária',
  'Radiologia odontológica',
]

const YES_NO_UNKNOWN = ['Sim', 'Não', 'Não sabe']

function calculateAge(birthDate: string): number | null {
  if (!birthDate) return null
  const birth = new Date(birthDate + 'T00:00:00')
  if (Number.isNaN(birth.getTime())) return null

  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const hasHadBirthdayThisYear =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate())
  if (!hasHadBirthdayThisYear) age -= 1

  return age >= 0 ? age : null
}

function getLocalDateInputValue(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function formatDate(iso: string): string {
  if (!iso) return 'Não informado'
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return 'Não informado'
  return d.toLocaleDateString('pt-BR')
}

export default function PatientForm() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [whatsAppFallbackUrl, setWhatsAppFallbackUrl] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.replace('/acesso')
        setCheckingSession(false)
        return
      }

      setUser(currentUser)
      void getDoc(doc(db, 'admins', currentUser.uid))
        .then((adminDoc) => setIsAdmin(adminDoc.exists() && adminDoc.data().enabled === true))
        .catch((error) => console.error('Não foi possível verificar perfil administrativo:', error))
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

  const [treatment, setTreatment] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [lastTreatmentCompleted, setLastTreatmentCompleted] = useState('')
  const [medicalTreatment, setMedicalTreatment] = useState('')
  const [medication, setMedication] = useState('')
  const [diabetic, setDiabetic] = useState('')
  const [cardiopath, setCardiopath] = useState('')
  const [hypertensive, setHypertensive] = useState('')
  const [hemorrhageHistory, setHemorrhageHistory] = useState('')
  const [infectiousDisease, setInfectiousDisease] = useState('')
  const [medicationAllergy, setMedicationAllergy] = useState('')
  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || saving) return

    const formElement = event.currentTarget
    if (!formElement.reportValidity()) return

    const form = new FormData(formElement)
    const values = Object.fromEntries(form.entries()) as Record<string, FormDataEntryValue>
    const value = (key: string) => String(values[key] ?? '').trim()

    let rawPhone = value('phone').replace(/\D/g, '')
    if (rawPhone.length === 12 && rawPhone.startsWith('0')) rawPhone = rawPhone.slice(1)
    const patientPhone = rawPhone.length === 10 || rawPhone.length === 11 ? `55${rawPhone}` : rawPhone
    if (patientPhone.length < 12 || patientPhone.length > 15) {
      setFormFeedback({ type: 'error', message: 'Informe um telefone válido do paciente, com DDD.' })
      formElement.querySelector<HTMLInputElement>('input[name="phone"]')?.focus()
      return
    }

    const appointmentDate = value('appointmentDate')
    const appointmentTime = value('appointmentTime')
    const dateLabel = new Date(`${appointmentDate}T00:00:00`).toLocaleDateString('pt-BR')
    const whatsappMessage = [
      `Olá, ${value('name')}!`,
      '',
      'Seu pré-atendimento na Dentiscan foi registrado.',
      `Procedimento: ${value('treatment')}`,
      `Data agendada: ${dateLabel}`,
      `Horário: ${appointmentTime}`,
      '',
      'Em caso de necessidade de alteração, entre em contato com a clínica/profissional responsável.',
    ].join('\n')
    const whatsappUrl = `https://wa.me/${patientPhone}?text=${encodeURIComponent(whatsappMessage)}`
    // Abre uma aba durante o gesto do usuário para evitar bloqueio do navegador após a gravação assíncrona.
    const whatsappWindow = window.open('about:blank', '_blank')

    setSaving(true)
    setFormFeedback(null)
    setWhatsAppFallbackUrl('')

    try {
      await addDoc(collection(db, 'users', user.uid, 'patientIntakes'), {
        ownerUid: user.uid,
        ownerEmail: user.email ?? null,
        patient: {
          name: value('name'),
          email: value('email'),
          phone: value('phone'),
          address: value('address'),
          birthDate: value('birthDate'),
        },
        treatment: value('treatment'),
        appointment: { date: appointmentDate, time: appointmentTime, status: 'scheduled' },
        clinicalHistory: {
          chiefComplaint: value('chiefComplaint'),
          lastTreatment: value('lastTreatment'),
          lastTreatmentCompleted: value('lastTreatmentCompleted'),
          medicalTreatment: value('medicalTreatment'),
          medication: value('medication'),
          medicationUsed: value('medicationUsed'),
          diabetic: value('diabetic'),
          cardiopath: value('cardiopath'),
          hypertensive: value('hypertensive'),
          hemorrhageHistory: value('hemorrhageHistory'),
          infectiousDisease: value('infectiousDisease'),
          infectiousDiseaseDetails: value('infectiousDiseaseDetails'),
          medicationAllergy: value('medicationAllergy'),
          medicationAllergyReaction: value('medicationAllergyReaction'),
        },
        consentAccepted: form.get('consent') === 'on',
        consentAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      if (whatsappWindow) {
        whatsappWindow.location.href = whatsappUrl
        setFormFeedback({ type: 'success', message: 'Ficha salva. A confirmação foi preparada no WhatsApp do paciente; revise e toque em Enviar na conversa.' })
      } else {
        setWhatsAppFallbackUrl(whatsappUrl)
        setFormFeedback({ type: 'success', message: 'Ficha salva. O navegador bloqueou a abertura automática do WhatsApp; use o link abaixo para enviar a confirmação.' })
      }
    } catch (error) {
      whatsappWindow?.close()
      console.error('Erro ao salvar ficha de pré-atendimento:', error)
      setFormFeedback({ type: 'error', message: 'Não foi possível salvar a ficha. Verifique sua conexão e as regras do Firestore.' })
    } finally {
      setSaving(false)
    }
  }

  if (checkingSession || !user) {
    return <main className="dashboard-loading" aria-live="polite">Verificando sessão…</main>
  }

  return (
    <main className="dashboard-shell patient-dashboard-shell">
      <aside className="dashboard-sidebar patient-dashboard-sidebar">
        <Link href="/dashboard" className="dashboard-brand" aria-label="Dentiscan — início do painel">
          <span className="dashboard-brand-mark">D</span>
          <span>Dentiscan</span>
        </Link>

        <div className="dashboard-sidebar-label">MENU PRINCIPAL</div>
        <nav className="dashboard-nav" aria-label="Navegação principal">
          <Link href="/dashboard" className="dashboard-nav-item">
            <span aria-hidden="true">⌂</span> Início
          </Link>
          <Link href="/atendimento" className="dashboard-nav-item active" aria-current="page">
            <span aria-hidden="true">＋</span> Pré-atendimento
          </Link>
          <Link href="/dashboard/pacientes" className="dashboard-nav-item">
            <span aria-hidden="true">♧</span> Pacientes
          </Link>
          <Link href="/dashboard/assinatura" className="dashboard-nav-item">
            <span aria-hidden="true">◈</span> Assinatura
          </Link>
          {isAdmin && (
            <Link href="/dashboard/admin/assinaturas" className="dashboard-nav-item">
              <span aria-hidden="true">⚙</span> Administração
            </Link>
          )}
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-user">
            <span className="dashboard-avatar">
              {(user.displayName || user.email || 'D').charAt(0).toUpperCase()}
            </span>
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

      <section className="dashboard-main patient-dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <p className="dashboard-eyebrow">ÁREA PROFISSIONAL</p>
            <h1>Pré-atendimento</h1>
          </div>
          <div className="patient-topbar-actions">
            <span className="dashboard-session"><i /> Sessão ativa</span>
          </div>
        </header>

        <div className="patient-dashboard-heading">
          <div>
            <p className="dashboard-welcome-kicker">DENTISCAN / INTAKE</p>
            <h2>Cadastro de pré-atendimento</h2>
            <p>Organize as informações iniciais e o histórico clínico antes da consulta.</p>
          </div>
        </div>

        <section className="patient-section patient-dashboard-section">
          <div className="patient-dashboard-wrap">
          <div className="patient-card">
            <div className="form-heading">
              <div>
                <span className="kicker">01 — DADOS INICIAIS</span>
                <h2>Informações do paciente</h2>
              </div>
              <span className="required-note">* campos obrigatórios</span>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-grid">
                <label className="field field-full">
                  <span>Tipo de tratamento *</span>
                  <select
                    name="treatment"
                    value={treatment}
                    onChange={(event) => setTreatment(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {TREATMENTS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Nome completo *</span>
                  <input name="name" type="text" autoComplete="name" placeholder="Seu nome completo" required />
                </label>

                <label className="field">
                  <span>Data de nascimento *</span>
                  <input
                    name="birthDate"
                    type="date"
                    autoComplete="bday"
                    max={new Date().toISOString().split('T')[0]}
                    value={birthDate}
                    onChange={(event) => setBirthDate(event.target.value)}
                    required
                  />
                  {birthDate && calculateAge(birthDate) !== null && (
                    <span className="field-hint">{calculateAge(birthDate)} anos</span>
                  )}
                </label>

                <label className="field">
                  <span>E-mail *</span>
                  <input name="email" type="email" autoComplete="email" placeholder="voce@email.com" required />
                </label>

                <label className="field">
                  <span>Número de telefone *</span>
                  <input name="phone" type="tel" autoComplete="tel" placeholder="(00) 00000-0000" required />
                </label>

                <label className="field field-full">
                  <span>Endereço *</span>
                  <input
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="Rua, número, bairro, cidade e estado"
                    required
                  />
                </label>
              </div>

              <div className="form-divider" />

              <div className="form-heading form-heading-small">
                <div>
                  <span className="kicker">02 — AGENDAMENTO</span>
                  <h2>Data e horário do procedimento</h2>
                </div>
              </div>

              <div className="form-grid">
                <label className="field">
                  <span>Data disponível *</span>
                  <input name="appointmentDate" type="date" min={getLocalDateInputValue()} required />
                </label>
                <label className="field">
                  <span>Horário disponível *</span>
                  <input name="appointmentTime" type="time" required />
                </label>
                <p className="field-hint field-full">Selecione uma data e um horário previamente disponíveis na agenda do profissional.</p>
              </div>

              <div className="form-divider" />

              <div className="form-heading form-heading-small">
                <div>
                  <span className="kicker">03 — HISTÓRICO CLÍNICO</span>
                  <h2>Informações clínicas</h2>
                </div>
              </div>

              <div className="form-grid">
                <label className="field field-full">
                  <span>Queixa principal *</span>
                  <textarea
                    name="chiefComplaint"
                    rows={3}
                    placeholder="Descreva o motivo principal da consulta / o que está sentindo."
                    required
                  />
                </label>

                <label className="field field-full">
                  <span>Último atendimento odontológico *</span>
                  <input
                    name="lastTreatment"
                    type="text"
                    placeholder="Ex.: Limpeza em março/2025, extração em 2023, etc."
                    required
                  />
                </label>

                <label className="field">
                  <span>Último atendimento foi concluído? *</span>
                  <select
                    name="lastTreatmentCompleted"
                    value={lastTreatmentCompleted}
                    onChange={(event) => setLastTreatmentCompleted(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    <option value="Sim">Sim</option>
                    <option value="Não">Não</option>
                  </select>
                </label>

                <label className="field">
                  <span>Está em tratamento médico? *</span>
                  <select
                    name="medicalTreatment"
                    value={medicalTreatment}
                    onChange={(event) => setMedicalTreatment(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Toma algum medicamento? *</span>
                  <select
                    name="medication"
                    value={medication}
                    onChange={(event) => setMedication(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                {medication === 'Sim' && (
                  <label className="field field-full">
                    <span>Medicamento utilizado *</span>
                    <input
                      name="medicationUsed"
                      type="text"
                      placeholder="Informe o(s) medicamento(s) e a dosagem, se souber."
                      required
                    />
                  </label>
                )}

                <label className="field">
                  <span>É diabético? *</span>
                  <select
                    name="diabetic"
                    value={diabetic}
                    onChange={(event) => setDiabetic(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>É cardiopata? *</span>
                  <select
                    name="cardiopath"
                    value={cardiopath}
                    onChange={(event) => setCardiopath(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>É hipertenso? *</span>
                  <select
                    name="hypertensive"
                    value={hypertensive}
                    onChange={(event) => setHypertensive(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Histórico de hemorragia? *</span>
                  <select
                    name="hemorrhageHistory"
                    value={hemorrhageHistory}
                    onChange={(event) => setHemorrhageHistory(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Portador de doença infecto contagiosa? *</span>
                  <select
                    name="infectiousDisease"
                    value={infectiousDisease}
                    onChange={(event) => setInfectiousDisease(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                {infectiousDisease === 'Sim' && (
                  <label className="field field-full">
                    <span>Qual doença infecto contagiosa? *</span>
                    <input
                      name="infectiousDiseaseDetails"
                      type="text"
                      placeholder="Informe a(s) doença(s)."
                      required
                    />
                  </label>
                )}

                <label className="field">
                  <span>Possui alergia a algum medicamento? *</span>
                  <select
                    name="medicationAllergy"
                    value={medicationAllergy}
                    onChange={(event) => setMedicationAllergy(event.target.value)}
                    required
                  >
                    <option value="">Selecione uma opção</option>
                    {YES_NO_UNKNOWN.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                {medicationAllergy === 'Sim' && (
                  <label className="field field-full">
                    <span>Qual reação apresentou ao(s) medicamento(s)? *</span>
                    <input
                      name="medicationAllergyReaction"
                      type="text"
                      placeholder="Ex.: coceira, inchaço, falta de ar, etc."
                      required
                    />
                  </label>
                )}
              </div>

              <div className="privacy-box">
                <span className="privacy-icon" aria-hidden="true">i</span>
                <p>
                  <strong>Privacidade:</strong> as informações clínicas são dados
                  pessoais sensíveis. Ao salvar, a ficha será armazenada no Firestore
                  vinculada à sua conta, com regras de acesso restritas ao usuário
                  autenticado. Ao enviar pelo WhatsApp, os dados serão compartilhados
                  com o número informado pelo paciente. Use somente informações
                  necessárias para o pré-atendimento.
                </p>
              </div>

              <label className="consent">
                <input name="consent" type="checkbox" required />
                <span>
                  Confirmo que li o aviso de privacidade e autorizo o uso dessas
                  informações para contato e organização do pré-atendimento. *
                </span>
              </label>

              {formFeedback && (
                <p className={`patient-form-feedback ${formFeedback.type}`} role="status" aria-live="polite">
                  {formFeedback.message}
                </p>
              )}
              {whatsAppFallbackUrl && (
                <p className="patient-form-whatsapp-fallback">
                  <a href={whatsAppFallbackUrl} target="_blank" rel="noopener noreferrer">Abrir confirmação no WhatsApp</a>
                </p>
              )}

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando ficha…' : 'Salvar dados'}
                  <span aria-hidden="true">✓</span>
                </button>
                <p>
                  A ficha e o agendamento serão salvos na sua conta. Após salvar, a confirmação será preparada no WhatsApp informado pelo paciente.
                </p>
              </div>
            </form>
          </div>
        </div>
      </section>
    </section>
  </main>
  )
}

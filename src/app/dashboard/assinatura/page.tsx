'use client'
import { DashboardLayout } from '@/components/dashboard-layout'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'

type SubscriptionStatus = 'pending_payment' | 'active' | 'past_due' | 'canceled' | 'expired'
type PaymentMethod = 'credit_card' | 'pix'
type SubscriptionProvider = 'pagbank_recurring_link' | 'pagbank_pix_link'

type SubscriptionRecord = {
  uid: string
  planId: 'monthly'
  provider: SubscriptionProvider
  paymentMethod?: PaymentMethod
  status: SubscriptionStatus
  amountCents: number
  createdAt?: Timestamp
  currentPeriodEnd?: Timestamp
  adminNote?: string
}

const RECURRING_CARD_URL = (process.env.NEXT_PUBLIC_PAGBANK_RECURRING_URL ?? '').trim()
// Destinatário exclusivo dos comprovantes de assinatura (formato internacional, sem +).
const WHATSAPP_NUMBER = '5586981353413'
// Valor fixo do QR Code fornecido para este plano. O Firestore valida o mesmo valor.
const PRICE_CENTS = 2990

function formatPrice(cents: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

function statusLabel(status: SubscriptionStatus) {
  const labels: Record<SubscriptionStatus, string> = {
    pending_payment: 'Aguardando confirmação',
    active: 'Assinatura ativa',
    past_due: 'Pagamento pendente',
    canceled: 'Assinatura cancelada',
    expired: 'Assinatura expirada',
  }
  return labels[status]
}

export default function SubscriptionPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit_card')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [readError, setReadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [receiptFallback, setReceiptFallback] = useState(false)

  const whatsappReady = /^55\d{10,11}$/.test(WHATSAPP_NUMBER)
  const configurationReady = paymentMethod === 'pix'
    ? whatsappReady
    : /^https:\/\//i.test(RECURRING_CARD_URL)
  const canStart = configurationReady && !readError && (!subscription
    || ['pending_payment', 'canceled', 'expired', 'past_due'].includes(subscription.status))
  const receiptUrl = user && whatsappReady
    ? 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(
        [
          'Olá! Segue o comprovante do Pix de ' + formatPrice(PRICE_CENTS) + ' da assinatura Dentiscan.',
          '',
          'Nome: ' + (user.displayName?.trim() || 'Não informado'),
          'E-mail: ' + (user.email?.trim() || 'Não informado'),
          '',
          'Solicito a confirmação do pagamento e a liberação do acesso.',
        ].join('\n'))
    : ''

  useEffect(() => {
    let unsubscribeSubscription: (() => void) | undefined
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubscribeSubscription?.()
      setUser(currentUser)
      setSubscription(null)
      setReadError(false)
      setError('')
      setReceiptFallback(false)
      if (!currentUser) {
        setLoading(false)
        router.replace('/acesso')
        return
      }

      setLoading(true)
      unsubscribeSubscription = onSnapshot(
        doc(db, 'subscriptions', currentUser.uid),
        (snapshot) => {
          const record = snapshot.exists() ? snapshot.data() as SubscriptionRecord : null
          setSubscription(record)
          setLoading(false)
        },
        (snapshotError) => {
          console.error('Falha ao consultar assinatura:', snapshotError)
          setReadError(true)
          setError('Não foi possível consultar sua assinatura. Verifique a conexão e as regras do Firestore.')
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeSubscription?.()
    }
  }, [router, retry])

  const currentPeriodEnd = useMemo(() => {
    if (!subscription?.currentPeriodEnd) return null
    return subscription.currentPeriodEnd.toDate().toLocaleDateString('pt-BR')
  }, [subscription])

  async function startSubscription() {
    if (!user || !canStart || submitting) return
    // Abre a conversa durante o clique para evitar bloqueio de pop-up.
    const receiptWindow = paymentMethod === 'pix' ? window.open('about:blank', '_blank') : null
    if (receiptWindow) receiptWindow.opener = null
    setSubmitting(true)
    setError('')
    setReceiptFallback(false)

    const provider: SubscriptionProvider = paymentMethod === 'pix'
      ? 'pagbank_pix_link'
      : 'pagbank_recurring_link'

    try {
      const subscriptionRef = doc(db, 'subscriptions', user.uid)
      // A transação evita sobrescrever uma assinatura ativada em outra sessão.
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(subscriptionRef)
        if (!snapshot.exists()) {
          transaction.set(subscriptionRef, {
            uid: user.uid,
            email: user.email ?? '',
            planId: 'monthly',
            provider,
            paymentMethod,
            status: 'pending_payment',
            amountCents: PRICE_CENTS,
            createdAt: serverTimestamp(),
          })
        } else {
          if (!['pending_payment', 'canceled', 'expired', 'past_due'].includes(snapshot.data().status)) {
            throw new Error('O status atual não permite uma nova contratação.')
          }
          transaction.update(subscriptionRef, {
            provider,
            paymentMethod,
            status: 'pending_payment',
            amountCents: PRICE_CENTS,
            updatedAt: serverTimestamp(),
          })
        }
      })

      if (paymentMethod === 'pix') {
        if (receiptWindow && !receiptWindow.closed) receiptWindow.location.href = receiptUrl
        else window.location.assign(receiptUrl)
      } else {
        window.location.assign(RECURRING_CARD_URL)
      }
    } catch (startError) {
      receiptWindow?.close()
      console.error('Não foi possível registrar a solicitação de assinatura:', startError)
      setError('Não foi possível registrar a solicitação. Verifique a conexão e as regras do Firestore e tente novamente.')
      if (paymentMethod === 'pix') setReceiptFallback(true)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <main className="subscription-loading">Carregando informações da assinatura…</main>
  if (!user) return <main className="subscription-loading">Redirecionando para o acesso…</main>

  return (
    <DashboardLayout user={user} title="Assinatura">
      <div className="subscription-container">
        

        <div className="dashboard-description"><p>Escolha como deseja pagar seu plano mensal.</p></div>

        <section className="subscription-plan-card">
          <div className="subscription-plan-topline">
            <span className="subscription-plan-tag">PLANO MENSAL</span>
            {subscription && <span className={`subscription-status status-${subscription.status}`}>{statusLabel(subscription.status)}</span>}
          </div>
          <h2>Dentiscan Profissional</h2>
          <p className="subscription-price">
            {PRICE_CENTS > 0 ? formatPrice(PRICE_CENTS) : 'Preço não configurado'}
            <span>/ mês</span>
          </p>
          <p className="subscription-description">Acesso às ferramentas profissionais do Dentiscan durante o período contratado.</p>

          {subscription?.status === 'active' && (
            <div className="subscription-feedback success">
              Sua assinatura está ativa. {currentPeriodEnd ? `Período atual até ${currentPeriodEnd}.` : 'Seu acesso está liberado.'}
            </div>
          )}
          {subscription?.status === 'pending_payment' && (
            <div className="subscription-feedback info">
              Sua solicitação está pendente. Você pode continuar com o método selecionado ou escolher outra forma de pagamento. O acesso será liberado após a conferência do pagamento.
            </div>
          )}
          {subscription?.status === 'past_due' && (
            <div className="subscription-feedback warning">Existe uma pendência na assinatura. Escolha uma forma de pagamento para regularizar o período.</div>
          )}
          {subscription?.status === 'canceled' && (
            <div className="subscription-feedback warning">Sua assinatura está cancelada. Você pode iniciar uma nova contratação.</div>
          )}
          {subscription?.status === 'expired' && (
            <div className="subscription-feedback warning">O período da sua assinatura terminou. Você pode contratar novamente.</div>
          )}

          {subscription?.status !== 'active' && (
            <div className="subscription-payment-options" aria-label="Forma de pagamento">
              <button
                type="button"
                className={`subscription-payment-option ${paymentMethod === 'credit_card' ? 'selected' : ''}`}
                aria-pressed={paymentMethod === 'credit_card'}
                disabled={submitting}
                onClick={() => { setPaymentMethod('credit_card'); setReceiptFallback(false); if (!readError) setError('') }}
              >
                <span className="subscription-payment-icon" aria-hidden="true">▰</span>
                <span><strong>Cartão de crédito</strong><small>Cobrança recorrente mensal</small></span>
                <span className="subscription-payment-radio" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`subscription-payment-option ${paymentMethod === 'pix' ? 'selected' : ''}`}
                aria-pressed={paymentMethod === 'pix'}
                disabled={submitting}
                onClick={() => { setPaymentMethod('pix'); setReceiptFallback(false); if (!readError) setError('') }}
              >
                <span className="subscription-payment-icon pix-icon" aria-hidden="true">▦</span>
                <span><strong>Pix</strong><small>Pagamento mensal manual</small></span>
                <span className="subscription-payment-radio" aria-hidden="true" />
              </button>
            </div>
          )}

          {paymentMethod === 'pix' && !readError && subscription?.status !== 'active' && (
            <div className="subscription-feedback info">
              Escaneie o QR Code no aplicativo do seu banco, confira o destinatário e o valor de R$ 29,90. Depois, envie o comprovante pelo WhatsApp. A renovação não é automática.
            </div>
          )}
          {paymentMethod === 'credit_card' && subscription?.status !== 'active' && (
            <div className="subscription-feedback info">
              O cartão utiliza o link recorrente do PagBank. As cobranças futuras seguem a recorrência configurada no painel PagBank.
            </div>
          )}

          {!configurationReady && subscription?.status !== 'active' && (
            <div className="subscription-feedback warning">
              {paymentMethod === 'pix'
                ? 'Número de WhatsApp de comprovantes inválido. Entre em contato com o suporte.'
                : 'Link de cartão ausente ou inválido. Confira NEXT_PUBLIC_PAGBANK_RECURRING_URL.'}
            </div>
          )}

          {paymentMethod === 'pix' && !readError && subscription?.status !== 'active' && (
            <div className="subscription-pix-panel">
              <strong>Pagamento via Pix — R$ 29,90</strong>
              {/* Imagem original fornecida pelo administrador, sem alteração do QR Code. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/pix-dentiscan.webp" alt="QR Code Pix para mensalidade Dentiscan de R$ 29,90" width={217} height={213} />
              <button className="subscription-primary-button subscription-whatsapp-button" type="button" onClick={() => void startSubscription()} disabled={!canStart || submitting}>
                {submitting ? 'Registrando solicitação…' : 'Enviar comprovante pelo WhatsApp'}
              </button>
              <small>Após abrir a conversa, anexe o comprovante manualmente. A ativação depende da conferência do pagamento.</small>
            </div>
          )}
          {error && <div className="subscription-feedback error" role="alert">{error}</div>}
          {readError && (
            <button className="subscription-primary-button" type="button" onClick={() => { setLoading(true); setRetry(n => n + 1) }}>
              Tentar consultar assinatura novamente
            </button>
          )}
          {(receiptFallback || readError) && paymentMethod === 'pix' && receiptUrl && (
            <div className="subscription-feedback warning">
              Já efetuou o Pix? <a href={receiptUrl} target="_blank" rel="noopener noreferrer">Envie o comprovante ao suporte pelo WhatsApp</a>.
              A solicitação ainda não foi confirmada no sistema.
            </div>
          )}

          {paymentMethod === 'credit_card' && !readError && subscription?.status !== 'active' && (
            <button className="subscription-primary-button" type="button" onClick={() => void startSubscription()} disabled={!canStart || submitting}>
              {submitting ? 'Preparando pagamento…' : 'Continuar com cartão'}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          )}
        </section>
      </div>
    </DashboardLayout>
  )
}

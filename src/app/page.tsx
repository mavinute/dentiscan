import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import DentiscanPreview from '@/components/dentiscan-preview'
import Articles from '@/components/articles'
import styles from '@/components/dentiscan-home.module.css'

export const metadata: Metadata = {
  title: 'Dentiscan | Gestão e documentação odontológica',
  description: 'Conheça o Dentiscan: agenda, prontuário clínico, odontograma, periograma e radiologia digital em uma plataforma web para profissionais de odontologia.',
}

const features = [
  { icon: '▦', title: 'Agenda e pré-atendimento', description: 'Cadastre a ficha inicial, acompanhe os horários e prepare confirmações pelo WhatsApp.' },
  { icon: '≡', title: 'Prontuário clínico', description: 'Reúna anamnese, exame clínico, plano de tratamento e evolução em uma ficha do atendimento.' },
  { icon: '◇', title: 'Odontograma digital', description: 'Registre condições gerais e superfícies dos 32 elementos permanentes na numeração FDI.' },
  { icon: '▥', title: 'Periograma', description: 'Documente a sondagem em seis sítios por dente e acompanhe os registros periodontais.' },
  { icon: '▣', title: 'Radiologia Digital', description: 'Visualize radiografias com brilho, contraste, zoom e inversão, registrando seus achados manualmente.' },
  { icon: '↗', title: 'Laudos radiográficos', description: 'Prepare o laudo profissional, imprima ou salve em PDF e compartilhe pelo WhatsApp com anexação manual.' },
]

export default function HomePage() {
  const year = new Date().getFullYear()
  return (
    <div className={styles.home}>
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Navegação principal">
          <Link href="/" className={styles.brand}><Image src="/logo-transparent.png" alt="" width={36} height={36} priority/><span>Dentiscan</span></Link>
          <div className={styles.navLinks}><a href="#recursos">Recursos</a><a href="#demonstracao">Demonstração</a><a href="#artigos">Artigos</a><Link href="/sobre-mim">Sobre</Link></div>
          <Link href="/acesso" className={styles.navCTA}>Área profissional <span aria-hidden="true">↗</span></Link>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={styles.container + ' ' + styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}><span/> Plataforma digital para odontologia</p>
              <h1>Sua rotina clínica.<br/><em>Mais conectada.</em></h1>
              <p className={styles.lead}>Organize atendimentos, registre informações clínicas e visualize radiografias em uma única plataforma, desenvolvida para profissionais de odontologia.</p>
              <div className={styles.actions}>
                <Link href="/acesso" className={styles.primary}>Criar meu cadastro <span aria-hidden="true">↗</span></Link>
                <a href="#demonstracao" className={styles.secondary}>Explorar demonstração <span aria-hidden="true">↓</span></a>
              </div>
              <div className={styles.quickFacts}><span>✓ Acesso pelo navegador</span><span>✓ Interface responsiva</span></div>
            </div>
            <DentiscanPreview/>
          </div>
        </section>

        <section className={styles.resources} id="recursos">
          <div className={styles.container}>
            <div className={styles.sectionHeading}><h2>Ferramentas que acompanham<br className={styles.desktopBreak}/> cada etapa do atendimento.</h2><p>Da primeira consulta à documentação radiográfica, conheça o que você pode fazer com o Dentiscan.</p></div>
            <div className={styles.featureGrid}>{features.map(f=><article key={f.title} className={styles.feature}><span className={styles.featureIcon} aria-hidden="true">{f.icon}</span><h3>{f.title}</h3><p>{f.description}</p></article>)}</div>
          </div>
        </section>

        <section className={styles.workflow}>
          <div className={styles.container + ' ' + styles.workflowGrid}>
            <div><h2>Do agendamento<br/> ao acompanhamento.</h2><p>Um fluxo de trabalho integrado, com o registro clínico sob responsabilidade do profissional.</p><Link href="/acesso" className={styles.lightButton}>Conhecer a área profissional ↗</Link></div>
            <ol className={styles.steps}>
              <li><span>1</span><div><h3>Cadastre o atendimento</h3><p>Registre dados iniciais, informações de saúde e horário da consulta.</p></div></li>
              <li><span>2</span><div><h3>Documente a consulta</h3><p>Preencha a ficha clínica, o odontograma e o periograma.</p></div></li>
              <li><span>3</span><div><h3>Registre os exames</h3><p>Visualize radiografias, registre achados e prepare o laudo.</p></div></li>
            </ol>
          </div>
        </section>
        <section className={styles.about} id="sobre">
          <div className={styles.container + ' ' + styles.aboutGrid}>
            <Image src="/foto2.png" alt="Matheus Vinute Ribeiro, idealizador do Dentiscan" width={454} height={484} className={styles.authorImage}/>
            <div><h2>Odontologia e tecnologia, na mesma direção.</h2><p>O Dentiscan nasceu da união entre os conhecimentos de Matheus Vinute Ribeiro, formado em Computação, desenvolvedor Full Stack e acadêmico de Odontologia. Seu objetivo é tornar a organização clínica e a documentação dos atendimentos mais práticas.</p><Link href="/sobre-mim" className={styles.textLink}>Conheça a trajetória do idealizador →</Link></div>
          </div>
        </section>
        <div className={styles.articles}><Articles/></div>
        <section className={styles.finalCTA}>
          <div className={styles.container}><h2>Conheça o Dentiscan na prática.</h2><p>Crie seu perfil profissional e consulte o plano e as formas de pagamento na área de assinatura.</p><Link href="/acesso" className={styles.lightButton}>Acessar Dentiscan ↗</Link></div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.container + ' ' + styles.footerGrid}><div><Link href="/" className={styles.footerBrand}><Image src="/logo-transparent.png" alt="" width={30} height={30}/> Dentiscan</Link><p>Gestão e documentação odontológica.</p></div><div className={styles.footerLinks}><a href="#recursos">Recursos</a><a href="#demonstracao">Demonstração</a><Link href="/sobre-mim">Sobre</Link><a href="https://www.instagram.com/dentiscan__" target="_blank" rel="noopener noreferrer">Instagram ↗</a></div></div>
        <div className={styles.container + ' ' + styles.copyright}>© {year} Dentiscan. Todos os direitos reservados.</div>
      </footer>
    </div>
  )
}

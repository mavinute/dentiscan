'use client'

import { useState } from 'react'
import Image from 'next/image'
import styles from './dentiscan-home.module.css'

const modules = [
  { id: 'agenda', label: 'Agenda', icon: '▦', description: 'Organize o dia e acompanhe a situação de cada atendimento.' },
  { id: 'ficha', label: 'Prontuário', icon: '≡', description: 'Registre anamnese, exame clínico, diagnóstico e evolução.' },
  { id: 'odonto', label: 'Odontograma', icon: '◇', description: 'Selecione um elemento para conhecer o registro de condições dentárias.' },
  { id: 'perio', label: 'Periograma', icon: '▥', description: 'Visualize a organização das medidas periodontais em seis sítios por dente.' },
  { id: 'radio', label: 'Radiologia', icon: '▣', description: 'Conheça o ambiente de visualização, ajustes de imagem e laudo profissional.' },
] as const
type ModuleId = typeof modules[number]['id']
const upper = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28]
const lower = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]
const samples = [
  { hour: '08:30', name: 'Paciente A', type: 'Avaliação odontológica', status: 'Agendado', initials: 'A' },
  { hour: '10:00', name: 'Paciente B', type: 'Restauração dentária', status: 'Concluído', initials: 'B' },
  { hour: '14:00', name: 'Paciente C', type: 'Radiologia odontológica', status: 'Agendado', initials: 'C' },
]

export default function DentiscanPreview() {
  const [selected, setSelected] = useState<ModuleId>('agenda')
  const [tooth, setTooth] = useState(16)
  const current = modules.find(m => m.id === selected)!
  return (
    <div className={styles.previewWrap} id="demonstracao">
      <div className={styles.previewLabel}>
        <span><i /> Demonstração interativa</span>
        <span>Dados fictícios</span>
      </div>
      <div className={styles.preview}>
        <div className={styles.appBar}>
          <div className={styles.appBrand}><Image src="/logo-transparent.png" alt="" width={22} height={22}/> Dentiscan</div>
          <span className={styles.demoBadge}>Área profissional</span>
        </div>
        <div className={styles.appBody}>
          <div className={styles.previewNav} aria-label="Escolha a ferramenta para visualizar">
            {modules.map(m => <button key={m.id} type="button" aria-pressed={selected === m.id} onClick={() => setSelected(m.id)}><span aria-hidden="true">{m.icon}</span>{m.label}</button>)}
          </div>
          <div className={styles.previewContent} aria-live="polite">
            <div className={styles.previewHeading}><div><h2>{current.label === 'Agenda' ? 'Agenda de atendimentos' : current.label}</h2><p>{selected === 'agenda' ? 'Exemplo de um dia na clínica' : 'Exemplo de atendimento'}</p></div></div>
            {selected === 'agenda' && <>
              <div className={styles.demoStats}>
                <div><small>Atendimentos</small><strong>03</strong></div>
                <div><small>Agendados</small><strong>02</strong></div>
                <div><small>Concluídos</small><strong>01</strong></div>
              </div>
              <div className={styles.appointments}>
                {samples.map(p => <div className={styles.appointment} key={p.hour}>
                  <time>{p.hour}</time><span className={styles.patientAvatar}>{p.initials}</span><div><strong>{p.name}</strong><small>{p.type}</small></div><span className={styles.status} data-complete={p.status === 'Concluído'}>{p.status}</span>
                </div>)}
              </div>
            </>}
            {selected === 'ficha' && <div className={styles.chartDemo}><div className={styles.recordPerson}><span className={styles.patientAvatar}>A</span><div><strong>Paciente A</strong><small>Consulta de avaliação</small></div></div>{[['Queixa principal','Avaliação odontológica de rotina'],['Anamnese complementar','Histórico a ser preenchido pelo profissional'],['Plano de tratamento','Registro da conduta clínica']].map(([a,b])=><div className={styles.recordField} key={a}><small>{a}</small><span>{b}</span></div>)}</div>}
            {selected === 'odonto' && <div className={styles.chartDemo}>
              <div className={styles.toothChart} aria-label="Selecione um elemento dentário">
                {[upper,lower].map((row,i)=><div key={i} className={styles.toothRow}>{row.map(n=><button type="button" aria-pressed={n===tooth} aria-label={'Elemento '+n} key={n} onClick={()=>setTooth(n)}><i aria-hidden="true"/><span>{n}</span></button>)}</div>)}
              </div>
              <div className={styles.recordField}><small>Elemento FDI selecionado</small><strong>{tooth} — exemplo de ficha individual</strong><span>Condições gerais e superfícies dentárias</span></div>
            </div>}
            {selected === 'perio' && <div className={styles.chartDemo}><div className={styles.recordPerson}><span>Elemento 16</span><small>Exemplo de preenchimento</small></div><div className={styles.perioScroll}><table className={styles.perioTable}><thead><tr><th>Medida</th>{['MV','V','DV','MP','P','DP'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{[['PS (mm)','2','2','3','2','3','2'],['REC (mm)','0','0','0','0','0','0'],['NIC (mm)','2','2','3','2','3','2'],['Sangramento','—','—','—','—','—','—']].map(r=><tr key={r[0]}>{r.map((v,i)=>i===0?<th key={i}>{v}</th>:<td key={i}>{v}</td>)}</tr>)}</tbody></table></div><small className={styles.demoNote}>Medidas meramente ilustrativas.</small></div>}
            {selected === 'radio' && <div className={styles.radioDemo}><div className={styles.radioViewport}><span className={styles.radioTarget} aria-hidden="true">↑</span><strong>Visualizador digital</strong><small>PNG ou JPEG · até 10 MB</small><small>Carregamento local na área profissional</small></div><div className={styles.radioDemoTools}>{['Brilho','Contraste','Zoom'].map(label=><div key={label}><span>{label}<b>100%</b></span><i /></div>)}<small>Inversão de tonalidades</small></div></div>}
          </div>
        </div>
        <div className={styles.previewFoot}>{current.description}</div>
      </div>
      <p className={styles.previewCaption}>Explore os módulos acima. Nenhum dado é enviado ou salvo nesta demonstração.</p>
    </div>
  )
}

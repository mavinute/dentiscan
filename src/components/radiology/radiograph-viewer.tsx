'use client'

import { useId, useRef, useState, type DragEvent } from 'react'
import './radiograph-viewer.css'

type Props = {
  file: File | null
  image: string
  ready: boolean
  disabled: boolean
  brightness: number
  contrast: number
  zoom: number
  invert: boolean
  onFile: (file: File) => void
  onLoad: () => void
  onError: () => void
  setBrightness: (value: number) => void
  setContrast: (value: number) => void
  setZoom: (value: number) => void
  setInvert: (value: boolean) => void
  onRestore: () => void
}

const MAX_BYTES = 10 * 1024 * 1024

export function validateRadiograph(file: Pick<File, 'type' | 'size'>) {
  if (!['image/png', 'image/jpeg'].includes(file.type)) return 'Selecione uma radiografia em PNG ou JPEG.'
  if (file.size === 0) return 'O arquivo está vazio.'
  if (file.size > MAX_BYTES) return 'A imagem deve ter até 10 MB.'
  return ''
}

export function RadiographViewer(p: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [validation, setValidation] = useState('')
  const [decoded, setDecoded] = useState<{ src: string; width: number; height: number } | null>(null)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const metadata = decoded?.src === p.image && p.ready ? decoded : null
  const failed = !!p.image && failedSrc === p.image
  const loading = !!p.file && !p.ready && !failed
  const status = failed ? 'Falha ao abrir imagem' : p.ready ? 'Imagem pronta' : loading ? 'Preparando imagem' : 'Aguardando arquivo'

  function choose(file?: File) {
    if (p.disabled || !file) return
    setDragging(false)
    const error = validateRadiograph(file)
    setValidation(error)
    if (error) return
    p.onFile(file)
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (p.disabled) return
    if (event.dataTransfer.files.length !== 1) {
      setValidation('Selecione apenas uma imagem por vez.')
      return
    }
    choose(event.dataTransfer.files[0])
  }

  return (
    <section className="rx-console" aria-label="Visualizador de radiografia">
      <header className="rx-console-header">
        <div className="rx-console-brand">
          <span className="rx-symbol" aria-hidden="true"><i/><i/><i/><i/></span>
          <div>
            <h2>Visualizador digital</h2>
            <p>Processamento local · interpretação profissional</p>
          </div>
        </div>
        <div className={`rx-status ${p.ready ? 'is-ready' : loading ? 'is-loading' : failed ? 'is-error' : ''}`} role="status">
          <span aria-hidden="true"/>{status}
        </div>
      </header>
      <div className="rx-console-body">
        <div className="rx-stage">
          <div className="rx-stage-top">
            <span>IMAGEM RADIOGRÁFICA</span>
            <span>{p.ready ? `${p.zoom}%` : '—'}</span>
          </div>
          <div
            className={`rx-viewport ${dragging ? 'is-dragging' : ''} ${p.ready ? 'is-ready' : ''}`}
            onDragOver={event => { event.preventDefault(); if (!p.disabled) setDragging(true) }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
            onDrop={drop}
            aria-busy={loading}
          >
            <div className="rx-corners" aria-hidden="true"><i/><i/><i/><i/></div>
            {p.image && !failed && (
              <div className="rx-image-scroll" key={`image-${p.image}`} hidden={!p.ready}>
                {/* Object URL local, sem serviços externos. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="Radiografia carregada pelo profissional"
                  onLoad={event => {
                    const { naturalWidth, naturalHeight } = event.currentTarget
                    setDecoded({ src: p.image, width: naturalWidth, height: naturalHeight })
                    p.onLoad()
                  }}
                  onError={() => { setFailedSrc(p.image); p.onError() }}
                  style={{ width: `${p.zoom}%`, filter: `brightness(${p.brightness}%) contrast(${p.contrast}%) invert(${p.invert ? 100 : 0}%)` }}
                />
              </div>
            )}
            {!p.ready && (
              <div className="rx-empty">
                <span className={`rx-upload-emblem ${loading ? 'is-processing' : ''}`} aria-hidden="true">
                  <span className="rx-upload-arrow">{loading ? '↻' : '↑'}</span>
                </span>
                <strong>{loading ? 'Abrindo a radiografia…' : failed ? 'Não foi possível abrir o arquivo' : 'Carregue uma radiografia'}</strong>
                <p>{loading ? 'Decodificando a imagem no navegador.' : failed ? 'Selecione uma imagem PNG ou JPEG válida.' : 'Arraste a imagem até aqui ou selecione um arquivo.'}</p>
                {!loading && <button type="button" className="rx-select" onClick={() => input.current?.click()} disabled={p.disabled}>Selecionar imagem</button>}
                <small>{loading ? 'Nenhuma imagem é enviada para análise externa.' : 'PNG ou JPEG · até 10 MB'}</small>
              </div>
            )}
            {loading && <div className="rx-loading-sweep" aria-hidden="true"/>}
            {p.ready && <div className="rx-ready-pulse" key={`pulse-${p.image}`} aria-hidden="true"/>}
          </div>
          <div className="rx-stage-bottom" aria-live="polite">
            <span className="rx-filename">{p.file?.name || 'Nenhum arquivo selecionado'}</span>
            <span>{metadata ? `${metadata.width} × ${metadata.height} px` : '—'}{p.file ? ` · ${(p.file.size / 1024 / 1024).toFixed(2)} MB` : ''}</span>
          </div>
        </div>
        <aside className="rx-controls">
          <div className="rx-controls-heading">
            <h3>Ajustes de imagem</h3>
            <button type="button" className="rx-restore" onClick={p.onRestore} disabled={!p.ready || p.disabled}>Restaurar</button>
          </div>
          <div className="rx-tool-list">
            {[{ label: 'Brilho', value: p.brightness, set: p.setBrightness, min: 30, max: 200 },
              { label: 'Contraste', value: p.contrast, set: p.setContrast, min: 30, max: 200 },
              { label: 'Zoom', value: p.zoom, set: p.setZoom, min: 50, max: 300 }].map(tool => (
              <label key={tool.label} className="rx-slider">
                <span>{tool.label}<output>{tool.value}%</output></span>
                <input type="range" min={tool.min} max={tool.max} value={tool.value} onChange={e => tool.set(Number(e.target.value))} disabled={!p.ready || p.disabled}/>
              </label>
            ))}
            <label className="rx-invert"><span>Inverter tonalidades</span><input type="checkbox" checked={p.invert} onChange={e => p.setInvert(e.target.checked)} disabled={!p.ready || p.disabled}/></label>
          </div>
          <div className="rx-file-actions">
            <input ref={input} id={id} type="file" className="rx-file-input" accept="image/png,image/jpeg" aria-label="Selecionar radiografia" disabled={p.disabled} tabIndex={-1} onChange={event => {
              choose(event.currentTarget.files?.[0])
              event.currentTarget.value = ''
            }}/>
            {(p.ready || loading) && <button className="rx-replace" type="button" onClick={() => input.current?.click()} disabled={p.disabled}>Trocar imagem</button>}
            {validation && <p className="rx-error" role="alert">{validation}</p>}
          </div>
          {/* <p className="rx-privacy">A imagem permanece no navegador. A animação é visual; não há detecção automática de lesões ou análise por IA.</p> */}
        </aside>
      </div>
    </section>
  )
}

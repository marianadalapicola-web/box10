import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLoad } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { diaHora } from '../lib/format'
import { Icon } from '../components/Icon'
import { Loading } from '../components/ui'
import type { Group, Match } from '../lib/types'

type Linha = { nome: string; p: number; j: number; v: number; sg: number; gp: number; forma: ('v' | 'e' | 'd')[] }

function classificacao(jogos: Match[]): Linha[] {
  const t = new Map<string, Linha>()
  const get = (n: string) => { const k = n.trim(); if (!t.has(k)) t.set(k, { nome: k, p: 0, j: 0, v: 0, sg: 0, gp: 0, forma: [] }); return t.get(k)! }
  jogos.forEach((m) => {
    const a = get(m.casa), b = get(m.fora)
    if (m.gols_casa == null || m.gols_fora == null) return
    a.j++; b.j++; a.gp += m.gols_casa; b.gp += m.gols_fora
    a.sg += m.gols_casa - m.gols_fora; b.sg += m.gols_fora - m.gols_casa
    if (m.gols_casa > m.gols_fora) { a.p += 3; a.v++; a.forma.push('v'); b.forma.push('d') } else if (m.gols_casa < m.gols_fora) { b.p += 3; b.v++; b.forma.push('v'); a.forma.push('d') } else { a.p++; b.p++; a.forma.push('e'); b.forma.push('e') }
  })
  return [...t.values()].sort((x, y) => y.p - x.p || y.v - x.v || y.sg - x.sg || y.gp - x.gp || x.nome.localeCompare(y.nome))
}

export default function Tabela() {
  const { id } = useParams()
  const nav = useNavigate()
  const [aba, setAba] = useState<'class' | 'jogos'>('class')
  const q = useLoad(async () => {
    const [g, m] = await Promise.all([
      supabase.from('groups').select('*').eq('id', id!).maybeSingle(),
      supabase.from('matches').select('*').eq('group_id', id!).order('inicio'),
    ])
    return { g: g.data as Group | null, jogos: (m.data || []) as Match[] }
  }, [id])
  if (q.loading || !q.data) return <Loading />
  const { g, jogos } = q.data
  const linhas = classificacao(jogos)
  const rodadaAtual = jogos.filter((j) => j.gols_casa == null).map((j) => j.rodada)[0] ?? jogos[jogos.length - 1]?.rodada ?? 1
  const daRodada = jogos.filter((j) => j.rodada === rodadaAtual)

  return (
    <div className="screen flush">
      <div className="dots" style={{ background: 'var(--lime)', color: 'var(--bg)', padding: 'calc(var(--sat) + 18px) 16px 18px', clipPath: 'polygon(0 0, 100% 0, 100% 82%, 90% 100%, 0 100%)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="between">
          <button className="icon-btn" style={{ background: 'var(--bg)', color: 'var(--lime)' }} aria-label="Voltar" onClick={() => nav(`/grupo/${id}`)}><Icon name="arrowLeft" size={18} stroke={2.4} /></button>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1 }}>{(g?.campeonato || g?.nome || '').toUpperCase()}</span>
        </div>
        <h1 className="display" style={{ fontSize: 46 }}>TABELA<br /><span style={{ color: 'var(--lime-dark)' }}>RODADA {rodadaAtual}</span></h1>
      </div>
      <div className="pad" style={{ paddingTop: 12 }}>
        <div style={{ height: 44, borderRadius: 22, background: 'var(--card)', padding: 3, display: 'flex', gap: 2 }}>
          {(['class', 'jogos'] as const).map((k) => (
            <button key={k} className="display" onClick={() => setAba(k)} style={{ flex: 1, border: 0, borderRadius: 19, fontSize: 16, cursor: 'pointer', background: aba === k ? 'var(--lime)' : 'transparent', color: aba === k ? 'var(--bg)' : 'var(--text)' }}>{k === 'class' ? 'CLASSIFICAÇÃO' : 'JOGOS'}</button>
          ))}
        </div>

        {aba === 'class' && (linhas.length ? (
          <div className="col" style={{ gap: 3 }}>
            <div className="table-row label" style={{ fontSize: 11 }}><span>#</span><span>TIME</span><span style={{ textAlign: 'right' }}>P</span><span style={{ textAlign: 'right' }}>J</span><span style={{ textAlign: 'right' }}>SG</span></div>
            {linhas.map((l, i) => (
              <div key={l.nome} className="table-row" style={{ background: i % 2 ? 'var(--card-2)' : 'var(--card)' }}>
                <span className="display" style={{ fontSize: 17, color: i < 4 ? 'var(--lime)' : 'var(--muted-2)' }}>{i + 1}</span>
                <span className="col" style={{ gap: 3, minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nome}</span>
                  {!!l.forma.length && <span className="row" style={{ gap: 3 }} aria-label="Últimos jogos">{l.forma.slice(-5).map((f, k) => <span key={k} title={f === 'v' ? 'Vitória' : f === 'e' ? 'Empate' : 'Derrota'} style={{ width: 8, height: 8, borderRadius: 2, background: f === 'v' ? 'var(--lime)' : f === 'e' ? '#8e8e93' : '#4a4a4f' }} />)}</span>}
                </span>
                <span style={{ textAlign: 'right', fontWeight: 800 }}>{l.p}</span>
                <span style={{ textAlign: 'right', fontSize: 13, opacity: 0.8 }}>{l.j}</span>
                <span style={{ textAlign: 'right', fontSize: 13, opacity: 0.8 }}>{l.sg > 0 ? '+' + l.sg : l.sg}</span>
              </div>
            ))}
            <span className="muted small row" style={{ padding: '6px 10px 0', gap: 12, flexWrap: 'wrap' }}><span>Calculada com os resultados do bolão.</span><span className="row" style={{ gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--lime)' }} />vitória</span><span className="row" style={{ gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#8e8e93' }} />empate</span><span className="row" style={{ gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#4a4a4f' }} />derrota</span></span>
          </div>
        ) : <div className="empty">A tabela aparece quando o admin lançar os primeiros resultados.</div>)}

        {aba === 'jogos' && (
          <div className="col" style={{ gap: 8 }}>
            {!daRodada.length && <div className="empty">Nenhum jogo cadastrado.</div>}
            {daRodada.map((j) => {
              const fim = j.gols_casa != null && j.gols_fora != null
              return (
                <div key={j.id} className="card tight" style={{ display: 'grid', gridTemplateColumns: '1fr 80px 1fr', alignItems: 'center', borderRadius: 18 }}>
                  <span className="display" style={{ fontSize: 17 }}>{j.casa.toUpperCase()}</span>
                  <span className="display center" style={{ fontSize: fim ? 18 : 13, color: fim ? 'var(--text)' : 'var(--lime)' }}>{fim ? `${j.gols_casa} x ${j.gols_fora}` : diaHora(j.inicio).replace(' · ', ' ')}</span>
                  <span className="display" style={{ fontSize: 17, textAlign: 'right' }}>{j.fora.toUpperCase()}</span>
                </div>
              )
            })}
            <Link to={`/grupo/${id}`} className="btn lime display block">PALPITAR NA RODADA ↗</Link>
          </div>
        )}
      </div>
    </div>
  )
}

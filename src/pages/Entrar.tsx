import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { tocar } from '../lib/sound'
import { Loading } from '../components/ui'

export default function Entrar() {
  const { codigo } = useParams()
  const nav = useNavigate()
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    supabase.rpc('join_group', { p_codigo: codigo || '' }).then(({ data, error }) => {
      if (error) return setErro(errMsg(error))
      tocar('torcida')
      nav(`/grupo/${data}`, { replace: true })
    })
  }, [codigo, nav])
  if (!erro) return <Loading />
  return (
    <div className="screen no-nav" style={{ justifyContent: 'center' }}>
      <h1 className="display" style={{ fontSize: 40 }}>CONVITE<br /><span className="lime">INVÁLIDO</span></h1>
      <p className="muted">{erro}</p>
      <button className="btn lime" onClick={() => nav('/futebol')}>Ir para meus grupos</button>
    </div>
  )
}

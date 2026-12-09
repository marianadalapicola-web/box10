import { lazy, Suspense, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './lib/app'
import { configured } from './lib/supabase'
import { Loading, Nav } from './components/ui'
import Login from './pages/Login'
import Setup from './pages/Setup'
import Inicio from './pages/Inicio'
import NovaSenha from './pages/NovaSenha'

const Garagem = lazy(() => import('./pages/Garagem'))
const NovoVeiculo = lazy(() => import('./pages/NovoVeiculo'))
const AdicionarFoto = lazy(() => import('./pages/AdicionarFoto'))
const Ficha = lazy(() => import('./pages/Ficha'))
const Manutencao = lazy(() => import('./pages/Manutencao'))
const Combustivel = lazy(() => import('./pages/Combustivel'))
const Comparador = lazy(() => import('./pages/Comparador'))
const Gastos = lazy(() => import('./pages/Gastos'))
const GaragemAmigo = lazy(() => import('./pages/GaragemAmigo'))
const Futebol = lazy(() => import('./pages/Futebol'))
const CriarGrupo = lazy(() => import('./pages/CriarGrupo'))
const Entrar = lazy(() => import('./pages/Entrar'))
const Grupo = lazy(() => import('./pages/Grupo'))
const Tabela = lazy(() => import('./pages/Tabela'))
const Escalacao = lazy(() => import('./pages/Escalacao'))
const FichaJogador = lazy(() => import('./pages/FichaJogador'))
const Perfil = lazy(() => import('./pages/Perfil'))

const SEM_NAV = ['/garagem/foto', '/futebol/criar', '/g/']

function Guard({ children }: { children: ReactNode }) {
  const { session, loading } = useApp()
  const loc = useLocation()
  if (loading) return <Loading />
  if (!session) {
    return <Navigate to="/login" replace />
  }
  const nav = !SEM_NAV.some((p) => loc.pathname.startsWith(p))
  return <div className={nav ? 'com-nav' : undefined}>{children}{nav && <Nav />}</div>
}

function Rotas() {
  const { session, loading, recuperando, fimRecuperacao } = useApp()
  if (loading) return <Loading />
  if (recuperando && session) return <NovaSenha onPronto={() => { fimRecuperacao(); window.location.hash = '#/' }} />
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/" element={<Guard><Inicio /></Guard>} />
        <Route path="/garagem" element={<Guard><Garagem /></Guard>} />
        <Route path="/garagem/novo" element={<Guard><NovoVeiculo /></Guard>} />
        <Route path="/garagem/foto" element={<Guard><AdicionarFoto /></Guard>} />
        <Route path="/garagem/ficha" element={<Guard><Ficha /></Guard>} />
        <Route path="/garagem/manutencao" element={<Guard><Manutencao /></Guard>} />
        <Route path="/garagem/combustivel" element={<Guard><Combustivel /></Guard>} />
        <Route path="/garagem/comparar" element={<Guard><Comparador /></Guard>} />
        <Route path="/garagem/gastos" element={<Guard><Gastos /></Guard>} />
        <Route path="/amigo/:userId" element={<Guard><GaragemAmigo /></Guard>} />
        <Route path="/futebol" element={<Guard><Futebol /></Guard>} />
        <Route path="/futebol/criar" element={<Guard><CriarGrupo /></Guard>} />
        <Route path="/g/:codigo" element={<Guard><Entrar /></Guard>} />
        <Route path="/grupo/:id" element={<Guard><Grupo /></Guard>} />
        <Route path="/grupo/:id/tabela" element={<Guard><Tabela /></Guard>} />
        <Route path="/grupo/:id/escalacao" element={<Guard><Escalacao /></Guard>} />
        <Route path="/grupo/:id/jogador/:userId" element={<Guard><FichaJogador /></Guard>} />
        <Route path="/perfil" element={<Guard><Perfil /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  if (!configured) return <Setup />
  return (
    <AppProvider>
      <HashRouter>
        <Rotas />
      </HashRouter>
    </AppProvider>
  )
}

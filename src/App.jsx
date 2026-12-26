import { useEffect, useState } from 'react'
import { Calculator, ClipboardList, Columns3, LayoutDashboard, LogOut, Menu, Mountain, Pickaxe, Plus, Radar, Table2, X } from 'lucide-react'
import { num } from './lib/format.js'
import { Registry, Works } from './pages/Lists.jsx'
import CompareSites from './pages/CompareSites.jsx'
import Mines from './pages/Mines.jsx'
import Monitor from './pages/Monitor.jsx'
import NewSite from './pages/NewSite.jsx'
import Overview from './pages/Overview.jsx'
import Resources from './pages/Resources.jsx'
import Site from './pages/Site.jsx'
import { useSites } from './store.js'

const read = () => window.location.hash.replace(/^#\/?/, '')
const go = (path) => {
  window.location.hash = `/${path}`
}
const MENU = [['', 'Обзор', LayoutDashboard], ['sites', 'Участки', Table2], ['mines', 'Шахты и рудники', Mountain], ['monitor', 'Мониторинг', Radar], ['compare', 'Сравнение', Columns3], ['resources', 'Ресурсы', Calculator], ['works', 'Работы и пробы', ClipboardList]]

export default function App() {
  const store = useSites()
  const [path, setPath] = useState(read)
  const [open, setOpen] = useState(false)
  const [user, setUser] = useState(null)
  useEffect(() => {
    // Без сервера (npm run dev) входа нет, и кнопка выхода не нужна.
    if (import.meta.env.PROD) fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((me) => setUser(me?.login ?? null)).catch(() => {})
  }, [])
  const logout = async () => {
    await fetch('/api/logout', { method: 'POST' })
    window.location.replace('/login')
  }
  useEffect(() => {
    const on = () => {
      setPath(read())
      setOpen(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const [page, id] = path.split('/')
  const site = page === 'site' && store.sites.find((s) => s.id === id)
  const props = { ...store, go }
  return (
    <div className="app">
      <header className="mobile"><a className="brand" href="#/"><i><Pickaxe size={16} /></i>Karals</a><button onClick={() => setOpen(true)} aria-label="Меню" aria-expanded={open}><Menu size={20} /></button></header>
      {open && <div className="shade" onClick={() => setOpen(false)} />}
      <aside className={open ? 'side side--open' : 'side'} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
        <button className="side__close" onClick={() => setOpen(false)} aria-label="Закрыть меню"><X size={20} /></button>
        <a className="brand" href="#/"><i><Pickaxe size={16} /></i><span>Karals<small>разведка со спутника</small></span></a>
        <nav aria-label="Разделы">{MENU.map(([p, t, Icon]) => <a key={p} href={`#/${p}`} title={t} aria-current={page === p ? 'page' : undefined}><Icon size={16} />{t}</a>)}</nav>
        <div className="side__title">Участки<button onClick={() => go('new')} aria-label="Новый участок"><Plus size={15} /></button></div>
        <nav className="side__sites" aria-label="Участки">{store.sites.map((s) => (
          <a key={s.id} href={`#/site/${s.id}`} aria-current={s.id === id ? 'page' : undefined}><span>{s.name || 'Без названия'}</span><small>{s.last ? `${num(s.last.zonesHa, 0)} га` : ''}</small></a>
        ))}</nav>
        {user && <button className="btn side__exit" onClick={logout}><LogOut size={15} />Выйти ({user})</button>}
        <p className={store.saved ? '' : 'warn'}>{store.saved ? 'Данные хранятся в этом браузере' : 'Не удалось сохранить: место в браузере закончилось'}</p>
      </aside>
      <main>
        {site ? <Site key={site.id} site={site} {...props} /> : page === 'sites' ? <Registry {...props} /> : page === 'works' ? <Works {...props} /> : page === 'mines' ? <Mines {...props} /> : page === 'compare' ? <CompareSites {...props} /> : page === 'resources' ? <Resources {...props} /> : page === 'monitor' ? <Monitor {...props} /> : page === 'new' ? <NewSite {...props} />
          : page === 'site' ? <p className="muted">Участок не найден. <a href="#/">На обзор</a></p> : <Overview {...props} />}
      </main>
      <nav className="bottom" aria-label="Быстрое меню">{MENU.slice(0, 4).map(([p, t, Icon]) => <a key={p} href={`#/${p}`} aria-current={page === p ? 'page' : undefined}><Icon size={19} />{t.split(' ')[0]}</a>)}<button onClick={() => setOpen(true)}><Menu size={19} />Ещё</button></nav>
    </div>
  )
}

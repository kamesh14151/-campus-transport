import { useEffect, useMemo, useRef, useState } from 'react'
import { BUS_FIELDS, DRIVER_FIELDS, type Bus, type Complaint, type Driver, type Field } from './data'

type User = { id: number; email: string; name: string; role: 'admin' | 'manager' | 'driver'; driverId: string | null }
type Page = 'dashboard' | 'buses' | 'drivers' | 'complaints' | 'routes' | 'profile' | 'settings'
type Theme = 'light' | 'dark'

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data as T
}
const clean = (r: Record<string, string>, fields: Field[]) =>
  Object.fromEntries(fields.map((f) => [f.key, r[f.key] || '']))

const daysUntil = (d: string) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : 99999)
const busExpiry = (b: Bus) =>
  ([['Insurance', b.insuranceExpiry], ['FC', b.fcExpiry], ['Permit', b.permitExpiry], ['PUC', b.pucExpiry]] as [string, string][])
    .filter(([, d]) => d).sort((a, b2) => a[1].localeCompare(b2[1]))[0] as [string, string] | undefined

function Badge({ text }: { text: string }) {
  const tone = ['Active', 'Available', 'Verified', 'Resolved', 'On Duty'].includes(text) ? 'green'
    : ['Under Maintenance', 'On Leave', 'Pending', 'In Progress', 'Open'].includes(text) ? 'amber'
    : ['Accident Hold', 'Suspended', 'Rejected', 'Critical'].includes(text) ? 'red' : 'grey'
  return <span className={`badge ${tone}`}>{text}</span>
}

function BusThumb({ bus, large = false }: { bus?: Bus | null; large?: boolean }) {
  const [broken, setBroken] = useState(false)
  if (!bus?.image || broken) return <span className={`bus-thumb fallback ${large ? 'large' : ''}`} aria-label="Bus image">🚌</span>
  return <img className={`bus-thumb ${large ? 'large' : ''}`} src={bus.image} alt={`${bus.name} (${bus.regNo})`}
    loading="lazy" onError={() => setBroken(true)} />
}
function DriverAvatar({ driver, name, size = '' }: { driver?: Driver; name?: string; size?: string }) {
  const [broken, setBroken] = useState(false)
  const label = driver?.name || name || '?'
  if (!driver?.photo || broken) return <span className={`avatar ${size}`} aria-hidden="true">{initials(label)}</span>
  return <img className={`avatar-img ${size}`} src={driver.photo} alt={label} loading="lazy" onError={() => setBroken(true)} />
}
function ImagePreview({ fieldKey, value, label }: { fieldKey: string; value?: string; label: string }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [value])
  if (!value || broken) return <span className="image-preview fallback">{fieldKey === 'photo' ? '👤' : '🚌'}<small>No image</small></span>
  return <img className={`image-preview ${fieldKey === 'photo' ? 'round' : ''}`} src={value} alt={label} onError={() => setBroken(true)} />
}

function RecordForm({ fields, record, onSave, onCancel, title }: {
  fields: Field[]; record: Record<string, string>; onSave: (r: Record<string, string>) => void
  onCancel: () => void; title: string
}) {
  const [form, setForm] = useState(record)
  const sections = [...new Set(fields.map((f) => f.section))]
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault()
      const missing = fields.filter((f) => f.required && !form[f.key]?.trim())
      if (missing.length) return alert(`Required: ${missing.map((f) => f.label).join(', ')}`)
      onSave(form)
    }}>
      <div className="row"><h2>{title}</h2><span className="muted">Frappe-style DocType form</span></div>
      {sections.map((section) => (
        <fieldset key={section}><legend>{section}</legend><div className="fields">
          {fields.filter((f) => f.section === section).map((f) => (
            <label key={f.key}>{f.label}{f.required ? ' *' : ''}
              {f.type === 'select' ? (
                <select value={form[f.key] || f.options![0]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}>
                  {f.options!.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea rows={2} value={form[f.key] || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
              ) : (f.key === 'image' || f.key === 'photo') ? (
                <span className="image-field"><ImagePreview fieldKey={f.key} value={form[f.key]} label={f.label} />
                  <input type="text" placeholder="/images/buses/bus-01.svg or https://…"
                    value={form[f.key] || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} /></span>
              ) : (
                <input type={f.type || 'text'} value={form[f.key] || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
              )}
            </label>
          ))}
        </div></fieldset>
      ))}
      <div className="row"><button type="submit">Save</button><button type="button" className="ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}


const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'
const roleLabel = (r: User['role']) => r === 'admin' ? 'Transport Super Admin' : r === 'manager' ? 'Transport Manager' : 'Driver'

function ReadOnlyField({ label, value }: { label: string; value?: string }) {
  return <label>{label}<input value={value || '—'} readOnly /></label>
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('')
    if (next.length < 8) return setError('New password must be at least 8 characters')
    if (next !== confirm) return setError('New password and confirmation do not match')
    if (next === current) return setError('New password must be different from the current password')
    setBusy(true)
    try {
      await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: current, newPassword: next }) })
      setDone(true); setCurrent(''); setNext(''); setConfirm('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Change password failed') }
    finally { setBusy(false) }
  }
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="change-pw-title">
        <div className="row"><h2 id="change-pw-title">Change Password</h2>
          <button type="button" className="ghost icon-btn" aria-label="Close" onClick={onClose}>✕</button></div>
        {done ? (<>
          <p className="success">✓ Password changed successfully. Use the new password on your next login.</p>
          <button onClick={onClose}>Done</button>
        </>) : (
          <form className="form" onSubmit={submit}>
            <label>Current Password<input type="password" autoFocus autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></label>
            <label>New Password<input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></label>
            <label>Confirm New Password<input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></label>
            <small>Minimum 8 characters.</small>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button type="submit" disabled={busy}>{busy ? 'Changing…' : 'Change Password'}</button>
              <button type="button" className="ghost" onClick={onClose}>Cancel</button></div>
          </form>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [buses, setBuses] = useState<Bus[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [meDriver, setMeDriver] = useState<Driver | undefined>(undefined)
  const [myBusRecord, setMyBusRecord] = useState<Bus | null>(null)
  const [session, setSession] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState<Page>('dashboard')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [search, setSearch] = useState('')
  const [editingBus, setEditingBus] = useState<Bus | 'new' | null>(null)
  const [editingDriver, setEditingDriver] = useState<Driver | 'new' | null>(null)
  const [openComplaint, setOpenComplaint] = useState<string | null>(null)
  const [draft, setDraft] = useState({ category: 'Vehicle', priority: 'Normal', bus: '', description: '' })
  const [menuOpen, setMenuOpen] = useState(false)
  const [showChangePw, setShowChangePw] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('ct_theme') === 'dark' ? 'dark' : 'light'))
  const menuRef = useRef<HTMLDivElement>(null)
  const avatarRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('ct_theme', theme)
  }, [theme])
  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMenuOpen(false); avatarRef.current?.focus() }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const isStaff = session && session.role !== 'driver'
  const me = session?.role === 'driver' ? meDriver : undefined
  const stats = useMemo(() => {
    const expiring = buses.filter((b) => { const e = busExpiry(b); return e && daysUntil(e[1]) >= 0 && daysUntil(e[1]) <= 30 }).length
    const expired = buses.filter((b) => { const e = busExpiry(b); return e && daysUntil(e[1]) < 0 }).length
    return [
      ['Total Buses', buses.length], ['Active Buses', buses.filter((b) => b.status === 'Active').length],
      ['Under Maintenance', buses.filter((b) => b.status === 'Under Maintenance').length],
      ['Inactive / Retired', buses.filter((b) => ['Inactive', 'Retired'].includes(b.status)).length],
      ['Accident Hold', buses.filter((b) => b.status === 'Accident Hold').length],
      ['Total Seats', buses.reduce((s, b) => s + (+b.capacity || 0), 0)],
      ['Documents Expiring ≤30d', expiring], ['Documents Expired', expired],
      ['Total Drivers', drivers.length], ['Drivers Available', drivers.filter((d) => d.availability === 'Available').length],
      ['Licences Expiring ≤30d', drivers.filter((d) => daysUntil(d.licenceExpiry) >= 0 && daysUntil(d.licenceExpiry) <= 30).length],
      ['Open Complaints', complaints.filter((c) => ['Open', 'In Progress'].includes(c.status)).length],
    ] as [string, number][]
  }, [buses, drivers, complaints])

  async function loadAll(user: User) {
    if (user.role === 'driver') {
      const data = await api<{ driver: Driver; bus: Bus | null; complaints: Complaint[] }>('/api/driver/me')
      setMeDriver(data.driver); setMyBusRecord(data.bus); setComplaints(data.complaints)
    } else {
      const [v, d, c] = await Promise.all([
        api<{ items: Bus[] }>('/api/vehicles'), api<{ items: Driver[] }>('/api/drivers'),
        api<{ items: Complaint[] }>('/api/complaints'),
      ])
      setBuses(v.items); setDrivers(d.items); setComplaints(c.items)
    }
  }
  useEffect(() => {
    api<{ user: User }>('/api/auth/me')
      .then(async ({ user }) => { setSession(user); await loadAll(user) })
      .catch(() => setSession(null))
      .finally(() => setLoading(false))
  }, [])
  async function login(e: React.FormEvent) {
    e.preventDefault(); setLoginError('')
    try {
      const { user } = await api<{ user: User }>('/api/auth/login', {
        method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      })
      setSession(user); setPage('dashboard'); setPassword(''); await loadAll(user)
    } catch (err) { setLoginError(err instanceof Error ? err.message : 'Login failed') }
  }
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
    setMenuOpen(false); setSession(null); setBuses([]); setDrivers([]); setComplaints([]); setMeDriver(undefined)
  }
  async function refresh() { if (session) await loadAll(session) }

  if (loading) return <section className="login"><div className="card login-card">Loading…</div></section>
  if (!session) return (
    <section className="login"><div className="card login-card">
      <div className="logo-tile">CT</div>
      <h1>Campus Transport</h1><p className="muted">College Transport Management · Version 1<br />Internal staff &amp; drivers only</p>
      <form className="form" onSubmit={login}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {loginError && <p className="error">{loginError}</p>}
        <button type="submit">Login</button>
      </form>
      <p className="muted">Use your transport office or driver account. Contact the transport office if you cannot log in.</p>
    </div></section>
  )

  const nav: [Page, string][] = isStaff
    ? [['dashboard', 'Transport Overview'], ['buses', 'Bus Details'], ['drivers', 'Drivers'], ['complaints', 'Complaints'], ['routes', 'Routes & Trips']]
    : [['dashboard', 'My Dashboard'], ['complaints', 'My Complaints'], ['routes', 'Routes & Trips']]

  const pageTitle = page === 'profile' ? 'My Profile' : page === 'settings' ? 'Settings'
    : nav.find(([p]) => p === page)?.[1] || 'Campus Transport'
  const displayName = isStaff ? session.name : (me?.name || session.name)
  const notifCount = complaints.filter((c) => ['Open', 'In Progress'].includes(c.status)).length
  const goPage = (p: Page) => { setPage(p); setMenuOpen(false); setSearch('') }
  const q = search.toLowerCase()
  const myComplaints = complaints
  const myBus = myBusRecord

  return (
    <div className="shell">
      <aside>
        <div className="brand"><span className="logo-tile small">CT</span><div><b>Campus Transport</b><small>Transport Office · V1</small></div></div>
        <div className="side-section">Transport</div>
        <nav>{nav.map(([p, label]) => (
          <button key={p} className={page === p ? 'active' : ''} onClick={() => { setPage(p); setSearch('') }}>
            <span className="nav-icon" aria-hidden="true">{{ dashboard: '▦', buses: '🚌', drivers: '👥', complaints: '✉', routes: '🛣', profile: '👤', settings: '⚙' }[p]}</span>{label}
          </button>
        ))}</nav>
        <div className="side-card"><b>Frappe-style Desk</b><small>Internal transport office workspace</small></div>
      </aside>

      <div className="content">
      <header className="topbar">
        <div className="topbar-title"><span className="muted">Campus Transport</span><span aria-hidden="true"> / </span><b>{pageTitle}</b></div>
        <form className="topbar-search" onSubmit={(e) => {
          e.preventDefault(); setSearch(globalSearch)
          setPage(isStaff ? 'buses' : 'complaints')
        }}>
          <input ref={searchRef} value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search or type a command  (Ctrl + K)" aria-label="Search" />
        </form>
        <button type="button" className="ghost icon-btn notif" aria-label={`Notifications: ${notifCount} open complaints`}
          title="Open complaints" onClick={() => goPage('complaints')}>
          🔔{notifCount > 0 && <span className="notif-badge">{notifCount}</span>}
        </button>
        <div className="profile-menu" ref={menuRef}>
          <button type="button" ref={avatarRef} className="avatar-btn" aria-haspopup="menu" aria-expanded={menuOpen}
            aria-label={`Profile menu for ${displayName}`}
            onClick={() => setMenuOpen((o) => !o)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault(); setMenuOpen(true)
                requestAnimationFrame(() => menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
              }
            }}>
            <DriverAvatar driver={me} name={displayName} />
            <span className="avatar-meta"><b>{displayName}</b><small>{roleLabel(session.role)}</small></span>
            <span aria-hidden="true">▾</span>
          </button>
          {menuOpen && (
            <div className="dropdown" role="menu" aria-label="Profile">
              <div className="dropdown-head">
                <DriverAvatar driver={me} name={displayName} size="large" />
                <div><b>{displayName}</b><small>{session.email}</small><small>{roleLabel(session.role)}{me ? ` · ${me.code}` : ''}</small></div>
              </div>
              <button type="button" role="menuitem" onClick={() => goPage('profile')}>👤&nbsp; My Profile</button>
              <button type="button" role="menuitem" onClick={() => goPage('settings')}>⚙️&nbsp; Settings</button>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setShowChangePw(true) }}>🔑&nbsp; Change Password</button>
              <div className="dropdown-sep" />
              <button type="button" role="menuitem" onClick={logout}>↪&nbsp; Logout</button>
            </div>
          )}
        </div>
      </header>

      <main>
        {page === 'profile' && (<>
          <div className="row"><div><h1>My Profile</h1><p className="muted">User account{me ? ' and Transport Driver Profile' : ''}</p></div>
            <button onClick={() => setShowChangePw(true)}>Change Password</button></div>
          <div className="card form">
            <div className="profile-head">
              <DriverAvatar driver={me} name={displayName} size="xl" />
              <div><h2>{displayName}</h2><p className="muted">{session.email}</p>
                <Badge text={roleLabel(session.role)} />{me && <> <Badge text={me.availability} /> <Badge text={me.verification} /></>}</div>
            </div>
            <fieldset><legend>Account</legend><div className="fields">
              <ReadOnlyField label="Full Name" value={displayName} />
              <ReadOnlyField label="Email" value={session.email} />
              <ReadOnlyField label="Role" value={roleLabel(session.role)} />
              <ReadOnlyField label="User ID" value={String(session.id)} />
              {me && <ReadOnlyField label="Driver Code" value={me.code} />}
            </div></fieldset>
            {me ? [...new Set(DRIVER_FIELDS.map((f) => f.section))].map((section) => (
              <fieldset key={section}><legend>{section}</legend><div className="fields">
                {DRIVER_FIELDS.filter((f) => f.section === section).map((f) => (
                  <ReadOnlyField key={f.key} label={f.label} value={me[f.key]} />))}
              </div></fieldset>
            )) : <p className="muted">Transport office staff account. Driver details appear here for driver logins; manage driver records from the Drivers page.</p>}
            {me && <fieldset><legend>Assignment</legend><div className="fields">
              <ReadOnlyField label="Assigned Bus" value={myBus ? `${myBus.name} (${myBus.regNo})` : me.assignedBus} />
              <ReadOnlyField label="Assigned Route" value={me.assignedRoute} />
              <ReadOnlyField label="Licence Expiry" value={`${me.licenceExpiry} (${daysUntil(me.licenceExpiry)} days left)`} />
            </div></fieldset>}
          </div>
        </>)}

        {page === 'settings' && (<>
          <h1>Settings</h1><p className="muted">Account, session and appearance</p>
          <div className="card form">
            <fieldset><legend>Account &amp; Session</legend><div className="fields">
              <ReadOnlyField label="Name" value={displayName} />
              <ReadOnlyField label="Email" value={session.email} />
              <ReadOnlyField label="Role" value={roleLabel(session.role)} />
              <ReadOnlyField label="Session" value="Signed in · expires after 12 hours" />
            </div></fieldset>
            <fieldset><legend>Appearance</legend><div className="fields">
              <label>Theme
                <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                  <option value="light">Light</option><option value="dark">Dark</option>
                </select></label>
            </div><small>Saved on this device, like Frappe Desk theme preference.</small></fieldset>
            <fieldset><legend>Security</legend>
              <p className="muted">Change your login password. You will stay signed in on this device.</p>
              <button type="button" onClick={() => setShowChangePw(true)}>Change Password</button>
            </fieldset>
          </div>
        </>)}

        {page === 'routes' && (
          <div className="card notfound"><div className="code">404</div><h1>Routes &amp; Trips — Coming in Version 2</h1>
            <p className="muted">This page is intentionally not built in V1. Routes, stops, trips and dispatch arrive in the next version.</p>
            <button onClick={() => setPage('dashboard')}>Back to Dashboard</button></div>
        )}

        {page === 'dashboard' && isStaff && (<>
          <div className="row"><div><h1>Transport Overview</h1><p className="muted">Fleet, drivers, compliance and complaints at a glance</p></div>
            <button onClick={() => { setPage('buses'); setEditingBus('new') }}>+ Add Bus</button></div>
          <div className="cards">{stats.map(([label, value], i) => (
            <div className="card stat" key={label}><span className="stat-icon" aria-hidden="true">{['🚌','✓','🔧','⏸','⚠','💺','🗓','⛔','👥','✓','🪪','✉'][i]}</span>
              <small>{label}</small><div>{value}</div></div>))}</div>
          <div className="card"><div className="row"><h2>Fleet at a glance</h2><button className="ghost" onClick={() => setPage('buses')}>View all buses</button></div>
            <div className="fleet-strip">{buses.slice(0, 8).map((b) => (
              <button type="button" className="fleet-item" key={b.id} onClick={() => { setPage('buses'); setEditingBus(b) }}>
                <BusThumb bus={b} large /><b>{b.name}</b><small>{b.regNo} · {b.status}</small></button>))}</div></div>
          <div className="card"><div className="row"><h2>Drivers</h2><button className="ghost" onClick={() => setPage('drivers')}>View all drivers</button></div>
            <div className="driver-strip">{drivers.slice(0, 6).map((d) => (
              <button type="button" className="driver-chip" key={d.id} onClick={() => { setPage('drivers'); setEditingDriver(d) }}>
                <DriverAvatar driver={d} size="large" /><span><b>{d.name}</b><small>{d.assignedRoute || d.availability}</small></span></button>))}</div></div>
          <div className="card"><h2>Attention Required</h2>
            {buses.filter((b) => { const e = busExpiry(b); return b.status !== 'Active' || (e && daysUntil(e[1]) <= 30) }).map((b) => {
              const e = busExpiry(b)
              return <p key={b.id}>⚠ <b>{b.name}</b> ({b.regNo}) — {b.status}{e ? `; ${e[0]} expiry ${e[1]} (${daysUntil(e[1])} days)` : ''}</p>
            })}
            {drivers.filter((d) => daysUntil(d.licenceExpiry) <= 30).map((d) => (
              <p key={d.id}>⚠ <b>{d.name}</b> — licence expiry {d.licenceExpiry} ({daysUntil(d.licenceExpiry)} days)</p>))}
          </div>
        </>)}

        {page === 'dashboard' && session.role === 'driver' && me && (<>
          <h1>Welcome, {me.name}</h1><p className="muted">Your bus, route and licence</p>
          <div className="cards">
            <div className="card stat bus-stat"><BusThumb bus={myBus} large /><small>Assigned Bus</small><div className="stat-text">{myBus ? `${myBus.name}` : 'Not assigned'}</div><small>{me.assignedBus || '—'}</small></div>
            <div className="card stat"><small>Assigned Route</small><div className="stat-text">{me.assignedRoute || '—'}</div></div>
            <div className="card stat"><small>Licence Expiry</small><div className="stat-text">{me.licenceExpiry}</div><small>{daysUntil(me.licenceExpiry)} days left</small></div>
            <div className="card stat"><small>Open Complaints</small><div>{myComplaints.filter((c) => ['Open', 'In Progress'].includes(c.status)).length}</div></div>
          </div>
          <div className="card"><div className="profile-head"><DriverAvatar driver={me} size="xl" />
            <div><h2>My Profile</h2>
            <p>{me.code} · {me.category} · <Badge text={me.availability} /> <Badge text={me.verification} /></p></div></div>
            <p className="muted">Mobile {me.mobile} · Licence {me.licenceNo} ({me.licenceClass}) · Badge {me.badgeNo || '—'}</p>
            <button onClick={() => setPage('complaints')}>Raise a Complaint / Issue</button></div>
        </>)}

        {page === 'buses' && isStaff && (<>
          <div className="row"><div><h1>Bus Details</h1><p className="muted">Vehicle master — docx §4.1 fields</p></div>
            <button onClick={() => setEditingBus('new')}>+ Add Bus</button></div>
          {editingBus && <RecordForm title={editingBus === 'new' ? 'New Bus' : `Edit ${editingBus.name}`} fields={BUS_FIELDS}
            record={editingBus === 'new' ? Object.fromEntries(BUS_FIELDS.map((f) => [f.key, f.options?.[0] || ''])) : editingBus}
            onCancel={() => setEditingBus(null)}
            onSave={async (r) => {
              try {
                if (editingBus === 'new') await api('/api/vehicles', { method: 'POST', body: JSON.stringify(clean(r, BUS_FIELDS)) })
                else await api(`/api/vehicles/${editingBus.id}`, { method: 'PUT', body: JSON.stringify(clean(r, BUS_FIELDS)) })
                setEditingBus(null); await refresh()
              } catch (err) { alert(err instanceof Error ? err.message : 'Save failed') }
            }} />}
          <div className="card table-wrap"><input className="search" placeholder="Search bus, registration, status…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <table><thead><tr><th>Bus</th><th>Type / Capacity</th><th>Status</th><th>Odometer</th><th>Nearest Expiry</th><th>Actions</th></tr></thead>
              <tbody>{buses.filter((b) => JSON.stringify(b).toLowerCase().includes(q)).map((b) => { const e = busExpiry(b); return (
                <tr key={b.id}><td><div className="entity-cell"><BusThumb bus={b} /><span><b>{b.name}</b><br />{b.regNo}<br /><small>{b.make} {b.model} {b.year}</small></span></div></td>
                  <td>{b.type}<br /><small>{b.capacity} seats · {b.fuel} · {b.category}</small></td>
                  <td><Badge text={b.status} /></td><td>{(+b.odometer || 0).toLocaleString()} km</td>
                  <td>{e ? <>{e[0]}<br /><small>{e[1]} ({daysUntil(e[1])}d)</small></> : '—'}</td>
                  <td><button className="ghost" onClick={() => setEditingBus(b)}>Edit</button>{' '}
                    <button className="danger" onClick={async () => { if (confirm(`Delete ${b.name}?`)) { await api(`/api/vehicles/${b.id}`, { method: 'DELETE' }); await refresh() } }}>Delete</button></td></tr>) })}
              </tbody></table></div>
        </>)}

        {page === 'drivers' && isStaff && (<>
          <div className="row"><div><h1>Drivers</h1><p className="muted">Transport Driver Profiles — docx §4.2 fields</p></div>
            <button onClick={() => setEditingDriver('new')}>+ Add Driver</button></div>
          {editingDriver && <RecordForm title={editingDriver === 'new' ? 'New Driver' : `Edit ${editingDriver.name}`} fields={DRIVER_FIELDS}
            record={editingDriver === 'new' ? Object.fromEntries(DRIVER_FIELDS.map((f) => [f.key, f.options?.[0] || ''])) : editingDriver}
            onCancel={() => setEditingDriver(null)}
            onSave={async (r) => {
              try {
                if (editingDriver === 'new') await api('/api/drivers', { method: 'POST', body: JSON.stringify(clean(r, DRIVER_FIELDS)) })
                else await api(`/api/drivers/${editingDriver.id}`, { method: 'PUT', body: JSON.stringify(clean(r, DRIVER_FIELDS)) })
                setEditingDriver(null); await refresh()
              } catch (err) { alert(err instanceof Error ? err.message : 'Save failed') }
            }} />}
          <div className="card table-wrap"><input className="search" placeholder="Search driver, code, bus, route…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <table><thead><tr><th>Driver</th><th>Contact</th><th>Licence</th><th>Assigned</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{drivers.filter((d) => JSON.stringify(d).toLowerCase().includes(q)).map((d) => (
                <tr key={d.id}><td><div className="entity-cell"><DriverAvatar driver={d} size="large" /><span><b>{d.name}</b><br /><small>{d.code} · {d.category}</small></span></div></td>
                  <td>{d.mobile}<br /><small>{d.email}</small></td>
                  <td>{d.licenceNo}<br /><small>Expiry {d.licenceExpiry} ({daysUntil(d.licenceExpiry)}d)</small></td>
                  <td>{d.assignedBus || '—'}<br /><small>{d.assignedRoute || ''}</small></td>
                  <td><Badge text={d.availability} /> <Badge text={d.verification} /></td>
                  <td><button className="ghost" onClick={() => setEditingDriver(d)}>Edit</button>{' '}
                    <button className="danger" onClick={async () => { if (confirm(`Delete ${d.name}?`)) { await api(`/api/drivers/${d.id}`, { method: 'DELETE' }); await refresh() } }}>Delete</button></td></tr>))}
              </tbody></table></div>
        </>)}

        {page === 'complaints' && (<>
          <h1>{isStaff ? 'Complaints Inbox' : 'My Complaints / Issues'}</h1>
          {session.role === 'driver' && me && (
            <form className="card form" onSubmit={async (e) => {
              e.preventDefault()
              if (!draft.description.trim()) return alert('Describe the issue')
              try {
                await api('/api/complaints', { method: 'POST', body: JSON.stringify(draft) })
                setDraft({ category: 'Vehicle', priority: 'Normal', bus: '', description: '' })
                await refresh(); alert('Complaint submitted to the transport office')
              } catch (err) { alert(err instanceof Error ? err.message : 'Submit failed') }
            }}>
              <h2>Raise a Complaint / Issue</h2><div className="fields">
                <label>Category<select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  {['Vehicle', 'Route', 'Passenger', 'Schedule', 'Other'].map((o) => <option key={o}>{o}</option>)}</select></label>
                <label>Priority<select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })}>
                  {['Low', 'Normal', 'High', 'Critical'].map((o) => <option key={o}>{o}</option>)}</select></label>
                <label>Bus (Registration)<input value={draft.bus} placeholder={me.assignedBus} onChange={(e) => setDraft({ ...draft, bus: e.target.value })} /></label>
              </div>
              <label>Description<textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
              <button type="submit">Submit Complaint</button>
            </form>
          )}
          <div className="grid-gap">{myComplaints.map((c) => (
            <div className="card" key={c.id}>
              <div className="row"><b>{c.id} · {c.category}</b><span><Badge text={c.priority} /> <Badge text={c.status} /></span></div>
              <p>{c.description}</p>
              <p className="muted">{c.driverName} · Bus {c.bus || '—'} · {c.createdAt}</p>
              {c.reply && <p className="reply"><b>Transport office:</b> {c.reply}</p>}
              {isStaff && (openComplaint === c.id ? (
                <form className="form" onSubmit={async (e) => {
                  e.preventDefault(); const fd = new FormData(e.currentTarget)
                  try {
                    await api(`/api/complaints/${c.id}`, { method: 'PATCH',
                      body: JSON.stringify({ status: String(fd.get('status')), reply: String(fd.get('reply')) }) })
                    setOpenComplaint(null); await refresh()
                  } catch (err) { alert(err instanceof Error ? err.message : 'Update failed') }
                }}>
                  <div className="fields">
                    <label>Status<select name="status" defaultValue={c.status}>{['Open', 'In Progress', 'Resolved', 'Closed'].map((o) => <option key={o}>{o}</option>)}</select></label>
                    <label>Reply / Remarks<input name="reply" defaultValue={c.reply} /></label>
                  </div><button type="submit">Save Update</button>
                </form>
              ) : <button className="ghost" onClick={() => setOpenComplaint(c.id)}>Update Status / Reply</button>)}
            </div>))}
            {!myComplaints.length && <div className="card">No complaints yet.</div>}
          </div>
        </>)}
      </main>
      </div>
      {showChangePw && <ChangePasswordModal onClose={() => setShowChangePw(false)} />}
    </div>
  )
}

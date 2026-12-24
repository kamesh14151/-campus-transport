import { useEffect, useMemo, useState } from 'react'
import {
  BUS_FIELDS, DRIVER_FIELDS, SEED_BUSES, SEED_COMPLAINTS, SEED_DRIVERS,
  type Bus, type Complaint, type Driver, type Field,
} from './data'

// Demo accounts (fictional). Change/remove before entering real data.
const ADMIN_USERS = [
  { email: 'admin@college.edu', password: 'admin123', name: 'Transport Admin', role: 'Transport Super Admin' },
  { email: 'manager@college.edu', password: 'manager123', name: 'Transport Manager', role: 'Transport Manager' },
]
const DRIVER_PASSWORD = 'driver123'

type Session = { kind: 'admin'; name: string; role: string } | { kind: 'driver'; driverId: string }
type Page = 'dashboard' | 'buses' | 'drivers' | 'complaints' | 'routes'

function useStored<T>(key: string, seed: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : seed
    } catch { return seed }
  })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)) }, [key, value])
  return [value, setValue] as const
}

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

export default function App() {
  const [buses, setBuses] = useStored<Bus[]>('campus-transport:buses:v1', SEED_BUSES)
  const [drivers, setDrivers] = useStored<Driver[]>('campus-transport:drivers:v1', SEED_DRIVERS)
  const [complaints, setComplaints] = useStored<Complaint[]>('campus-transport:complaints:v1', SEED_COMPLAINTS)
  const [session, setSession] = useState<Session | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [email, setEmail] = useState('admin@college.edu')
  const [password, setPassword] = useState('admin123')
  const [loginError, setLoginError] = useState('')
  const [search, setSearch] = useState('')
  const [editingBus, setEditingBus] = useState<Bus | 'new' | null>(null)
  const [editingDriver, setEditingDriver] = useState<Driver | 'new' | null>(null)
  const [openComplaint, setOpenComplaint] = useState<string | null>(null)
  const [draft, setDraft] = useState({ category: 'Vehicle', priority: 'Normal', bus: '', description: '' })

  const me = session?.kind === 'driver' ? drivers.find((d) => d.id === session.driverId) : undefined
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

  function login(e: React.FormEvent) {
    e.preventDefault()
    const admin = ADMIN_USERS.find((u) => u.email === email.trim().toLowerCase() && u.password === password)
    if (admin) { setSession({ kind: 'admin', name: admin.name, role: admin.role }); setPage('dashboard'); return }
    const driver = drivers.find((d) => d.email.toLowerCase() === email.trim().toLowerCase())
    if (driver && password === DRIVER_PASSWORD) { setSession({ kind: 'driver', driverId: driver.id }); setPage('dashboard'); return }
    setLoginError('Invalid email or password. Use a demo login below.')
  }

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
      <div className="demo">
        <b>Demo logins</b>
        <p>Admin — admin@college.edu / admin123<br />Manager — manager@college.edu / manager123<br />
        Drivers — driver1@college.edu … driver6@college.edu / driver123</p>
      </div>
    </div></section>
  )

  const nav: [Page, string][] = session.kind === 'admin'
    ? [['dashboard', 'Transport Overview'], ['buses', 'Bus Details'], ['drivers', 'Drivers'], ['complaints', 'Complaints'], ['routes', 'Routes & Trips']]
    : [['dashboard', 'My Dashboard'], ['complaints', 'My Complaints'], ['routes', 'Routes & Trips']]

  const q = search.toLowerCase()
  const myComplaints = me ? complaints.filter((c) => c.driverId === me.id) : complaints
  const myBus = me ? buses.find((b) => b.regNo === me.assignedBus) : undefined

  return (
    <div className="shell">
      <aside>
        <div className="brand"><span className="logo-tile small">CT</span><div><b>Campus Transport</b><small>Transport Office · V1</small></div></div>
        <nav>{nav.map(([p, label]) => (
          <button key={p} className={page === p ? 'active' : ''} onClick={() => { setPage(p); setSearch('') }}>{label}</button>
        ))}</nav>
        <div className="side-foot">
          <b>{session.kind === 'admin' ? session.name : me?.name}</b>
          <small>{session.kind === 'admin' ? session.role : `Driver · ${me?.code}`}</small>
          <button className="ghost light" onClick={() => setSession(null)}>Logout</button>
        </div>
      </aside>

      <main>
        {page === 'routes' && (
          <div className="card notfound"><div className="code">404</div><h1>Routes &amp; Trips — Coming in Version 2</h1>
            <p className="muted">This page is intentionally not built in V1. Routes, stops, trips and dispatch arrive in the next version.</p>
            <button onClick={() => setPage('dashboard')}>Back to Dashboard</button></div>
        )}

        {page === 'dashboard' && session.kind === 'admin' && (<>
          <div className="row"><div><h1>Transport Overview</h1><p className="muted">Fleet, drivers, compliance and complaints at a glance</p></div>
            <button onClick={() => { setPage('buses'); setEditingBus('new') }}>+ Add Bus</button></div>
          <div className="cards">{stats.map(([label, value]) => (
            <div className="card stat" key={label}><small>{label}</small><div>{value}</div></div>))}</div>
          <div className="card"><h2>Attention Required</h2>
            {buses.filter((b) => { const e = busExpiry(b); return b.status !== 'Active' || (e && daysUntil(e[1]) <= 30) }).map((b) => {
              const e = busExpiry(b)
              return <p key={b.id}>⚠ <b>{b.name}</b> ({b.regNo}) — {b.status}{e ? `; ${e[0]} expiry ${e[1]} (${daysUntil(e[1])} days)` : ''}</p>
            })}
            {drivers.filter((d) => daysUntil(d.licenceExpiry) <= 30).map((d) => (
              <p key={d.id}>⚠ <b>{d.name}</b> — licence expiry {d.licenceExpiry} ({daysUntil(d.licenceExpiry)} days)</p>))}
          </div>
        </>)}

        {page === 'dashboard' && session.kind === 'driver' && me && (<>
          <h1>Welcome, {me.name}</h1><p className="muted">Your bus, route and licence</p>
          <div className="cards">
            <div className="card stat"><small>Assigned Bus</small><div className="stat-text">{myBus ? `${myBus.name}` : 'Not assigned'}</div><small>{me.assignedBus || '—'}</small></div>
            <div className="card stat"><small>Assigned Route</small><div className="stat-text">{me.assignedRoute || '—'}</div></div>
            <div className="card stat"><small>Licence Expiry</small><div className="stat-text">{me.licenceExpiry}</div><small>{daysUntil(me.licenceExpiry)} days left</small></div>
            <div className="card stat"><small>Open Complaints</small><div>{myComplaints.filter((c) => ['Open', 'In Progress'].includes(c.status)).length}</div></div>
          </div>
          <div className="card"><h2>My Profile</h2>
            <p>{me.code} · {me.category} · <Badge text={me.availability} /> <Badge text={me.verification} /></p>
            <p className="muted">Mobile {me.mobile} · Licence {me.licenceNo} ({me.licenceClass}) · Badge {me.badgeNo || '—'}</p>
            <button onClick={() => setPage('complaints')}>Raise a Complaint / Issue</button></div>
        </>)}

        {page === 'buses' && session.kind === 'admin' && (<>
          <div className="row"><div><h1>Bus Details</h1><p className="muted">Vehicle master — docx §4.1 fields</p></div>
            <button onClick={() => setEditingBus('new')}>+ Add Bus</button></div>
          {editingBus && <RecordForm title={editingBus === 'new' ? 'New Bus' : `Edit ${editingBus.name}`} fields={BUS_FIELDS}
            record={editingBus === 'new' ? Object.fromEntries(BUS_FIELDS.map((f) => [f.key, f.options?.[0] || ''])) : editingBus}
            onCancel={() => setEditingBus(null)}
            onSave={(r) => {
              if (editingBus === 'new') setBuses([...buses, { ...r, id: `BUS-${Date.now()}` } as Bus])
              else setBuses(buses.map((b) => (b.id === editingBus.id ? { ...b, ...r } : b)))
              setEditingBus(null)
            }} />}
          <div className="card table-wrap"><input className="search" placeholder="Search bus, registration, status…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <table><thead><tr><th>Bus</th><th>Type / Capacity</th><th>Status</th><th>Odometer</th><th>Nearest Expiry</th><th>Actions</th></tr></thead>
              <tbody>{buses.filter((b) => JSON.stringify(b).toLowerCase().includes(q)).map((b) => { const e = busExpiry(b); return (
                <tr key={b.id}><td><b>{b.name}</b><br />{b.regNo}<br /><small>{b.make} {b.model} {b.year}</small></td>
                  <td>{b.type}<br /><small>{b.capacity} seats · {b.fuel} · {b.category}</small></td>
                  <td><Badge text={b.status} /></td><td>{(+b.odometer || 0).toLocaleString()} km</td>
                  <td>{e ? <>{e[0]}<br /><small>{e[1]} ({daysUntil(e[1])}d)</small></> : '—'}</td>
                  <td><button className="ghost" onClick={() => setEditingBus(b)}>Edit</button>{' '}
                    <button className="danger" onClick={() => confirm(`Delete ${b.name}?`) && setBuses(buses.filter((x) => x.id !== b.id))}>Delete</button></td></tr>) })}
              </tbody></table></div>
        </>)}

        {page === 'drivers' && session.kind === 'admin' && (<>
          <div className="row"><div><h1>Drivers</h1><p className="muted">Transport Driver Profiles — docx §4.2 fields</p></div>
            <button onClick={() => setEditingDriver('new')}>+ Add Driver</button></div>
          {editingDriver && <RecordForm title={editingDriver === 'new' ? 'New Driver' : `Edit ${editingDriver.name}`} fields={DRIVER_FIELDS}
            record={editingDriver === 'new' ? Object.fromEntries(DRIVER_FIELDS.map((f) => [f.key, f.options?.[0] || ''])) : editingDriver}
            onCancel={() => setEditingDriver(null)}
            onSave={(r) => {
              if (editingDriver === 'new') setDrivers([...drivers, { ...r, id: r.code || `DRV-${Date.now()}` } as Driver])
              else setDrivers(drivers.map((d) => (d.id === editingDriver.id ? { ...d, ...r } : d)))
              setEditingDriver(null)
            }} />}
          <div className="card table-wrap"><input className="search" placeholder="Search driver, code, bus, route…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <table><thead><tr><th>Driver</th><th>Contact</th><th>Licence</th><th>Assigned</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{drivers.filter((d) => JSON.stringify(d).toLowerCase().includes(q)).map((d) => (
                <tr key={d.id}><td><b>{d.name}</b><br /><small>{d.code} · {d.category}</small></td>
                  <td>{d.mobile}<br /><small>{d.email}</small></td>
                  <td>{d.licenceNo}<br /><small>Expiry {d.licenceExpiry} ({daysUntil(d.licenceExpiry)}d)</small></td>
                  <td>{d.assignedBus || '—'}<br /><small>{d.assignedRoute || ''}</small></td>
                  <td><Badge text={d.availability} /> <Badge text={d.verification} /></td>
                  <td><button className="ghost" onClick={() => setEditingDriver(d)}>Edit</button>{' '}
                    <button className="danger" onClick={() => confirm(`Delete ${d.name}?`) && setDrivers(drivers.filter((x) => x.id !== d.id))}>Delete</button></td></tr>))}
              </tbody></table></div>
        </>)}

        {page === 'complaints' && (<>
          <h1>{session.kind === 'admin' ? 'Complaints Inbox' : 'My Complaints / Issues'}</h1>
          {session.kind === 'driver' && me && (
            <form className="card form" onSubmit={(e) => {
              e.preventDefault()
              if (!draft.description.trim()) return alert('Describe the issue')
              setComplaints([{ id: `CMP-${String(complaints.length + 1).padStart(4, '0')}`, driverId: me.id, driverName: me.name,
                ...draft, bus: draft.bus || me.assignedBus, status: 'Open', reply: '', createdAt: new Date().toISOString().slice(0, 10) }, ...complaints])
              setDraft({ category: 'Vehicle', priority: 'Normal', bus: '', description: '' })
              alert('Complaint submitted to the transport office')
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
              {session.kind === 'admin' && (openComplaint === c.id ? (
                <form className="form" onSubmit={(e) => {
                  e.preventDefault(); const fd = new FormData(e.currentTarget)
                  setComplaints(complaints.map((x) => x.id === c.id ? { ...x, status: String(fd.get('status')), reply: String(fd.get('reply')) } : x))
                  setOpenComplaint(null)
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
  )
}

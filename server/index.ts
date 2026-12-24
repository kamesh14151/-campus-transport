import express, { type NextFunction, type Request, type Response } from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, seedIfEmpty, audit } from './db.js'
import { VEHICLE_FIELDS, DRIVER_FIELDS } from './fields.js'

const PORT = Number(process.env.PORT || 3001)
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me-in-production'
if (process.env.NODE_ENV === 'production' && JWT_SECRET === 'dev-only-change-me-in-production') {
  throw new Error('JWT_SECRET must be set in production')
}
const COOKIE = 'ct_session'

seedIfEmpty()

type Role = 'admin' | 'manager' | 'driver'
type AuthUser = { id: number; email: string; name: string; role: Role; driverId: string | null }
declare global { namespace Express { interface Request { user?: AuthUser } } }

const app = express()
app.disable('x-powered-by')
app.use(helmet({ contentSecurityPolicy: false }))
app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  credentials: true,
}))
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many login attempts, try again later' } })

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE]
  if (!token) return res.status(401).json({ error: 'Not logged in' })
  try {
    req.user = jwt.verify(token, JWT_SECRET) as AuthUser
    next()
  } catch { return res.status(401).json({ error: 'Session expired, log in again' }) }
}
function requireStaff(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role === 'driver') return res.status(403).json({ error: 'Transport office staff only' })
  next()
}
function requireDriver(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'driver' || !req.user.driverId) return res.status(403).json({ error: 'Drivers only' })
  next()
}
const validate = (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) })
  req.body = parsed.data
  next()
}
const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
  try { fn(req, res) } catch (err) { next(err) }
}

// ---------- Auth ----------
const loginSchema = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) })
app.post('/api/auth/login', loginLimiter, validate(loginSchema), wrap((req, res) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>
  const row = db.prepare('SELECT id, email, password_hash, name, role, driver_id FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as any
  // Compare against a dummy hash when user is missing to avoid timing leaks.
  const ok = bcrypt.compareSync(password, row?.password_hash || '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinva')
  if (!row || !ok) {
    audit(row?.id ?? null, 'login_failed', 'user', row ? String(row.id) : undefined, email)
    return res.status(401).json({ error: 'Invalid email or password' })
  }
  const user: AuthUser = { id: row.id, email: row.email, name: row.name, role: row.role, driverId: row.driver_id }
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '12h' })
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 12 * 3600 * 1000, path: '/' })
  audit(user.id, 'login', 'user', String(user.id))
  res.json({ user })
}))
app.post('/api/auth/logout', requireAuth, wrap((req, res) => {
  audit(req.user!.id, 'logout', 'user', String(req.user!.id))
  res.clearCookie(COOKIE, { path: '/' }).json({ ok: true })
}))
app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: req.user }))
app.post('/api/auth/change-password', requireAuth,
  validate(z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(8).max(200) })),
  wrap((req, res) => {
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as any
    if (!row || !bcrypt.compareSync(req.body.currentPassword, row.password_hash)) {
      return res.status(401).json({ error: 'Current password is wrong' })
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(req.body.newPassword, 12), req.user!.id)
    audit(req.user!.id, 'change_password', 'user', String(req.user!.id))
    res.json({ ok: true })
  }))

// ---------- Generic CRUD for vehicles / drivers (staff only) ----------
function recordSchema(fields: readonly string[], required: string[]) {
  const shape: Record<string, z.ZodTypeAny> = {}
  for (const f of fields) {
    shape[f] = (f === 'image' || f === 'photo')
      ? z.string().trim().max(2000).regex(/^(\/images\/|https?:\/\/|data:image\/|$)/, 'Image must be a /images/ path or http(s) URL').optional().default('')
      : required.includes(f) ? z.string().trim().min(1).max(2000) : z.string().trim().max(2000).optional().default('')
  }
  return z.object(shape).strip()
}
function crud(table: 'vehicles' | 'drivers', fields: readonly string[], required: string[], idPrefix: string) {
  const base = `/api/${table}`
  const schema = recordSchema(fields, required)
  app.get(base, requireAuth, requireStaff, wrap((_req, res) => {
    res.json({ items: db.prepare(`SELECT * FROM ${table} ORDER BY id`).all() })
  }))
  app.post(base, requireAuth, requireStaff, validate(schema), wrap((req, res) => {
    const id = table === 'drivers' && req.body.code ? req.body.code : `${idPrefix}-${Date.now()}`
    const names = ['id', ...fields]
    try {
      db.prepare(`INSERT INTO ${table} (${names.map((n) => `"${n}"`).join(',')}) VALUES (${names.map(() => '?').join(',')})`)
        .run(id, ...fields.map((f) => req.body[f] ?? ''))
    } catch (e: any) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'A record with this unique value already exists' })
      throw e
    }
    if (table === 'drivers') syncDriverUser(req.body, id)
    audit(req.user!.id, 'create', table, id)
    res.status(201).json({ item: db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) })
  }))
  app.put(`${base}/:id`, requireAuth, requireStaff, validate(schema), wrap((req, res) => {
    const existing = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(String(req.params.id))
    if (!existing) return res.status(404).json({ error: 'Not found' })
    try {
      db.prepare(`UPDATE ${table} SET ${fields.map((f) => `"${f}" = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`)
        .run(...fields.map((f) => req.body[f] ?? ''), String(req.params.id))
    } catch (e: any) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'A record with this unique value already exists' })
      throw e
    }
    if (table === 'drivers') syncDriverUser(req.body, String(req.params.id))
    audit(req.user!.id, 'update', table, String(req.params.id))
    res.json({ item: db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(String(req.params.id)) })
  }))
  app.delete(`${base}/:id`, requireAuth, requireStaff, wrap((req, res) => {
    const info = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(String(req.params.id))
    if (!info.changes) return res.status(404).json({ error: 'Not found' })
    audit(req.user!.id, 'delete', table, String(req.params.id))
    res.json({ ok: true })
  }))
}
/** Keep the driver's login account in sync with the driver profile email/name. */
function syncDriverUser(driver: Record<string, string>, driverId: string) {
  const email = driver.email.trim().toLowerCase()
  const existing = db.prepare('SELECT id FROM users WHERE driver_id = ?').get(driverId) as any
  if (existing) {
    db.prepare('UPDATE users SET email = ?, name = ? WHERE id = ?').run(email, driver.name, existing.id)
  } else {
    db.prepare('INSERT INTO users (email, password_hash, name, role, driver_id) VALUES (?, ?, ?, ?, ?)')
      .run(email, bcrypt.hashSync(process.env.SEED_DRIVER_PASSWORD || 'driver123', 12), driver.name, 'driver', driverId)
  }
}
crud('vehicles', VEHICLE_FIELDS, ['regNo', 'name', 'capacity'], 'BUS')
crud('drivers', DRIVER_FIELDS, ['code', 'name', 'email', 'mobile', 'licenceNo', 'licenceExpiry'], 'DRV')

// ---------- Driver self-service ----------
app.get('/api/driver/me', requireAuth, requireDriver, wrap((req, res) => {
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(req.user!.driverId) as any
  if (!driver) return res.status(404).json({ error: 'Driver profile not found' })
  const bus = driver.assignedBus
    ? db.prepare('SELECT * FROM vehicles WHERE regNo = ?').get(driver.assignedBus) : null
  const complaints = db.prepare('SELECT * FROM complaints WHERE driver_id = ? ORDER BY created_at DESC, id DESC').all(req.user!.driverId)
  res.json({ driver, bus: bus ?? null, complaints: complaints.map(mapComplaint) })
}))

// ---------- Complaints ----------
function mapComplaint(c: any) {
  const driver = db.prepare('SELECT name FROM drivers WHERE id = ?').get(c.driver_id) as any
  return { id: c.id, driverId: c.driver_id, driverName: driver?.name ?? '', category: c.category, priority: c.priority,
    bus: c.bus, description: c.description, status: c.status, reply: c.reply, createdAt: String(c.created_at).slice(0, 10) }
}
app.get('/api/complaints', requireAuth, wrap((req, res) => {
  const rows = req.user!.role === 'driver'
    ? db.prepare('SELECT * FROM complaints WHERE driver_id = ? ORDER BY created_at DESC, id DESC').all(req.user!.driverId)
    : db.prepare('SELECT * FROM complaints ORDER BY created_at DESC, id DESC').all()
  res.json({ items: rows.map(mapComplaint) })
}))
app.post('/api/complaints', requireAuth, requireDriver,
  validate(z.object({
    category: z.enum(['Vehicle', 'Route', 'Passenger', 'Schedule', 'Other']),
    priority: z.enum(['Low', 'Normal', 'High', 'Critical']),
    bus: z.string().trim().max(100).optional().default(''),
    description: z.string().trim().min(3).max(2000),
  })),
  wrap((req, res) => {
    const driver = db.prepare('SELECT assignedBus FROM drivers WHERE id = ?').get(req.user!.driverId) as any
    const next = (db.prepare("SELECT COALESCE(MAX(CAST(substr(id, 5) AS INTEGER)), 0) + 1 AS n FROM complaints").get() as any).n
    const id = `CMP-${String(next).padStart(4, '0')}`
    db.prepare('INSERT INTO complaints (id, driver_id, category, priority, bus, description) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, req.user!.driverId, req.body.category, req.body.priority, req.body.bus || driver?.assignedBus || '', req.body.description)
    audit(req.user!.id, 'create', 'complaints', id)
    res.status(201).json({ item: mapComplaint(db.prepare('SELECT * FROM complaints WHERE id = ?').get(id)) })
  }))
app.patch('/api/complaints/:id', requireAuth, requireStaff,
  validate(z.object({
    status: z.enum(['Open', 'In Progress', 'Resolved', 'Closed']),
    reply: z.string().trim().max(2000).optional().default(''),
  })),
  wrap((req, res) => {
    const info = db.prepare("UPDATE complaints SET status = ?, reply = ?, updated_at = datetime('now') WHERE id = ?")
      .run(req.body.status, req.body.reply, String(req.params.id))
    if (!info.changes) return res.status(404).json({ error: 'Not found' })
    audit(req.user!.id, 'update', 'complaints', String(req.params.id), req.body.status)
    res.json({ item: mapComplaint(db.prepare('SELECT * FROM complaints WHERE id = ?').get(String(req.params.id))) })
  }))

// ---------- Dashboard (staff) ----------
app.get('/api/dashboard', requireAuth, requireStaff, wrap((_req, res) => {
  const vehicles = db.prepare('SELECT * FROM vehicles').all() as any[]
  const drivers = db.prepare('SELECT * FROM drivers').all() as any[]
  const complaints = db.prepare('SELECT * FROM complaints').all() as any[]
  const days = (d: string) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : 99999)
  const expiry = (v: any) => [v.insuranceExpiry, v.fcExpiry, v.permitExpiry, v.pucExpiry].filter(Boolean).sort()[0] as string | undefined
  res.json({ stats: {
    totalBuses: vehicles.length,
    activeBuses: vehicles.filter((v) => v.status === 'Active').length,
    underMaintenance: vehicles.filter((v) => v.status === 'Under Maintenance').length,
    inactiveRetired: vehicles.filter((v) => ['Inactive', 'Retired'].includes(v.status)).length,
    accidentHold: vehicles.filter((v) => v.status === 'Accident Hold').length,
    totalSeats: vehicles.reduce((s, v) => s + (+v.capacity || 0), 0),
    documentsExpiring: vehicles.filter((v) => { const e = expiry(v); return e && days(e) >= 0 && days(e) <= 30 }).length,
    documentsExpired: vehicles.filter((v) => { const e = expiry(v); return e && days(e) < 0 }).length,
    totalDrivers: drivers.length,
    driversAvailable: drivers.filter((d) => d.availability === 'Available').length,
    licencesExpiring: drivers.filter((d) => days(d.licenceExpiry) >= 0 && days(d.licenceExpiry) <= 30).length,
    openComplaints: complaints.filter((c) => ['Open', 'In Progress'].includes(c.status)).length,
  } })
}))

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// Serve built frontend in production (npm start).
const dist = resolve('dist')
if (existsSync(resolve(dist, 'index.html'))) {
  app.use(express.static(dist))
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(resolve(dist, 'index.html')))
}

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

app.listen(PORT, () => console.log(`Campus Transport API on http://localhost:${PORT}`))

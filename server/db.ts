import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import bcrypt from 'bcryptjs'
import { VEHICLE_FIELDS, DRIVER_FIELDS } from './fields.js'
import { SEED_BUSES, SEED_DRIVERS, SEED_COMPLAINTS } from '../src/data.js'

const dbPath = resolve(process.env.DATABASE_PATH || 'data/campus-transport.db')
mkdirSync(dirname(dbPath), { recursive: true })
export const db = new DatabaseSync(dbPath)
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

const cols = (fields: readonly string[]) => fields.map((f) => `"${f}" TEXT NOT NULL DEFAULT ''`).join(', ')
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','driver')),
  driver_id TEXT REFERENCES drivers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY, ${cols(VEHICLE_FIELDS)},
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS drivers (id TEXT PRIMARY KEY, ${cols(DRIVER_FIELDS)},
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  category TEXT NOT NULL, priority TEXT NOT NULL, bus TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Open',
  reply TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT,
  detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_vehicles_regNo ON vehicles(regNo);
CREATE UNIQUE INDEX IF NOT EXISTS idx_drivers_code ON drivers(code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_drivers_email ON drivers(email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_drivers_licenceNo ON drivers(licenceNo);
`)

// Migration for existing databases: add image columns and backfill mock images.
function ensureColumn(table: string, column: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN "${column}" TEXT NOT NULL DEFAULT ''`)
  }
}
ensureColumn('vehicles', 'image')
ensureColumn('drivers', 'photo')
for (const bus of SEED_BUSES) {
  db.prepare("UPDATE vehicles SET image = ? WHERE id = ? AND (image IS NULL OR image = '')").run(bus.image, bus.id)
}
for (const driver of SEED_DRIVERS) {
  db.prepare("UPDATE drivers SET photo = ? WHERE id = ? AND (photo IS NULL OR photo = '')").run(driver.photo, driver.id)
}
// Any other existing records without an image get a generic mock so lists never look empty.
db.exec("UPDATE vehicles SET image = '/images/buses/bus-01.svg' WHERE image IS NULL OR image = ''")
db.exec("UPDATE drivers SET photo = '/images/drivers/driver-1.svg' WHERE photo IS NULL OR photo = ''")

export function audit(userId: number | null, action: string, entity: string, entityId?: string, detail = '') {
  db.prepare('INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)')
    .run(userId, action, entity, entityId ?? null, detail)
}

function insertRecord(table: string, fields: readonly string[], record: Record<string, string>) {
  const names = ['id', ...fields]
  db.prepare(`INSERT INTO ${table} (${names.map((n) => `"${n}"`).join(',')}) VALUES (${names.map(() => '?').join(',')})`)
    .run(...names.map((n) => record[n] ?? ''))
}

/** Seed demo data (hashed passwords) only when the database is empty. */
export function seedIfEmpty() {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c
  if (count > 0) return false
  for (const bus of SEED_BUSES) insertRecord('vehicles', VEHICLE_FIELDS, bus)
  for (const driver of SEED_DRIVERS) insertRecord('drivers', DRIVER_FIELDS, driver)
  const addUser = db.prepare('INSERT INTO users (email, password_hash, name, role, driver_id) VALUES (?, ?, ?, ?, ?)')
  const hash = (pw: string) => bcrypt.hashSync(pw, 12)
  addUser.run('admin@college.edu', hash(process.env.SEED_ADMIN_PASSWORD || 'admin123'), 'Transport Admin', 'admin', null)
  addUser.run('manager@college.edu', hash(process.env.SEED_MANAGER_PASSWORD || 'manager123'), 'Transport Manager', 'manager', null)
  for (const driver of SEED_DRIVERS) {
    addUser.run(driver.email, hash(process.env.SEED_DRIVER_PASSWORD || 'driver123'), driver.name, 'driver', driver.id)
  }
  const addComplaint = db.prepare(
    'INSERT INTO complaints (id, driver_id, category, priority, bus, description, status, reply, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const c of SEED_COMPLAINTS) {
    addComplaint.run(c.id, c.driverId, c.category, c.priority, c.bus, c.description, c.status, c.reply, c.createdAt)
  }
  audit(null, 'seed', 'database', undefined, 'Demo data seeded')
  return true
}

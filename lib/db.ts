import * as SQLite from 'expo-sqlite';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function openDB() {
  if (dbInstance) return dbInstance;
  
  const db = await SQLite.openDatabaseAsync('synapse.db');
  dbInstance = db;
  
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      type TEXT DEFAULT 'boolean',
      updated_at INTEGER NOT NULL,
      status TEXT DEFAULT 'active'
    );
    
    CREATE TABLE IF NOT EXISTS check_ins (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL,
      date_str TEXT NOT NULL,
      value INTEGER DEFAULT 1,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (habit_id) REFERENCES habits (id)
    );
    
    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload TEXT,
      created_at INTEGER NOT NULL
    );
  `);
  
  return db;
}

export async function addLocalHabit(id: string, title: string, type: string = 'boolean') {
  const db = await openDB();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO habits (id, title, type, updated_at, status) VALUES (?, ?, ?, ?, ?)',
    [id, title, type, now, 'active']
  );
  
  await queueSync('habits', id, 'INSERT', { id, title, type, updated_at: now, status: 'active' });
}

export async function addLocalCheckIn(id: string, habit_id: string, date_str: string, value: number = 1) {
  const db = await openDB();
  const now = Date.now();
  await db.runAsync(
    'INSERT OR REPLACE INTO check_ins (id, habit_id, date_str, value, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, habit_id, date_str, value, now]
  );
  
  await queueSync('check_ins', id, 'INSERT_OR_UPDATE', { id, habit_id, date_str, value, updated_at: now });
}

export async function queueSync(table_name: string, record_id: string, operation: string, payload: any) {
  const db = await openDB();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO sync_queue (table_name, record_id, operation, payload, created_at) VALUES (?, ?, ?, ?, ?)',
    [table_name, record_id, operation, JSON.stringify(payload), now]
  );
}

export async function getLocalHabits() {
  const db = await openDB();
  return await db.getAllAsync('SELECT * FROM habits WHERE status = "active"');
}

export async function getLocalCheckIns() {
  const db = await openDB();
  return await db.getAllAsync('SELECT * FROM check_ins');
}

export async function removeLocalCheckIn(id: string) {
  const db = await openDB();
  await db.runAsync('DELETE FROM check_ins WHERE id = ?', [id]);
  await queueSync('check_ins', id, 'DELETE', { id });
}

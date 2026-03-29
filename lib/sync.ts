import { supabase } from './supabase';
import { openDB } from './db';

export async function processSyncQueue() {
  const db = await openDB();
  
  // Get all pending sync actions
  const queue = await db.getAllAsync('SELECT * FROM sync_queue ORDER BY created_at ASC');
  
  if (!queue || queue.length === 0) return;

  for (const item of queue as any[]) {
    try {
      const payload = JSON.parse(item.payload);
      let error = null;
      
      if (item.operation === 'INSERT' || item.operation === 'INSERT_OR_UPDATE') {
        const { error: upsertError } = await supabase
          .from(item.table_name)
          .upsert(payload, { onConflict: 'id' });
        error = upsertError;
      } else if (item.operation === 'DELETE') {
        const { error: deleteError } = await supabase
          .from(item.table_name)
          .delete()
          .eq('id', item.record_id);
        error = deleteError;
      }
      
      if (!error) {
        // Successfully synced to Supabase, remove from local queue
        await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [item.id]);
      } else {
        console.error('Remote sync error for item:', item.id, error);
        // Break to prevent ordering issues, will retry next process cycle
        break; 
      }
    } catch (e) {
      console.error('Queue parsing/processing error:', e);
      break;
    }
  }
}

export async function pullFromSupabase() {
  const db = await openDB();
  
  // Fetch active habits from remote
  const { data: habits, error: habitsErr } = await supabase.from('habits').select('*');
  if (!habitsErr && habits) {
    for (const h of habits) {
      await db.runAsync(
        'INSERT OR REPLACE INTO habits (id, title, type, updated_at, status) VALUES (?, ?, ?, ?, ?)',
        [h.id, h.title, h.type, h.updated_at, h.status]
      );
    }
  }
  
  // Fetch check-ins from remote
  const { data: checkIns, error: checkInsErr } = await supabase.from('check_ins').select('*');
  if (!checkInsErr && checkIns) {
    for (const c of checkIns) {
      await db.runAsync(
        'INSERT OR REPLACE INTO check_ins (id, habit_id, date_str, value, updated_at) VALUES (?, ?, ?, ?, ?)',
        [c.id, c.habit_id, c.date_str, c.value, c.updated_at]
      );
    }
  }
}

export async function syncAll() {
  // Push local changes up first
  await processSyncQueue();
  // Document "Last Write Wins" by overriding local DB conflicts with remote ones on pull
  await pullFromSupabase();
}

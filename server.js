const path = require('path');
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const db = new Database(path.join(__dirname, 'todos.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

app.use(cors());
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function rowToTodo(row) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    created_at: row.created_at,
  };
}

app.get('/api/todos', (req, res) => {
  try {
    const rows = db.prepare('SELECT id, title, completed, created_at FROM todos ORDER BY id DESC').all();
    res.json({ ok: true, todos: rows.map(rowToTodo) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Database error' });
  }
});

app.post('/api/todos', (req, res) => {
  const title = (req.body && req.body.title) ? String(req.body.title).trim() : '';
  if (!title) {
    return res.status(400).json({ ok: false, error: 'Title is required' });
  }
  try {
    const info = db.prepare('INSERT INTO todos (title) VALUES (?)').run(title);
    const row = db.prepare('SELECT id, title, completed, created_at FROM todos WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, todo: rowToTodo(row) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Database error' });
  }
});

app.patch('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ ok: false, error: 'Invalid id' });
  }
  const patch = req.body || {};
  const existing = db.prepare('SELECT id, title, completed, created_at FROM todos WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ ok: false, error: 'Not found' });
  }
  let title = existing.title;
  let completed = existing.completed;
  if (typeof patch.title === 'string') {
    const t = patch.title.trim();
    if (!t) return res.status(400).json({ ok: false, error: 'Title cannot be empty' });
    title = t;
  }
  if (typeof patch.completed === 'boolean') {
    completed = patch.completed ? 1 : 0;
  }
  try {
    db.prepare('UPDATE todos SET title = ?, completed = ? WHERE id = ?').run(title, completed, id);
    const row = db.prepare('SELECT id, title, completed, created_at FROM todos WHERE id = ?').get(id);
    res.json({ ok: true, todo: rowToTodo(row) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Database error' });
  }
});

app.delete('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ ok: false, error: 'Invalid id' });
  }
  try {
    const info = db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ ok: false, error: 'Not found' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Database error' });
  }
});

app.listen(PORT, () => {
  console.log(`Todo app: http://localhost:${PORT}`);
  console.log(`SQLite: ${path.join(__dirname, 'todos.db')}`);
});

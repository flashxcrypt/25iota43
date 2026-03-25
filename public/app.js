const API = `${window.location.origin}/api`;

const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const formEl = document.getElementById('addForm');
const inputEl = document.getElementById('titleInput');
const errEl = document.getElementById('errMsg');
const countPill = document.getElementById('countPill');

function showError(msg) {
  if (!msg) {
    errEl.hidden = true;
    errEl.textContent = '';
    return;
  }
  errEl.textContent = msg;
  errEl.hidden = false;
}

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data.error || res.statusText || 'Request failed';
    throw new Error(err);
  }
  return data;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function render(todos) {
  listEl.innerHTML = '';
  const open = todos.filter((t) => !t.completed).length;
  countPill.textContent = `${open} open`;

  if (todos.length === 0) {
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;

  for (const t of todos) {
    const li = document.createElement('li');
    li.className = 'item' + (t.completed ? ' done' : '');
    li.dataset.id = String(t.id);

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'item-check';
    cb.checked = t.completed;
    cb.setAttribute('aria-label', 'Mark complete');
    cb.addEventListener('change', async () => {
      try {
        await fetchJSON(`${API}/todos/${t.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ completed: cb.checked }),
        });
        await load();
      } catch (e) {
        showError(e.message);
        cb.checked = !cb.checked;
      }
    });

    const body = document.createElement('div');
    body.className = 'item-body';
    const title = document.createElement('p');
    title.className = 'item-title';
    title.textContent = t.title;
    const meta = document.createElement('p');
    meta.className = 'item-meta';
    meta.textContent = formatDate(t.created_at);
    body.append(title, meta);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn icon';
    del.setAttribute('aria-label', 'Delete');
    del.textContent = '✕';
    del.addEventListener('click', async () => {
      if (!confirm('Delete this task?')) return;
      try {
        await fetchJSON(`${API}/todos/${t.id}`, { method: 'DELETE' });
        await load();
        showError('');
      } catch (e) {
        showError(e.message);
      }
    });

    li.append(cb, body, del);
    listEl.appendChild(li);
  }
}

async function load() {
  showError('');
  try {
    const data = await fetchJSON(`${API}/todos`);
    render(data.todos || []);
  } catch (e) {
    showError(e.message);
    render([]);
  }
}

formEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = inputEl.value.trim();
  if (!title) return;
  showError('');
  try {
    await fetchJSON(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    inputEl.value = '';
    await load();
  } catch (err) {
    showError(err.message);
  }
});

load();

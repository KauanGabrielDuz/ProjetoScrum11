/* === Kanban - Projeto_Scrum1011 ===
   Banco interno (localStorage)
   Autor: Kauan Gabriel
*/

// ---------- CONFIG ----------
const STORAGE_KEY = 'kanban_data_1011';

const DEFAULT_DB = {
  columns: [
    { id: 'todo', name: 'A Fazer' },
    { id: 'doing', name: 'Em Progresso' },
    { id: 'done', name: 'Concluído' }
  ],
  tasks: []
};

// ---------- HELPERS ----------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const uid = (prefix='t') => prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = (obj) => JSON.parse(JSON.stringify(obj));

function loadDB() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) {
    saveDB(DEFAULT_DB);
    return clone(DEFAULT_DB);
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    console.error('Erro ao ler DB:', e);
    saveDB(DEFAULT_DB);
    return clone(DEFAULT_DB);
  }
}

function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// ---------- ESTADO ----------
let DB = loadDB();
let filterText = "";

// ---------- RENDERIZAÇÃO ----------
function renderBoard() {
  const board = $('#board');
  board.innerHTML = '';

  DB.columns.forEach(col => {
    // Criar coluna
    const column = document.createElement('div');
    column.className = 'column';
    column.innerHTML = `
      <div class="col-header">
        <h3 class="col-title">${col.name}</h3>
        <div class="col-count">0</div>
      </div>
      <div class="task-list" data-column-id="${col.id}"></div>
    `;

    // Adicionar tarefas dessa coluna
    const list = column.querySelector('.task-list');
    let tasks = DB.tasks.filter(t => t.columnId === col.id);
    if (filterText) {
      const q = filterText.toLowerCase();
      tasks = tasks.filter(t =>
        (t.title + ' ' + (t.description || '')).toLowerCase().includes(q)
      );
    }

    tasks.forEach(task => list.appendChild(renderTask(task)));
    column.querySelector('.col-count').textContent = tasks.length;
    board.appendChild(column);
  });

  populateColumnSelect();
}

function renderTask(task) {
  const el = document.createElement('article');
  el.className = 'task';
  el.draggable = true;
  el.dataset.taskId = task.id;
  el.innerHTML = `
    <div class="task-main">
      <div class="task-title">${task.title}</div>
      <div class="task-desc">${task.description || ''}</div>
    </div>
    <div class="task-actions">
      <button class="btn-edit" title="Editar">✏️</button>
      <button class="btn-delete" title="Excluir">🗑️</button>
    </div>
  `;

  // Eventos
  el.querySelector('.btn-delete').onclick = () => {
    if (confirm('Excluir tarefa?')) deleteTask(task.id);
  };
  el.querySelector('.btn-edit').onclick = () => editTask(task.id);
  addDragEvents(el);
  return el;
}

function populateColumnSelect() {
  const sel = $('#task-column');
  sel.innerHTML = '';
  DB.columns.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    sel.appendChild(opt);
  });
}

// ---------- CRUD ----------
function addTask(title, desc, columnId) {
  const newTask = {
    id: uid(),
    title: title.trim(),
    description: desc.trim(),
    columnId
  };
  DB.tasks.push(newTask);
  saveDB(DB);
  renderBoard();
}

function deleteTask(id) {
  DB.tasks = DB.tasks.filter(t => t.id !== id);
  saveDB(DB);
  renderBoard();
}

function editTask(id) {
  const t = DB.tasks.find(x => x.id === id);
  if (!t) return;
  const newTitle = prompt('Novo título:', t.title);
  if (newTitle === null) return;
  const newDesc = prompt('Nova descrição:', t.description || '');
  t.title = newTitle.trim();
  t.description = newDesc.trim();
  saveDB(DB);
  renderBoard();
}

// ---------- DRAG & DROP ----------
function addDragEvents(task) {
  task.addEventListener('dragstart', (e) => {
    task.classList.add('dragging');
    e.dataTransfer.setData('text/plain', task.dataset.taskId);
  });
  task.addEventListener('dragend', () => {
    task.classList.remove('dragging');
  });
}

document.addEventListener('dragover', (e) => {
  e.preventDefault();
  const list = e.target.closest('.task-list');
  if (!list) return;
  const dragging = document.querySelector('.dragging');
  if (!dragging) return;
  const after = getDragAfterElement(list, e.clientY);
  if (after == null) list.appendChild(dragging);
  else list.insertBefore(dragging, after);
});

document.addEventListener('drop', (e) => {
  e.preventDefault();
  const list = e.target.closest('.task-list');
  if (!list) return;
  const colId = list.dataset.columnId;
  const taskIds = Array.from(list.querySelectorAll('.task')).map(el => el.dataset.taskId);

  taskIds.forEach((id) => {
    const t = DB.tasks.find(x => x.id === id);
    if (t) t.columnId = colId;
  });

  saveDB(DB);
  renderBoard();
});

function getDragAfterElement(container, y) {
  const elements = [...container.querySelectorAll('.task:not(.dragging)')];
  return elements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) return { offset, element: child };
    else return closest;
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

// ---------- BUSCA & RESET ----------
$('#search').addEventListener('input', (e) => {
  filterText = e.target.value;
  renderBoard();
});

$('#reset-data').onclick = () => {
  if (confirm('Deseja apagar todas as tarefas?')) {
    DB = clone(DEFAULT_DB);
    saveDB(DB);
    renderBoard();
  }
};

// ---------- BOTÕES ----------
$('#create-task').onclick = () => {
  const title = $('#task-title').value.trim();
  const desc = $('#task-desc').value.trim();
  const columnId = $('#task-column').value;
  if (!title) {
    alert('Digite um título para a tarefa.');
    return;
  }
  addTask(title, desc, columnId);
  $('#task-title').value = '';
  $('#task-desc').value = '';
};

// ---------- EXPORTAR / IMPORTAR ----------
$('#btn-export').onclick = () => {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kanban_export.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

$('#btn-import').onclick = () => $('#file-input').click();

$('#file-input').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (!imported.columns || !imported.tasks) throw new Error('Formato inválido');
      DB = imported;
      saveDB(DB);
      renderBoard();
      alert('Importado com sucesso!');
    } catch (err) {
      alert('Erro: ' + err.message);
    }
  };
  reader.readAsText(file);
};

// ---------- INICIALIZAÇÃO ----------
function init() {
  renderBoard();
  populateColumnSelect();
}

init();

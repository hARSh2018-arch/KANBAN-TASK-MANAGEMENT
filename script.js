
const COLORS = ['#4f8ef7','#f7a94f','#4ff7a9','#c44ff7','#f74f6a','#4fd4f7','#f7f74f','#f74fc4'];
let selectedColor = COLORS[0];

const defaultColumns = [
  { id: 'todo',       name: 'Todo',        color: '#4f8ef7' },
  { id: 'inprogress', name: 'In Progress', color: '#f7a94f' },
  { id: 'done',       name: 'Done',        color: '#4ff7a9' },
];

const defaultTasks = [
  { id: uid(), title: 'Design system setup',  desc: 'Configure color tokens and typography scale.', priority: 'high', colId: 'todo',       created: Date.now() - 86400000*2 },
  { id: uid(), title: 'API integration',       desc: 'Connect frontend to backend endpoints.',        priority: 'med',  colId: 'inprogress', created: Date.now() - 86400000 },
  { id: uid(), title: 'Write unit tests',      desc: 'Coverage for core utility functions.',          priority: 'low',  colId: 'todo',       created: Date.now() - 86400000 },
  { id: uid(), title: 'Deploy to staging',     desc: '',                                              priority: 'none', colId: 'done',       created: Date.now() - 3600000 },
];

let state = loadState();
let dragTaskId     = null;
let taskModalMode  = null; 
let taskModalColId = null;
let taskModalTaskId = null;

function uid() {
  return '_' + Math.random().toString(36).slice(2, 11);
}

function loadState() {
  try {
    const saved = localStorage.getItem('kanban_state_v2');
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return { columns: defaultColumns, tasks: defaultTasks, theme: 'dark', preview: 'desktop' };
}

function saveState() {
  try { localStorage.setItem('kanban_state_v2', JSON.stringify(state)); } catch (e) {}
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : '');
  const themeBtn = document.getElementById('themeBtn');
  themeBtn.textContent = state.theme === 'light' ? 'Dark' : 'Light';
  themeBtn.title = state.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
}

function applyPreview() {
  const previewBtn = document.getElementById('previewBtn');
  const mode = state.preview || 'desktop';
  if (mode === 'desktop') {
    document.documentElement.removeAttribute('data-preview');
  } else {
    document.documentElement.setAttribute('data-preview', mode);
  }
  const label = mode.charAt(0).toUpperCase() + mode.slice(1);
  previewBtn.textContent = `Preview: ${label}`;
  previewBtn.title = `Preview ${label} layout`;
}

function togglePreview() {
  const order = ['desktop', 'tablet', 'mobile'];
  const idx = order.indexOf(state.preview || 'desktop');
  state.preview = order[(idx + 1) % order.length];
  applyPreview();
  saveState();
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme();
  saveState();
}

function getFilteredTasks(colId) {
  const q   = document.getElementById('searchInput').value.trim().toLowerCase();
  const pri = document.getElementById('filterPriority').value;
  return state.tasks.filter(t => {
    if (t.colId !== colId) return false;
    if (q && !t.title.toLowerCase().includes(q) && !(t.desc || '').toLowerCase().includes(q)) return false;
    if (pri && t.priority !== pri) return false;
    return true;
  });
}


function renderBoard() {
  const board = document.getElementById('board');
  board.innerHTML = '';

  state.columns.forEach(col => {
    board.appendChild(renderColumn(col));
  });

  const addColCard = document.createElement('div');
  addColCard.className = 'add-column-card';
  addColCard.innerHTML = `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 5v14M5 12h14"/>
    </svg>
    <span>Add Column</span>
  `;
  addColCard.onclick = openAddColumnModal;
  board.appendChild(addColCard);
}

function renderColumn(col) {
  const tasks      = getFilteredTasks(col.id);
  const totalCount = state.tasks.filter(t => t.colId === col.id).length;

  const el = document.createElement('div');
  el.className     = 'column';
  el.dataset.colId = col.id;
  el.style.setProperty('--col-accent', col.color);

  el.addEventListener('dragover',  onColDragOver);
  el.addEventListener('dragleave', onColDragLeave);
  el.addEventListener('drop',      onColDrop);


  const hdr = document.createElement('div');
  hdr.className = 'col-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'col-title-wrap';

  const dot = document.createElement('div');
  dot.className    = 'col-indicator';
  dot.style.background = col.color;

  const nameSpan = document.createElement('span');
  nameSpan.textContent = col.name;
  nameSpan.style.cursor = 'pointer';
  nameSpan.title  = 'Click to rename';
  nameSpan.onclick = () => startRenameColumn(col.id, nameSpan);

  titleWrap.appendChild(dot);
  titleWrap.appendChild(nameSpan);

  const badge = document.createElement('div');
  badge.className   = 'col-badge';
  badge.textContent = totalCount;

  const actions = document.createElement('div');
  actions.className = 'col-actions';
  actions.innerHTML = `
    <button class="col-btn danger" title="Delete column" onclick="deleteColumn('${col.id}')">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="3 6 5 6 21 6"/>
        <path d="M19 6l-1 14H6L5 6"/>
        <path d="M10 11v6M14 11v6"/>
        <path d="M9 6V4h6v2"/>
      </svg>
    </button>
  `;

  hdr.appendChild(titleWrap);
  hdr.appendChild(badge);
  hdr.appendChild(actions);

  const taskList = document.createElement('div');
  taskList.className     = 'col-tasks';
  taskList.dataset.colId = col.id;

  if (tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const hasFilter = document.getElementById('searchInput').value || document.getElementById('filterPriority').value;
    empty.innerHTML = `
      <div class="empty-state-icon">${hasFilter ? 'SEARCH' : 'TASKS'}</div>
      ${hasFilter ? 'No matching tasks' : 'Drop tasks here<br>or add a new one'}
    `;
    taskList.appendChild(empty);
  } else {
    tasks.forEach(task => taskList.appendChild(renderTaskCard(task, col.color)));
  }

  const footer = document.createElement('div');
  footer.className = 'col-footer';
  footer.innerHTML = `
    <button class="add-task-btn" onclick="openAddTaskModal('${col.id}')">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M12 5v14M5 12h14"/>
      </svg>
      Add task
    </button>
  `;

  el.appendChild(hdr);
  el.appendChild(taskList);
  el.appendChild(footer);
  return el;
}

function renderTaskCard(task, colColor) {
  const el = document.createElement('div');
  el.className       = 'task-card';
  el.draggable       = true;
  el.dataset.taskId  = task.id;
  el.style.setProperty('--col-accent', colColor);

  el.addEventListener('dragstart', onTaskDragStart);
  el.addEventListener('dragend',   onTaskDragEnd);

  const priClass = { high: 'pri-high', med: 'pri-med', low: 'pri-low', none: 'pri-none' };
  const priLabel = { high: 'High',     med: 'Medium',  low: 'Low',     none: '-' };
  const date     = new Date(task.created).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  el.innerHTML = `
    <div class="card-top">
      <div class="card-title">${escHtml(task.title)}</div>
      <div class="card-actions">
        <button class="card-btn" title="Edit" onclick="openEditTaskModal('${task.id}')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="card-btn del" title="Delete" onclick="deleteTask('${task.id}')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
          </svg>
        </button>
      </div>
    </div>
    ${task.desc ? `<div class="card-desc">${escHtml(task.desc)}</div>` : ''}
    <div class="card-footer">
      <span class="priority-tag ${priClass[task.priority]}">${priLabel[task.priority]}</span>
      <span class="card-date">${date}</span>
    </div>
  `;
  return el;
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// DRAG & DROP
function onTaskDragStart(e) {
  dragTaskId = e.currentTarget.dataset.taskId;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onTaskDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.column.drag-over').forEach(c => c.classList.remove('drag-over'));
  dragTaskId = null;
}

function onColDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('drag-over');
}

function onColDragLeave(e) {
  if (!e.currentTarget.contains(e.relatedTarget)) {
    e.currentTarget.classList.remove('drag-over');
  }
}

function onColDrop(e) {
  e.preventDefault();
  const col = e.currentTarget;
  col.classList.remove('drag-over');
  if (!dragTaskId) return;

  const task     = state.tasks.find(t => t.id === dragTaskId);
  if (!task) return;

  const newColId = col.dataset.colId;
  if (task.colId === newColId) return;

  const newCol   = state.columns.find(c => c.id === newColId);
  task.colId     = newColId;
  saveState();
  renderBoard();
  toast(`Moved to "${newCol ? newCol.name : newColId}"`);
}

// TASK MODAL
function openAddTaskModal(colId) {
  taskModalMode  = 'add';
  taskModalColId = colId;
  taskModalTaskId = null;
  document.getElementById('taskModalTitle').textContent = 'New Task';
  document.getElementById('taskTitle').value    = '';
  document.getElementById('taskDesc').value     = '';
  document.getElementById('taskPriority').value = 'none';
  document.getElementById('taskModal').style.display = 'flex';
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}

function openEditTaskModal(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  taskModalMode   = 'edit';
  taskModalTaskId = taskId;
  document.getElementById('taskModalTitle').textContent = 'Edit Task';
  document.getElementById('taskTitle').value    = task.title;
  document.getElementById('taskDesc').value     = task.desc || '';
  document.getElementById('taskPriority').value = task.priority || 'none';
  document.getElementById('taskModal').style.display = 'flex';
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}

function closeTaskModal(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('taskModal').style.display = 'none';
}

function saveTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { document.getElementById('taskTitle').focus(); return; }
  const desc     = document.getElementById('taskDesc').value.trim();
  const priority = document.getElementById('taskPriority').value;

  if (taskModalMode === 'add') {
    state.tasks.push({ id: uid(), title, desc, priority, colId: taskModalColId, created: Date.now() });
    toast('Task created');
  } else {
    const task = state.tasks.find(t => t.id === taskModalTaskId);
    if (task) { task.title = title; task.desc = desc; task.priority = priority; }
    toast('Task updated');
  }

  saveState();
  renderBoard();
  document.getElementById('taskModal').style.display = 'none';
}

function deleteTask(taskId) {
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  saveState();
  renderBoard();
  toast('Task deleted');
}

// COLUMN MODAL
function openAddColumnModal() {
  selectedColor = COLORS[0];
  document.getElementById('colName').value = '';
  renderSwatches();
  document.getElementById('columnModal').style.display = 'flex';
  setTimeout(() => document.getElementById('colName').focus(), 50);
}

function closeColumnModal(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('columnModal').style.display = 'none';
}

function renderSwatches() {
  const wrap = document.getElementById('colorSwatches');
  wrap.innerHTML = '';
  COLORS.forEach(c => {
    const s = document.createElement('div');
    s.className        = 'swatch' + (c === selectedColor ? ' selected' : '');
    s.style.background = c;
    s.onclick          = () => { selectedColor = c; renderSwatches(); };
    wrap.appendChild(s);
  });
}

function saveColumn() {
  const name = document.getElementById('colName').value.trim();
  if (!name) { document.getElementById('colName').focus(); return; }
  state.columns.push({ id: uid(), name, color: selectedColor });
  saveState();
  renderBoard();
  document.getElementById('columnModal').style.display = 'none';
  toast(`Column "${name}" added`);
}

function deleteColumn(colId) {
  const col       = state.columns.find(c => c.id === colId);
  const taskCount = state.tasks.filter(t => t.colId === colId).length;
  if (taskCount > 0 && !confirm(`Delete "${col.name}" and its ${taskCount} task(s)?`)) return;
  state.columns = state.columns.filter(c => c.id !== colId);
  state.tasks   = state.tasks.filter(t => t.colId !== colId);
  saveState();
  renderBoard();
  toast('Column deleted');
}

// RENAME COLUMN
function startRenameColumn(colId, nameSpan) {
  const col = state.columns.find(c => c.id === colId);
  const inp = document.createElement('input');
  inp.type      = 'text';
  inp.className = 'col-name-input';
  inp.value     = col.name;
  nameSpan.replaceWith(inp);
  inp.focus();
  inp.select();

  const finish = () => {
    const v = inp.value.trim();
    if (v) col.name = v;
    saveState();
    renderBoard();
  };
  inp.onblur   = finish;
  inp.onkeydown = e => {
    if (e.key === 'Enter')  { e.preventDefault(); finish(); }
    if (e.key === 'Escape') { renderBoard(); }
  };
}

// TOAST
function toast(msg) {
  const container = document.getElementById('toastContainer');
  const el        = document.createElement('div');
  el.className    = 'toast';
  el.innerHTML    = `<span>*</span> ${msg}`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// KEYBOARD SHORTCUTS
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('taskModal').style.display   = 'none';
    document.getElementById('columnModal').style.display = 'none';
  }
  if (e.key === 'Enter' && document.getElementById('taskModal').style.display !== 'none') {
    if (document.activeElement.tagName !== 'TEXTAREA') saveTask();
  }
});

// INIT
applyTheme();
applyPreview();
renderBoard();

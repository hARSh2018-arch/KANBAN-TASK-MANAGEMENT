const STORAGE_KEY = "kanban_tasks_v1";
const THEME_KEY = "kanban_theme_v1";

const state = {
  tasks: [],
  editingId: null,
  search: "",
};

const modalBackdrop = document.getElementById("modalBackdrop");
const openModalBtn = document.getElementById("openModalBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelBtn = document.getElementById("cancelBtn");
const taskForm = document.getElementById("taskForm");
const modalTitle = document.getElementById("modalTitle");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const taskPriorityInput = document.getElementById("taskPriority");
const searchInput = document.getElementById("searchInput");
const themeToggle = document.getElementById("themeToggle");

const columns = {
  todo: document.getElementById("todo"),
  "in-progress": document.getElementById("in-progress"),
  done: document.getElementById("done"),
};

const counts = {
  todo: document.getElementById("count-todo"),
  "in-progress": document.getElementById("count-in-progress"),
  done: document.getElementById("count-done"),
};

const loadTasks = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveTasks = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
};

const openModal = (mode, task = null) => {
  state.editingId = mode === "edit" && task ? task.id : null;
  modalTitle.textContent = mode === "edit" ? "Edit Task" : "Add New Task";
  taskForm.reset();
  if (task) {
    taskTitleInput.value = task.title;
    taskDescriptionInput.value = task.description || "";
    taskPriorityInput.value = task.priority || "medium";
  }
  modalBackdrop.classList.add("show");
  modalBackdrop.setAttribute("aria-hidden", "false");
  taskTitleInput.focus();
};

const closeModal = () => {
  modalBackdrop.classList.remove("show");
  modalBackdrop.setAttribute("aria-hidden", "true");
  state.editingId = null;
  taskForm.reset();
};

const createTaskCard = (task) => {
  const card = document.createElement("article");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.id = task.id;

  const top = document.createElement("div");
  top.className = "task-top";

  const title = document.createElement("div");
  title.className = "task-title";
  title.textContent = task.title;

  const badge = document.createElement("span");
  badge.className = `task-badge priority-${task.priority}`;
  badge.textContent = task.priority;

  top.appendChild(title);
  top.appendChild(badge);

  const desc = document.createElement("p");
  desc.className = "task-desc";
  desc.textContent = task.description || "No description provided.";

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => openModal("edit", task));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => deleteTask(task.id));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  card.appendChild(top);
  card.appendChild(desc);
  card.appendChild(actions);

  card.addEventListener("dragstart", (event) => {
    card.classList.add("dragging");
    event.dataTransfer.setData("text/plain", task.id);
  });

  card.addEventListener("dragend", () => {
    card.classList.remove("dragging");
  });

  return card;
};

const renderBoard = () => {
  const query = state.search.trim().toLowerCase();
  const filtered = state.tasks.filter((task) => {
    if (!query) return true;
    const haystack = `${task.title} ${task.description || ""}`.toLowerCase();
    return haystack.includes(query);
  });

  Object.keys(columns).forEach((status) => {
    const column = columns[status];
    column.innerHTML = "";
    const tasks = filtered.filter((task) => task.status === status);
    counts[status].textContent = tasks.length;
    if (tasks.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = query
        ? "No tasks match your search."
        : "No tasks here yet.";
      column.appendChild(empty);
      return;
    }
    tasks.forEach((task) => column.appendChild(createTaskCard(task)));
  });
};

const addTask = (task) => {
  state.tasks.unshift(task);
  saveTasks();
  renderBoard();
};

const updateTask = (id, updates) => {
  state.tasks = state.tasks.map((task) =>
    task.id === id ? { ...task, ...updates } : task
  );
  saveTasks();
  renderBoard();
};

const deleteTask = (id) => {
  const task = state.tasks.find((item) => item.id === id);
  const ok = window.confirm(`Delete "${task?.title || "this task"}"?`);
  if (!ok) return;
  state.tasks = state.tasks.filter((item) => item.id !== id);
  saveTasks();
  renderBoard();
};

const handleDrop = (status, event) => {
  event.preventDefault();
  const id = event.dataTransfer.getData("text/plain");
  const task = state.tasks.find((item) => item.id === id);
  if (!task || task.status === status) return;
  updateTask(id, { status });
};

const initDragAndDrop = () => {
  Object.keys(columns).forEach((status) => {
    const column = columns[status];
    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      column.classList.add("drag-over");
    });
    column.addEventListener("dragleave", () => {
      column.classList.remove("drag-over");
    });
    column.addEventListener("drop", (event) => {
      column.classList.remove("drag-over");
      handleDrop(status, event);
    });
  });
};

const applyTheme = (theme) => {
  if (theme === "dark") {
    document.body.setAttribute("data-theme", "dark");
    themeToggle.setAttribute("aria-pressed", "true");
  } else {
    document.body.removeAttribute("data-theme");
    themeToggle.setAttribute("aria-pressed", "false");
  }
  localStorage.setItem(THEME_KEY, theme);
};

const initTheme = () => {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
};

const init = () => {
  state.tasks = loadTasks();
  initTheme();
  renderBoard();
  initDragAndDrop();
};

openModalBtn.addEventListener("click", () => openModal("create"));
closeModalBtn.addEventListener("click", closeModal);
cancelBtn.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (event) => {
  if (event.target === modalBackdrop) closeModal();
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const priority = taskPriorityInput.value;

  if (!title) return;

  if (state.editingId) {
    updateTask(state.editingId, { title, description, priority });
  } else {
    addTask({
      id: crypto.randomUUID(),
      title,
      description,
      status: "todo",
      priority,
      createdAt: new Date().toISOString(),
    });
  }
  closeModal();
});

searchInput.addEventListener("input", (event) => {
  state.search = event.target.value;
  renderBoard();
});

themeToggle.addEventListener("click", () => {
  const isDark = document.body.getAttribute("data-theme") === "dark";
  applyTheme(isDark ? "light" : "dark");
});

init();

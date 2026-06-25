const { v4: uuidv4 } = require('uuid');

const VALID_STATUSES = ['pending', 'in-progress', 'completed'];

// In-memory store — swap for a real DB without touching controllers
let tasks = [
  {
    id: uuidv4(),
    title: 'Set up project scaffolding',
    description: 'Initialize repo, install dependencies, configure ESLint and Prettier.',
    status: 'completed',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Design REST API endpoints',
    description: 'Define routes for tasks: CRUD, filtering, search, and pagination.',
    status: 'completed',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Implement WebSocket real-time updates',
    description: 'Integrate Socket.IO so status changes broadcast to all connected clients instantly.',
    status: 'in-progress',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Build React frontend',
    description: 'Create paginated task list, filters, search, create/edit forms, and WebSocket integration.',
    status: 'in-progress',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Write unit tests',
    description: 'Cover task service methods with Jest; target >80% coverage on business logic.',
    status: 'pending',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Dockerize application',
    description: 'Write Dockerfiles for backend and frontend; add docker-compose for local dev.',
    status: 'pending',
    createdAt: new Date().toISOString(),
  },
];

/**
 * Retrieve tasks with optional filtering, search, and pagination.
 */
function getTasks({ status, search, page = 1, limit = 10 }) {
  let filtered = [...tasks];

  if (status && VALID_STATUSES.includes(status)) {
    filtered = filtered.filter((t) => t.status === status);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter((t) => t.title.toLowerCase().includes(q));
  }

  // Sort newest first
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const pageNum = Math.max(1, parseInt(page, 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const total = filtered.length;
  const totalPages = Math.ceil(total / pageSize);
  const start = (pageNum - 1) * pageSize;
  const data = filtered.slice(start, start + pageSize);

  return { data, total, page: pageNum, limit: pageSize, totalPages };
}

/**
 * Retrieve a single task by ID.
 */
function getTaskById(id) {
  return tasks.find((t) => t.id === id) || null;
}

/**
 * Create a new task.
 */
function createTask({ title, description = '', status = 'pending' }) {
  if (!title || !title.trim()) {
    const err = new Error('Title is required');
    err.statusCode = 400;
    throw err;
  }
  if (!VALID_STATUSES.includes(status)) {
    const err = new Error(`Status must be one of: ${VALID_STATUSES.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }

  const task = {
    id: uuidv4(),
    title: title.trim(),
    description: description.trim(),
    status,
    createdAt: new Date().toISOString(),
  };

  tasks.unshift(task);
  return task;
}

/**
 * Update an existing task. Returns { task, statusChanged }.
 */
function updateTask(id, { title, description, status }) {
  const task = getTaskById(id);
  if (!task) {
    const err = new Error('Task not found');
    err.statusCode = 404;
    throw err;
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    const err = new Error(`Status must be one of: ${VALID_STATUSES.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }

  const prevStatus = task.status;

  if (title !== undefined) task.title = title.trim();
  if (description !== undefined) task.description = description.trim();
  if (status !== undefined) task.status = status;

  return { task, statusChanged: status !== undefined && status !== prevStatus };
}

/**
 * Delete a task by ID.
 */
function deleteTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) {
    const err = new Error('Task not found');
    err.statusCode = 404;
    throw err;
  }
  const [removed] = tasks.splice(index, 1);
  return removed;
}

module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask, VALID_STATUSES };

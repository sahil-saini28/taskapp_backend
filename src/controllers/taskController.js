const taskService = require('../services/taskService');
const logger = require('../utils/logger');

/**
 * GET /api/tasks
 * Query params: status, search, page, limit
 */
async function getAllTasks(req, res, next) {
  try {
    const { status, search, page, limit } = req.query;
    const result = taskService.getTasks({ status, search, page, limit });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/tasks/:id
 */
async function getTaskById(req, res, next) {
  try {
    const task = taskService.getTaskById(req.params.id);
    if (!task) {
      const err = new Error('Task not found');
      err.statusCode = 404;
      throw err;
    }
    res.json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/tasks
 */
async function createTask(req, res, next) {
  try {
    const task = taskService.createTask(req.body);
    logger.info('Task created', { id: task.id, title: task.title });

    // Emit socket event
    req.io.emit('task:created', task);

    res.status(201).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/tasks/:id
 */
async function updateTask(req, res, next) {
  try {
    const { task, statusChanged } = taskService.updateTask(req.params.id, req.body);
    logger.info('Task updated', { id: task.id, statusChanged });

    if (statusChanged) {
      req.io.emit('task:statusChanged', { id: task.id, status: task.status, task });
    } else {
      req.io.emit('task:updated', task);
    }

    res.json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/tasks/:id
 */
async function deleteTask(req, res, next) {
  try {
    const removed = taskService.deleteTask(req.params.id);
    logger.info('Task deleted', { id: removed.id });

    req.io.emit('task:deleted', { id: removed.id });

    res.json({ success: true, data: removed });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAllTasks, getTaskById, createTask, updateTask, deleteTask };

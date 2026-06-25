const taskService = require('../src/services/taskService');

describe('taskService', () => {
  // ------------------------------------------------------------------
  // createTask
  // ------------------------------------------------------------------
  describe('createTask', () => {
    it('creates a task with required fields', () => {
      const task = taskService.createTask({ title: 'Test Task' });
      expect(task).toMatchObject({
        title: 'Test Task',
        description: '',
        status: 'pending',
      });
      expect(task.id).toBeDefined();
      expect(task.createdAt).toBeDefined();
    });

    it('creates a task with all fields', () => {
      const task = taskService.createTask({
        title: 'Full Task',
        description: 'A description',
        status: 'in-progress',
      });
      expect(task.status).toBe('in-progress');
      expect(task.description).toBe('A description');
    });

    it('throws 400 when title is missing', () => {
      expect(() => taskService.createTask({ description: 'No title' })).toThrow('Title is required');
    });

    it('throws 400 for invalid status', () => {
      expect(() => taskService.createTask({ title: 'X', status: 'invalid' })).toThrow(/Status must be/);
    });
  });

  // ------------------------------------------------------------------
  // getTasks
  // ------------------------------------------------------------------
  describe('getTasks', () => {
    beforeAll(() => {
      taskService.createTask({ title: 'Alpha', status: 'pending' });
      taskService.createTask({ title: 'Beta', status: 'completed' });
      taskService.createTask({ title: 'Gamma', status: 'pending' });
    });

    it('returns paginated results', () => {
      const { data, total, page, totalPages } = taskService.getTasks({ page: 1, limit: 2 });
      expect(data.length).toBeLessThanOrEqual(2);
      expect(total).toBeGreaterThan(0);
      expect(page).toBe(1);
      expect(totalPages).toBeGreaterThanOrEqual(1);
    });

    it('filters by status', () => {
      const { data } = taskService.getTasks({ status: 'completed', limit: 100 });
      expect(data.every((t) => t.status === 'completed')).toBe(true);
    });

    it('searches by title (case-insensitive)', () => {
      const { data } = taskService.getTasks({ search: 'alpha', limit: 100 });
      expect(data.some((t) => t.title === 'Alpha')).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // updateTask
  // ------------------------------------------------------------------
  describe('updateTask', () => {
    let taskId;

    beforeAll(() => {
      const task = taskService.createTask({ title: 'Update Me' });
      taskId = task.id;
    });

    it('updates the title', () => {
      const { task } = taskService.updateTask(taskId, { title: 'Updated Title' });
      expect(task.title).toBe('Updated Title');
    });

    it('detects status change', () => {
      const { statusChanged } = taskService.updateTask(taskId, { status: 'in-progress' });
      expect(statusChanged).toBe(true);
    });

    it('does not flag status change if same status', () => {
      const { statusChanged } = taskService.updateTask(taskId, { status: 'in-progress' });
      expect(statusChanged).toBe(false);
    });

    it('throws 404 for unknown id', () => {
      expect(() => taskService.updateTask('does-not-exist', { title: 'X' })).toThrow('Task not found');
    });
  });

  // ------------------------------------------------------------------
  // deleteTask
  // ------------------------------------------------------------------
  describe('deleteTask', () => {
    it('removes a task and returns it', () => {
      const task = taskService.createTask({ title: 'Delete Me' });
      const removed = taskService.deleteTask(task.id);
      expect(removed.id).toBe(task.id);
      expect(taskService.getTaskById(task.id)).toBeNull();
    });

    it('throws 404 for unknown id', () => {
      expect(() => taskService.deleteTask('ghost-id')).toThrow('Task not found');
    });
  });
});

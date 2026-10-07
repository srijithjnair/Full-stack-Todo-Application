'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Task } from '@/types/tasks';

export default function CompletedTaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/tasks?completed=true')
      .then(setTasks)
      .catch((err) => {
        console.error(err);
        setError('Failed to fetch tasks');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleRedo = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          completed: false,
          priority: 'Normal',
          date: new Date().toISOString(),
        }),
      });
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to redo task');
    }
  };

  if (loading) return <p>Loading tasks...</p>;
  if (error) return <p className="error-message">{error}</p>;
  
  return (
    <div className="app">
      <h1 className="app-title">Completed Tasks</h1>
      {error && <p className="error-message">{error}</p>}

      <ul className="list">
        {tasks.map(task => (
          <li key={task.id} className="item" data-priority={task.priority}>
            <div>
              <div className="title">{task.title}</div>
              <div className="details">{task.date.slice(0, 10)}, {task.priority}</div>
            </div>
            <div className="actions">
              <button className="btn" onClick={() => handleRedo(task.id)}>Redo</button>
            </div>
          </li>
        ))}
        { tasks.length === 0 && (
          <p>(No completed tasks)</p>
        )}
        { tasks.length !== 0 && (
          <p> (Click the redo, if the task is undone.) </p>
        )}
      </ul>
    </div>
  );
}
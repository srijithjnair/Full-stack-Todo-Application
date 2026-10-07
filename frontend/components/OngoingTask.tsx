'use client';

import { useState, useEffect} from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { Task } from '@/types/tasks';

export default function OngoingTaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/tasks?completed=false')
      .then(setTasks)
      .catch((err) => {
        console.error(err);
        setError('Failed to fetch tasks');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleComplete = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: true }),
      });
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete task');
    } 
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/tasks/${id}`, { method: 'DELETE' });
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    }
  };

  if (loading) return <p>Loading tasks...</p>;
  if (error) return <p className="error-message">{error}</p>;

  return (
    <div className="app">
      <h1 className="app-title">Ongoing Tasks</h1>
      
      {error && <p className="error-message">{error}</p>}

      <ul className="list">
        {tasks.map(task => (
          <li key={task.id} className="item" data-priority={task.priority}>
            <input
              type="checkbox"
              checked={false}
              onChange={() => handleComplete(task.id)}
            />
            <div>
              <div className="title">{task.title}</div>
              <div className="details">{task.date.slice(0, 10)}, {task.priority}</div>
            </div>

            <div className="actions">
                <Link className="btn" href={`/tasks/form?id=${task.id}`}>Edit</Link>
                <button className="btn" onClick={() => handleDelete(task.id)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {tasks.length === 0 && (
        <p>(No ongoing tasks)</p>
      )}
      {tasks.length !== 0 && (
        <p> (Tick the checkbox to mark as complete) </p>
      )}
    </div>
  );
}
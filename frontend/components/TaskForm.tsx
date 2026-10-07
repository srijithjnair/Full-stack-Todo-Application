'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { Task, Priority } from '@/types/tasks';

export default function TaskForm() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();
  const isEditing = !!id;

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<Priority>('Normal');
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if(!id) return;
    apiFetch(`/tasks/${id}`)
      .then((task: Task) => {
        setTitle(task.title);
        setDate(task.date.slice(0, 10));
        setPriority(task.priority);
      })
      .catch(() => {
        setError('Failed to fetch task');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const isoDate = new Date(date).toISOString();
      const body = JSON.stringify({title, date: isoDate, priority});
      
      
      if (id){
        await apiFetch(`/tasks/${id}`, {method: 'PATCH', body});
        setSuccessMessage('Task updated successfully.');
      } else {
        await apiFetch('/tasks', {method: 'POST', body});
        setSuccessMessage('Task added successfully.');
        setTitle('');
      }
      
      router.refresh();
    } catch {
      setError('Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p> Loading...</p>

  return (
    <div className="app">
      <h1 className="app-title">{isEditing ? 'Update Task' : 'Add Task'}</h1>

      {error && <p className='error-message'>{error}</p>}
      {successMessage && <p className='success-message'>{successMessage}</p>}

      <form onSubmit={handleSubmit} className="form">
        <input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <select value={priority} onChange={e => setPriority(e.target.value as Priority)}>
          <option>Low</option>
          <option>Normal</option>
          <option>High</option>
        </select>
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : isEditing ? 'Update' : 'Create'}
        </button>
      </form>
    </div>
  );
}
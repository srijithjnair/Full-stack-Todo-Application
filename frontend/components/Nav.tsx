'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { isLoggedIn, subscribe, logout } from '@/lib/auth';

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const loggedIn  = useSyncExternalStore(subscribe, isLoggedIn, () => false);

  async function handleLogout(){
    await logout();
    router.push('/login');
  }

  if(!loggedIn) return null;

  return (
    <nav className="nav">
      <Link href="/tasks" className={`nav-link ${pathname === '/tasks' ? 'active' : ''}`}>Ongoing</Link>
      <Link href="/tasks/completed" className={`nav-link ${pathname === '/tasks/completed' ? 'active' : ''}`}>Completed</Link>
      <Link href="/tasks/form" className={`nav-link ${pathname === '/tasks/form' ? 'active' : ''}`}>Add Task</Link>
      <button onClick={handleLogout} className="nav-link">Log out</button>
    </nav>
  );
}

//nav goes to the layout, because its constant and should be on every page, but locked in the signup/login pages. 

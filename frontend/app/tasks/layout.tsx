'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ensureSession } from '@/lib/auth';

export default function TasksLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isAuth, setIsAuth] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    ensureSession().then((ok) => {
      if (ok) {
        setIsAuth(true);
      } else {
        router.push('/login');
      }
      setChecked(true);
    });
  }, [router]);

  // Prevent rendering the task components if not authenticated
  if (!checked || !isAuth) return null;

  return <>{children}</>;
}
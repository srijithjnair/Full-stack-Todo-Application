'use client';

import { createElement, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ensureSession } from '@/lib/auth';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    ensureSession()
      .then((ok) => {
        if (!active) return;

        if (ok) {
          router.replace('/tasks');
        } else {
          router.replace('/login');
        }
      })
      .catch(() => {
        if (active) {
          router.replace('/login');
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  return createElement('p', null, 'Signing you in...');
}
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';

export default function HomeGatePage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (user) router.replace('/dashboard');
    else router.replace('/login');
  }, [user, loading, router]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0F1D3A', color: '#fff' }}>
      <div style={{ textAlign: 'center' }}>
        <img src="/logo/logo.svg" alt="Real Estate Tracker" width={54} height={54} />
        <p style={{ marginTop: 12, fontSize: 13.5, color: '#cbd5e1' }}>Verifying your session...</p>
      </div>
    </div>
  );
}

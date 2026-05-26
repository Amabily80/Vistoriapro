'use client';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

const PUBLIC_PATHS = ['/login', '/portal'];

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (loading) return;

    if (!user && !isPublic) {
      router.replace('/login');
      return;
    }

    if (user && profile && pathname === '/login') {
      if (profile.role === 'vistoriador') router.replace('/portal');
      else if (profile.role === 'cliente') router.replace('/');
      else router.replace('/');
    }
  }, [user, profile, loading, pathname, isPublic, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 w-full">
        <div className="text-gray-400 text-sm">Carregando...</div>
      </div>
    );
  }

  if (!user && !isPublic) return null;

  return <>{children}</>;
}

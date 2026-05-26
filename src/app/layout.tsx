import type { Metadata } from 'next';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { AuthProvider } from '@/lib/auth-context';
import SidebarConditional from '@/components/layout/SidebarConditional';
import AuthGuard from '@/components/layout/AuthGuard';

export const metadata: Metadata = {
  title: 'VistoriaPro — Gestão de Vistorias',
  description: 'Sistema completo para gestão de vistorias imobiliárias',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="h-full bg-gray-50 flex">
        <AuthProvider>
          <StoreProvider>
            <AuthGuard>
              <SidebarConditional />
              <div className="flex-1 flex flex-col min-w-0 overflow-auto">
                {children}
              </div>
            </AuthGuard>
          </StoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

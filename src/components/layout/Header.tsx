'use client';
import { useState, useRef, useEffect } from 'react';
import { Bell, Search, Calendar, ClipboardList, FileText, CreditCard, X } from 'lucide-react';
import Link from 'next/link';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import { INSPECTION_STATUS_LABELS } from '@/types';
import { formatDateTime } from '@/lib/utils';

export default function Header({ title }: { title: string }) {
  const { state } = useStore();
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isAdmin = !profile?.role || profile.role === 'admin';
  const isInspector = profile?.role === 'vistoriador';

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Build notification list
  const notifications: { id: string; icon: React.ReactNode; label: string; sub: string; href: string; color: string }[] = [];

  if (isAdmin) {
    // Vistorias solicitadas aguardando agendamento
    state.inspections.filter((i) => i.status === 'solicitada').forEach((i) => {
      notifications.push({
        id: `sol-${i.id}`,
        icon: <ClipboardList className="w-4 h-4" />,
        label: `Vistoria solicitada — ${i.code}`,
        sub: `${i.address}, ${i.neighborhood}`,
        href: `/vistorias/${i.id}`,
        color: 'text-orange-600 bg-orange-50',
      });
    });

    // Laudos a realizar
    state.inspections.filter((i) => i.status === 'fotos_recebidas' || i.status === 'laudo_em_andamento').forEach((i) => {
      notifications.push({
        id: `laudo-${i.id}`,
        icon: <FileText className="w-4 h-4" />,
        label: `Laudo pendente — ${i.code}`,
        sub: INSPECTION_STATUS_LABELS[i.status],
        href: `/laudos/${i.id}`,
        color: 'text-purple-600 bg-purple-50',
      });
    });

    // Solicitações de crédito pendentes
    state.credit_requests.filter((cr) => cr.status === 'pendente' || cr.status === 'cobrado').forEach((cr) => {
      const client = state.clients.find((c) => c.id === cr.client_id);
      notifications.push({
        id: `cr-${cr.id}`,
        icon: <CreditCard className="w-4 h-4" />,
        label: `Crédito ${cr.status === 'pendente' ? 'solicitado' : 'a confirmar'} — ${client?.name ?? 'Cliente'}`,
        sub: `R$ ${cr.amount.toFixed(2)}`,
        href: '/financeiro',
        color: 'text-blue-600 bg-blue-50',
      });
    });
  }

  if (isInspector) {
    // Vistorias agendadas para o vistoriador
    state.inspections.filter((i) => i.status === 'agendada').forEach((i) => {
      notifications.push({
        id: `ag-${i.id}`,
        icon: <Calendar className="w-4 h-4" />,
        label: `Vistoria agendada — ${i.code}`,
        sub: i.available_datetime ? formatDateTime(i.available_datetime) : i.address,
        href: `/vistorias/${i.id}`,
        color: 'text-green-600 bg-green-50',
      });
    });
  }

  const total = notifications.length;

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
      <h1 className="text-xl font-semibold text-gray-800">{title}</h1>
      <div className="flex items-center gap-4">
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar vistoria, cliente..."
            className="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
          />
        </div>

        {/* Bell */}
        <div className="relative" ref={ref}>
          <button
            onClick={() => setOpen((o) => !o)}
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <Bell className="w-5 h-5 text-gray-600" />
            {total > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-blue-600 rounded-full text-white text-xs flex items-center justify-center font-bold">
                {total > 9 ? '9+' : total}
              </span>
            )}
          </button>

          {open && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-xl z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <p className="text-sm font-semibold text-gray-800">Notificações</p>
                <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Bell className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">Nenhuma notificação pendente.</p>
                </div>
              ) : (
                <ul className="max-h-96 overflow-y-auto divide-y divide-gray-50">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                      >
                        <span className={`mt-0.5 p-1.5 rounded-lg flex-shrink-0 ${n.color}`}>
                          {n.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-800 leading-snug">{n.label}</p>
                          <p className="text-xs text-gray-400 mt-0.5 truncate">{n.sub}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="px-4 py-2 border-t border-gray-100 text-center">
                <p className="text-xs text-gray-400">{total} notificaç{total !== 1 ? 'ões' : 'ão'} pendente{total !== 1 ? 's' : ''}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarPlus,
  Users,
  UserCheck,
  Settings,
  FileText,
  LogOut,
  Wallet,
  CreditCard,
} from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';

const adminNav = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vistorias', label: 'Vistorias', icon: ClipboardList, badge: 'solicitadas' },
  { href: '/vistorias/nova', label: 'Nova Vistoria', icon: CalendarPlus },
  { href: '/laudos', label: 'Laudos a Realizar', icon: FileText, badge: 'laudos' },
  { href: '/clientes', label: 'Clientes', icon: Users },
  { href: '/vistoriadores', label: 'Vistoriadores', icon: UserCheck },
  { href: '/financeiro', label: 'Financeiro', icon: Wallet, badge: 'credits' },
  { href: '/configuracoes', label: 'Configurações', icon: Settings },
];

const inspectorNav = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vistorias', label: 'Minhas Vistorias', icon: ClipboardList },
  { href: '/financeiro', label: 'Financeiro', icon: Wallet },
];

const clientNav = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vistorias', label: 'Minhas Vistorias', icon: ClipboardList },
  { href: '/vistorias/nova', label: 'Solicitar Vistoria', icon: CalendarPlus },
  { href: '/financeiro', label: 'Financeiro', icon: Wallet },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { state } = useStore();
  const { profile, signOut } = useAuth();

  const { user } = useAuth();
  const isInspector = profile?.role === 'vistoriador';
  const isClient = profile?.role === 'cliente';
  const nav = isInspector ? inspectorNav : isClient ? clientNav : adminNav;

  const pendingLaudos = state.inspections.filter(
    (i) => i.status === 'fotos_recebidas' || i.status === 'laudo_em_andamento'
  ).length;
  const pendingSolicitadas = state.inspections.filter((i) => i.status === 'solicitada').length;
  const pendingCredits = state.credit_requests.filter((cr) => cr.status === 'pendente').length;

  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()))
    : null;
  const isPrepago = myClient?.payment_type === 'prepago';

  // Compute balance from source of truth
  const myClientInspections = myClient
    ? state.inspections.filter((i) => i.client_id === myClient.id && i.status !== 'cancelada' && i.status !== 'solicitada' && i.price > 0)
    : [];
  const myClientCredits = myClient
    ? state.credit_requests.filter((cr) => cr.client_id === myClient.id && cr.status === 'pago')
    : [];
  const creditBalance = myClientCredits.reduce((s, cr) => s + cr.amount, 0)
    - myClientInspections.reduce((s, i) => s + i.price, 0);

  return (
    <aside className="w-64 min-h-screen bg-slate-900 text-white flex flex-col">
      <div className="px-6 py-5 border-b border-slate-700">
        <div className="flex items-center gap-3">
          {state.companyLogo ? (
            <img src={state.companyLogo} alt="Logo" className="w-9 h-9 rounded-lg object-contain flex-shrink-0" />
          ) : (
            <LogoIcon />
          )}
          <div>
            <p className="font-bold text-lg leading-tight">{state.companyName}</p>
            <p className="text-xs text-slate-400">Vistorias de Imóveis</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map(({ href, label, icon: Icon, badge }: { href: string; label: string; icon: React.ElementType; badge?: string }) => {
          const active =
            href === '/' ? pathname === '/' :
            href === '/vistorias' ? pathname === '/vistorias' :
            pathname.startsWith(href);
          const count = badge === 'laudos' ? pendingLaudos : badge === 'solicitadas' ? pendingSolicitadas : badge === 'credits' ? pendingCredits : 0;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{label}</span>
              {count > 0 && (
                <span className="bg-orange-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-5 text-center">
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Credit balance — pre-paid clients */}
      {isClient && isPrepago && (
        <div className="mx-3 mb-2 px-3 py-3 rounded-xl bg-purple-900/40 border border-purple-700/50">
          <div className="flex items-center gap-2 mb-1">
            <CreditCard className="w-3.5 h-3.5 text-purple-400" />
            <p className="text-xs text-purple-400 font-medium uppercase tracking-wide">Saldo de Créditos</p>
          </div>
          <p className={`text-xl font-bold ${creditBalance >= 0 ? 'text-purple-200' : 'text-red-400'}`}>
            {formatCurrency(creditBalance)}
          </p>
        </div>
      )}

      {/* Pre-paid clients balance summary — admin */}
      {!isClient && !isInspector && state.clients.some((c) => c.payment_type === 'prepago') && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700">
          <p className="text-xs text-slate-400 font-medium mb-1.5 flex items-center gap-1.5">
            <CreditCard className="w-3 h-3" /> Saldos Pré-pago
          </p>
          <div className="space-y-1">
            {state.clients.filter((c) => c.payment_type === 'prepago').map((c) => {
              const deposited = state.credit_requests
                .filter((cr) => cr.client_id === c.id && cr.status === 'pago')
                .reduce((s, cr) => s + cr.amount, 0);
              const used = state.inspections
                .filter((i) => i.client_id === c.id && i.price > 0 && i.status !== 'cancelada' && i.status !== 'solicitada')
                .reduce((s, i) => s + i.price, 0);
              const balance = deposited - used;
              return (
                <div key={c.id} className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 truncate max-w-28">{c.name.split(' ')[0]}</span>
                  <span className={`font-medium ${balance >= 0 ? 'text-purple-300' : 'text-red-400'}`}>
                    {formatCurrency(balance)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-4 py-4 border-t border-slate-700 space-y-2">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs text-slate-300 font-medium truncate">
              {profile?.name ?? 'Administrador'}
            </p>
            <p className="text-xs text-slate-500 capitalize">
              {profile?.role ?? 'admin'}
            </p>
          </div>
          <button onClick={signOut} title="Sair"
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors flex-shrink-0">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600 text-center">
          {new Date().getFullYear()} © {state.companyName}
        </p>
      </div>
    </aside>
  );
}

function LogoIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="36" height="36" rx="8" fill="#2563EB" />
      {/* House */}
      <path d="M18 7L8 15v13h7v-7h6v7h7V15L18 7z" fill="white" fillOpacity="0.9" />
      {/* Checkmark */}
      <circle cx="26" cy="10" r="6" fill="#22C55E" />
      <path d="M23 10l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Magnifier hint */}
      <circle cx="13" cy="22" r="3" stroke="#93C5FD" strokeWidth="1.2" fill="none" />
      <line x1="15.5" y1="24.5" x2="17" y2="26" stroke="#93C5FD" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

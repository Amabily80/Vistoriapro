'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ClipboardCheck, BadgeCheck, Clock, Wallet, MapPin, Calendar } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function PortalPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);

  // Authenticated inspector dashboard
  if (!loading && user && profile?.role === 'vistoriador') {
    return <InspectorDashboard inspectorUserId={user.id} />;
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setSearching(true);
    setError('');
    const { data } = await supabase
      .from('inspections')
      .select('id')
      .or(`code.eq.${trimmed},id.eq.${trimmed}`)
      .maybeSingle();
    setSearching(false);
    if (!data) { setError('Código não encontrado. Verifique e tente novamente.'); return; }
    router.push(`/portal/${data.id}`);
  }

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ClipboardCheck className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">VistoriaPro</h1>
          <p className="text-slate-400 text-sm mt-1">Portal do Vistoriador</p>
        </div>
        <div className="bg-white rounded-2xl p-6 shadow-xl">
          <h2 className="font-semibold text-gray-800 mb-1">Acessar Vistoria</h2>
          <p className="text-sm text-gray-500 mb-5">Digite o código da vistoria que você recebeu por WhatsApp.</p>
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Código da Vistoria</label>
              <input value={code} onChange={(e) => { setCode(e.target.value); setError(''); }}
                placeholder="VIS-0001"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 tracking-widest"
                autoFocus />
              {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
            </div>
            <button type="submit" disabled={searching}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-3 rounded-xl text-sm font-semibold">
              <Search className="w-4 h-4" />
              {searching ? 'Buscando...' : 'Acessar Vistoria'}
            </button>
          </form>
        </div>
        <p className="text-center text-xs text-slate-500 mt-6">Precisa de ajuda? Entre em contato com sua imobiliária.</p>
      </div>
    </div>
  );
}

function InspectorDashboard({ inspectorUserId }: { inspectorUserId: string }) {
  const { user, profile, signOut } = useAuth();
  const [inspections, setInspections] = useState<Record<string, unknown>[]>([]);
  const [loaded, setLoaded] = useState(false);

  useState(() => {
    async function load() {
      let inspectorId: string | null = null;

      // 1. Try by user_id
      const { data: byUserId } = await supabase
        .from('inspectors')
        .select('id')
        .eq('user_id', inspectorUserId)
        .maybeSingle();
      if (byUserId) inspectorId = byUserId.id;

      // 2. Fallback: try by email
      if (!inspectorId && user?.email) {
        const { data: byEmail } = await supabase
          .from('inspectors')
          .select('id')
          .ilike('email', user.email)
          .maybeSingle();
        if (byEmail) inspectorId = byEmail.id;
      }

      // 3. Fallback: try by name from profile
      if (!inspectorId && profile?.name) {
        const { data: byName } = await supabase
          .from('inspectors')
          .select('id')
          .ilike('name', profile.name)
          .maybeSingle();
        if (byName) inspectorId = byName.id;
      }

      if (!inspectorId) { setLoaded(true); return; }

      const { data } = await supabase
        .from('inspections')
        .select('*')
        .eq('inspector_id', inspectorId)
        .neq('status', 'cancelada')
        .order('available_datetime', { ascending: false });

      setInspections(data ?? []);
      setLoaded(true);
    }
    load();
  });

  // A Receber = pendente + a_pagar (não foi pago ao vistoriador ainda)
  const toReceive = inspections.filter(
    (i) => i.inspector_payment_status === 'pendente' || i.inspector_payment_status === 'a_pagar'
  );
  const received = inspections.filter((i) => i.inspector_payment_status === 'pago');

  const totalToReceive = toReceive.reduce((s, i) => s + Number(i.inspector_price ?? 0), 0);
  const totalReceived = received.reduce((s, i) => s + Number(i.inspector_price ?? 0), 0);

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="bg-slate-800 border-b border-slate-700 px-4 py-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <p className="text-white font-semibold">{profile?.name ?? 'Vistoriador'}</p>
            <p className="text-slate-400 text-xs">Portal do Vistoriador</p>
          </div>
          <button onClick={signOut} className="text-slate-400 hover:text-red-400 text-xs px-3 py-1.5 border border-slate-600 rounded-lg">
            Sair
          </button>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Financial summary */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-orange-500 rounded-2xl p-4 text-white">
            <Wallet className="w-5 h-5 mb-2 opacity-80" />
            <p className="text-xs opacity-80">A Receber</p>
            <p className="text-2xl font-bold">{formatCurrency(totalToReceive)}</p>
            <p className="text-xs opacity-70">{toReceive.length} vistoria{toReceive.length !== 1 ? 's' : ''}</p>
          </div>
          <div className="bg-green-600 rounded-2xl p-4 text-white">
            <BadgeCheck className="w-5 h-5 mb-2 opacity-80" />
            <p className="text-xs opacity-80">Já Recebido</p>
            <p className="text-2xl font-bold">{formatCurrency(totalReceived)}</p>
            <p className="text-xs opacity-70">{received.length} vistoria{received.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        {!loaded && (
          <div className="text-center text-slate-400 text-sm py-8">Carregando...</div>
        )}

        {/* A receber (pendente + a_pagar) */}
        {toReceive.length > 0 && (
          <section>
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wide mb-2">A Receber</p>
            <div className="space-y-3">
              {toReceive.map((insp) => (
                <InspectionCard key={insp.id as string} insp={insp}
                  badge={insp.inspector_payment_status === 'a_pagar' ? 'a_receber' : 'pendente'} />
              ))}
            </div>
          </section>
        )}

        {/* Recebido */}
        {received.length > 0 && (
          <section>
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wide mb-2">Já Recebido</p>
            <div className="space-y-3">
              {received.map((insp) => (
                <InspectionCard key={insp.id as string} insp={insp} badge="pago" />
              ))}
            </div>
          </section>
        )}

        {loaded && inspections.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center">
            <ClipboardCheck className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Nenhuma vistoria atribuída ainda.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function InspectionCard({ insp, badge }: { insp: Record<string, unknown>; badge: string }) {
  const type = INSPECTION_TYPE_LABELS[insp.type as keyof typeof INSPECTION_TYPE_LABELS] ?? insp.type;
  const status = INSPECTION_STATUS_LABELS[insp.status as keyof typeof INSPECTION_STATUS_LABELS] ?? insp.status;

  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-mono font-bold text-blue-700 text-sm">{insp.code as string}</p>
          <p className="text-xs text-gray-500">{type} · {status}</p>
        </div>
        {badge === 'a_receber' && (
          <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-semibold">
            {formatCurrency(Number(insp.inspector_price ?? 0))} a receber
          </span>
        )}
        {badge === 'pago' && (
          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-semibold flex items-center gap-1">
            <BadgeCheck className="w-3 h-3" /> {formatCurrency(Number(insp.inspector_price ?? 0))} pago
          </span>
        )}
        {badge === 'pendente' && (
          <span className="text-xs bg-yellow-50 text-yellow-700 px-2 py-1 rounded-full">
            {Number(insp.inspector_price) > 0 ? formatCurrency(Number(insp.inspector_price)) : '—'} · Aguard. cliente
          </span>
        )}
      </div>
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 text-xs text-gray-600">
          <MapPin className="w-3 h-3 text-gray-400" />
          {insp.address as string}{insp.neighborhood ? `, ${insp.neighborhood}` : ''}
        </p>
        <p className="flex items-center gap-1.5 text-xs text-gray-500">
          <Calendar className="w-3 h-3 text-gray-400" />
          {formatDateTime(insp.available_datetime as string)}
        </p>
      </div>
    </div>
  );
}

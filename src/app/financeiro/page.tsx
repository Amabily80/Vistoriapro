'use client';
import { useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Clock, DollarSign, TrendingUp, TrendingDown, Wallet, CreditCard, Plus, Check } from 'lucide-react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import Header from '@/components/layout/Header';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { v4 as uuidv4 } from 'uuid';

export default function FinanceiroPage() {
  const { state, dispatch } = useStore();
  const { user, profile } = useAuth();

  const isInspector = profile?.role === 'vistoriador';
  const isClient = profile?.role === 'cliente';
  const myInspector = isInspector
    ? (state.inspectors.find((i) => i.user_id === user?.id) ??
       state.inspectors.find((i) => i.email && user?.email && i.email.toLowerCase() === user.email.toLowerCase()) ??
       state.inspectors.find((i) => profile?.name && i.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()) ??
       state.clients.find((c) => profile?.name && c.name.toLowerCase() === profile.name.toLowerCase()))
    : null;

  if (isInspector) {
    return <InspectorFinanceiro inspections={myInspector
      ? state.inspections.filter((i) => i.inspector_id === myInspector.id)
      : []} />;
  }

  if (isClient) {
    return <ClientFinanceiro
      inspections={myClient ? state.inspections.filter((i) => i.client_id === myClient.id) : []}
      myClient={myClient ?? null}
    />;
  }

  function markInspectorPaid(id: string) {
    const insp = state.inspections.find((i) => i.id === id);
    if (!insp) return;
    dispatch({
      type: 'UPDATE_INSPECTION',
      payload: { ...insp, inspector_payment_status: 'pago', updated_at: new Date().toISOString() },
    });
  }

  // Inspector payments: 'a_pagar' (post-paid flow) OR credit-deducted prepago with inspector not yet paid
  const toPay = state.inspections.filter((i) => {
    if (i.status === 'cancelada' || i.status === 'solicitada') return false;
    if (i.inspector_payment_status === 'a_pagar') return true;
    if (i.credit_deducted && i.inspector_payment_status === 'pendente' && (i.inspector_price ?? 0) > 0) return true;
    return false;
  });
  const paid = state.inspections.filter((i) => i.inspector_payment_status === 'pago');

  // Received from clients: post-paid confirmed OR pre-paid credit-deducted
  const received = state.inspections.filter((i) => {
    if (i.status === 'cancelada' || i.status === 'solicitada') return false;
    if (i.client_payment_status === 'recebido') return true;
    if (i.credit_deducted && i.price > 0) return true;
    return false;
  });

  // A receber: only post-paid non-cancelled, non-credit-deducted
  const pending = state.inspections.filter((i) => {
    if (i.client_payment_status !== 'pendente' || i.status === 'cancelada' || i.credit_deducted) return false;
    const cli = state.clients.find((c) => c.id === i.client_id);
    return !cli || cli.payment_type !== 'prepago';
  });
  const pendingCredits = state.credit_requests.filter((cr) => cr.status !== 'pago');

  // Total credit balance across all prepago clients (from first principles)
  const totalCreditDeposited = state.credit_requests.filter((cr) => cr.status === 'pago').reduce((s, cr) => s + cr.amount, 0);
  const totalCreditUsed = state.inspections.filter((i) => {
    const cli = state.clients.find((c) => c.id === i.client_id);
    return cli?.payment_type === 'prepago' && i.price > 0 && i.status !== 'cancelada' && i.status !== 'solicitada';
  }).reduce((s, i) => s + i.price, 0);
  const totalCreditBalance = totalCreditDeposited - totalCreditUsed;

  const totalReceived = received.reduce((s, i) => s + i.price, 0);
  const totalPending = pending.reduce((s, i) => s + i.price, 0);
  const totalToPay = toPay.reduce((s, i) => s + (i.inspector_price ?? 0), 0);
  const totalPaid = paid.reduce((s, i) => s + (i.inspector_price ?? 0), 0);

  return (
    <div className="flex flex-col flex-1">
      <Header title="Financeiro" />
      <main className="flex-1 p-6 space-y-6 max-w-5xl">

        {/* Summary cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <SummaryCard icon={<TrendingUp className="w-5 h-5 text-green-600" />} label="Recebido de clientes" value={formatCurrency(totalReceived)} color="green" />
          <SummaryCard icon={<Clock className="w-5 h-5 text-yellow-600" />} label="A receber (pós-pago)" value={formatCurrency(totalPending)} color="yellow" />
          <SummaryCard icon={<TrendingDown className="w-5 h-5 text-orange-600" />} label="A pagar vistoriadores" value={formatCurrency(totalToPay)} color="orange" />
          <SummaryCard icon={<Wallet className="w-5 h-5 text-blue-600" />} label="Pago a vistoriadores" value={formatCurrency(totalPaid)} color="blue" />
          <SummaryCard icon={<CreditCard className="w-5 h-5 text-purple-600" />} label="Saldo total pré-pago" value={formatCurrency(totalCreditBalance)} color="purple" />
        </div>

        {/* Recebido de clientes — detalhe */}
        {received.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-green-500" /> Recebido de Clientes
            </h2>
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {received.map((insp) => {
                const inspector = state.inspectors.find((i) => i.id === insp.inspector_id);
                const client = state.clients.find((c) => c.id === insp.client_id);
                const viaCreditCard = insp.credit_deducted && insp.client_payment_status !== 'recebido';
                return (
                  <div key={insp.id} className="flex items-center gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/vistorias/${insp.id}`} className="font-medium text-gray-800 hover:text-blue-600 font-mono text-sm">
                          {insp.code}
                        </Link>
                        <span className="text-gray-400 text-xs">—</span>
                        <span className="text-gray-600 text-sm truncate">{insp.address}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        {client && <span className="text-xs text-gray-500 font-medium">{client.name}</span>}
                        {inspector && <span className="text-xs text-gray-400">{inspector.name}</span>}
                        <span className="text-xs text-gray-400">{formatDateTime(insp.available_datetime)}</span>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-green-700 whitespace-nowrap">{formatCurrency(insp.price)}</p>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap ${viaCreditCard ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                      {viaCreditCard ? 'Crédito' : 'Recebido'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Contas a pagar vistoriadores */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-500" /> Contas a Pagar — Vistoriadores
          </h2>
          {toPay.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <BadgeCheck className="w-10 h-10 text-green-300 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Nenhum pagamento pendente.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {toPay.map((insp) => {
                const inspector = state.inspectors.find((i) => i.id === insp.inspector_id);
                const client = state.clients.find((c) => c.id === insp.client_id);
                const clientPaidViaCredit = insp.credit_deducted && insp.client_payment_status !== 'recebido';
                return (
                  <div key={insp.id} className="flex items-center gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/vistorias/${insp.id}`} className="font-medium text-gray-800 hover:text-blue-600 font-mono text-sm">
                          {insp.code}
                        </Link>
                        <span className="text-gray-400 text-xs">—</span>
                        <span className="text-gray-600 text-sm truncate">{insp.address}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-xs text-gray-500">{inspector?.name ?? '—'}</span>
                        {client && <span className="text-xs text-gray-400">{client.name}</span>}
                        <span className="text-xs text-gray-400">{formatDateTime(insp.available_datetime)}</span>
                        {clientPaidViaCredit && (
                          <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">cliente pré-pago</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <p className="text-lg font-bold text-orange-600">{formatCurrency(insp.inspector_price ?? 0)}</p>
                      <p className="text-xs text-gray-400">Cliente: {formatCurrency(insp.price)}</p>
                    </div>
                    <button onClick={() => markInspectorPaid(insp.id)}
                      className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium whitespace-nowrap">
                      <BadgeCheck className="w-4 h-4" /> Marcar Pago
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* A receber de clientes (pós-pago pendente) */}
        {pending.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-yellow-500" /> A Receber de Clientes (Pós-pago)
            </h2>
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {pending.map((insp) => {
                const inspector = state.inspectors.find((i) => i.id === insp.inspector_id);
                const client = state.clients.find((c) => c.id === insp.client_id);
                return (
                  <div key={insp.id} className="flex items-center gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Link href={`/vistorias/${insp.id}`} className="font-medium text-gray-800 hover:text-blue-600 font-mono text-sm">
                          {insp.code}
                        </Link>
                        <span className="text-gray-400 text-xs">—</span>
                        <span className="text-gray-600 text-sm truncate">{insp.address}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        {client && <span className="text-xs text-gray-500">{client.name}</span>}
                        {inspector && <span className="text-xs text-gray-400">{inspector.name}</span>}
                        <span className="text-xs text-gray-400">{formatDateTime(insp.available_datetime)}</span>
                      </div>
                    </div>
                    <p className="text-lg font-bold text-yellow-600 mr-4">{formatCurrency(insp.price)}</p>
                    <Link href={`/vistorias/${insp.id}`}
                      className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50 whitespace-nowrap">
                      Ver vistoria
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Pagamentos realizados a vistoriadores */}
        {paid.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-green-500" /> Pagamentos Realizados — Vistoriadores
            </h2>
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {paid.map((insp) => {
                const inspector = state.inspectors.find((i) => i.id === insp.inspector_id);
                const client = state.clients.find((c) => c.id === insp.client_id);
                return (
                  <div key={insp.id} className="flex items-center gap-4 p-4">
                    <BadgeCheck className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Link href={`/vistorias/${insp.id}`} className="font-medium text-gray-800 hover:text-blue-600 font-mono text-sm">
                          {insp.code}
                        </Link>
                        <span className="text-gray-400 text-xs">—</span>
                        <span className="text-gray-600 text-sm truncate">{insp.address}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-gray-500">{inspector?.name ?? '—'}</span>
                        {client && <span className="text-xs text-gray-400">· {client.name}</span>}
                      </div>
                    </div>
                    <p className="text-sm font-medium text-green-600">{formatCurrency(insp.inspector_price ?? 0)}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Créditos Pré-pago — solicitações pendentes e em aberto */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-purple-500" /> Créditos Pré-pago
          </h2>
          {pendingCredits.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
              <p className="text-gray-400 text-sm">Nenhuma solicitação de crédito pendente.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {pendingCredits.map((cr) => {
                const crClient = state.clients.find((c) => c.id === cr.client_id);
                return (
                  <div key={cr.id} className="flex items-center gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 text-sm">{crClient?.name ?? 'Cliente'}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-gray-400">{new Date(cr.created_at).toLocaleDateString('pt-BR')}</p>
                        {crClient && (
                          <span className={`text-xs px-1.5 py-0.5 rounded-full ${(crClient.credit_balance ?? 0) >= 0 ? 'bg-purple-100 text-purple-700' : 'bg-red-100 text-red-700'}`}>
                            Saldo atual: {formatCurrency(crClient.credit_balance ?? 0)}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-lg font-bold text-purple-700">{formatCurrency(cr.amount)}</p>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap ${
                      cr.status === 'cobrado' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {cr.status === 'cobrado' ? 'Aguardando pagamento' : 'Solicitado'}
                    </span>
                    {cr.status === 'pendente' && (
                      <button onClick={() => dispatch({ type: 'UPDATE_CREDIT_REQUEST', payload: { ...cr, status: 'cobrado' } })}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg whitespace-nowrap">
                        Enviar Cobrança
                      </button>
                    )}
                    {cr.status === 'cobrado' && (
                      <button onClick={() => {
                        dispatch({ type: 'UPDATE_CREDIT_REQUEST', payload: { ...cr, status: 'pago' } });
                        if (crClient) dispatch({ type: 'UPDATE_CLIENT', payload: { ...crClient, credit_balance: (crClient.credit_balance ?? 0) + cr.amount } });
                      }}
                        className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 whitespace-nowrap">
                        <Check className="w-3 h-3" /> Confirmar Recebido
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function InspectorFinanceiro({ inspections }: { inspections: import('@/types').Inspection[] }) {
  // "A Receber" = todas as vistorias não canceladas cujo pagamento ainda não foi feito (pendente ou a_pagar)
  const toReceive = inspections.filter(
    (i) => i.status !== 'cancelada' && (i.inspector_payment_status === 'pendente' || i.inspector_payment_status === 'a_pagar')
  );
  const received = inspections.filter((i) => i.inspector_payment_status === 'pago');
  const totalToReceive = toReceive.reduce((s, i) => s + (i.inspector_price ?? 0), 0);
  const totalReceived = received.reduce((s, i) => s + (i.inspector_price ?? 0), 0);

  return (
    <div className="flex flex-col flex-1">
      <Header title="Meu Financeiro" />
      <main className="flex-1 p-6 space-y-6 max-w-3xl">
        <div className="grid grid-cols-2 gap-4">
          <SummaryCard icon={<Clock className="w-5 h-5 text-orange-600" />} label="A Receber" value={formatCurrency(totalToReceive)} color="orange" />
          <SummaryCard icon={<BadgeCheck className="w-5 h-5 text-green-600" />} label="Já Recebido" value={formatCurrency(totalReceived)} color="green" />
        </div>

        <section>
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-500" /> A Receber
          </h2>
          {toReceive.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <p className="text-gray-400 text-sm">Nenhum valor pendente.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {toReceive.map((insp) => (
                <div key={insp.id} className="flex items-center gap-4 p-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-mono font-medium text-sm text-gray-800">{insp.code}</p>
                    <p className="text-xs text-gray-500">{insp.address}{insp.neighborhood ? `, ${insp.neighborhood}` : ''}</p>
                    <p className="text-xs text-gray-400">{insp.available_datetime ? formatDateTime(insp.available_datetime) : 'Data a confirmar'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-orange-600">{formatCurrency(insp.inspector_price ?? 0)}</p>
                    {insp.inspector_payment_status === 'a_pagar' && (
                      <span className="text-xs text-green-600 font-medium">Liberado para pagamento</span>
                    )}
                    {insp.inspector_payment_status === 'pendente' && (
                      <span className="text-xs text-gray-400">Aguardando cliente</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {received.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-green-500" /> Já Recebido
            </h2>
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {received.map((insp) => (
                <div key={insp.id} className="flex items-center gap-4 p-4">
                  <BadgeCheck className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-mono font-medium text-sm text-gray-800">{insp.code}</p>
                    <p className="text-xs text-gray-500">{insp.address}</p>
                  </div>
                  <p className="text-sm font-medium text-green-600">{formatCurrency(insp.inspector_price ?? 0)}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function ClientFinanceiro({ inspections, myClient }: { inspections: import('@/types').Inspection[]; myClient: import('@/types').Client | null }) {
  const { state, dispatch } = useStore();
  const [customAmount, setCustomAmount] = useState('');
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [requestSent, setRequestSent] = useState(false);

  const pending = inspections.filter((i) => i.client_payment_status === 'pendente' && i.status !== 'cancelada');
  const paid = inspections.filter((i) => i.client_payment_status === 'recebido');
  const totalPending = pending.reduce((s, i) => s + i.price, 0);
  const totalPaid = paid.reduce((s, i) => s + i.price, 0);
  const isPrepago = myClient?.payment_type === 'prepago';
  const myRequests = state.credit_requests.filter((cr) => cr.client_id === myClient?.id);

  // Compute balance from source of truth: paid credits minus all charged inspections
  const totalCredited = myRequests.filter((cr) => cr.status === 'pago').reduce((s, cr) => s + cr.amount, 0);
  const totalDeducted = inspections
    .filter((i) => i.status !== 'cancelada' && i.status !== 'solicitada' && i.price > 0)
    .reduce((s, i) => s + i.price, 0);
  const creditBalance = totalCredited - totalDeducted;

  const CREDIT_OPTIONS = [500, 1000, 1500, 2000, 3000];

  function requestCredit() {
    const amount = selectedAmount ?? Number(customAmount);
    if (!amount || amount < 500 || !myClient) return;
    dispatch({
      type: 'ADD_CREDIT_REQUEST',
      payload: { id: uuidv4(), client_id: myClient.id, amount, status: 'pendente', created_at: new Date().toISOString() },
    });
    setRequestSent(true);
    setSelectedAmount(null);
    setCustomAmount('');
    setTimeout(() => setRequestSent(false), 4000);
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title="Meu Financeiro" />
      <main className="flex-1 p-6 space-y-6 max-w-3xl">
        {isPrepago ? (
          <>
            {/* Credit balance card */}
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-5 flex items-center gap-4">
              <CreditCard className="w-10 h-10 text-purple-500 flex-shrink-0" />
              <div>
                <p className="text-xs text-purple-600 font-medium uppercase tracking-wide">Saldo de créditos</p>
                <p className="text-3xl font-bold text-purple-700">{formatCurrency(creditBalance)}</p>
              </div>
            </div>

            {/* Request credits */}
            <section>
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4 text-purple-500" /> Solicitar Recarga de Créditos
              </h2>
              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                <div className="flex flex-wrap gap-2">
                  {CREDIT_OPTIONS.map((v) => (
                    <button key={v} onClick={() => { setSelectedAmount(v); setCustomAmount(''); }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${selectedAmount === v ? 'bg-purple-600 text-white border-purple-600' : 'border-gray-200 text-gray-700 hover:bg-purple-50 hover:border-purple-300'}`}>
                      {formatCurrency(v)}
                    </button>
                  ))}
                  <button onClick={() => { setSelectedAmount(null); }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${selectedAmount === null && customAmount ? 'bg-purple-600 text-white border-purple-600' : 'border-gray-200 text-gray-700 hover:bg-purple-50 hover:border-purple-300'}`}>
                    Outro valor
                  </button>
                </div>
                {selectedAmount === null && (
                  <div className="flex items-center gap-2 max-w-xs">
                    <span className="text-gray-500 text-sm">R$</span>
                    <input type="number" min={500} step={50} value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder="Mínimo R$ 500,00"
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500" />
                  </div>
                )}
                {requestSent ? (
                  <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm">
                    <BadgeCheck className="w-4 h-4" /> Solicitação enviada! Nossa equipe entrará em contato com a cobrança em breve.
                  </div>
                ) : (
                  <button onClick={requestCredit}
                    disabled={!(selectedAmount !== null ? true : Number(customAmount) >= 500)}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-lg text-sm font-medium">
                    <CreditCard className="w-4 h-4" /> Solicitar recarga
                  </button>
                )}
              </div>
            </section>

            {/* Unified statement — recharges + inspection charges */}
            {(() => {
              const creditItems = myRequests.map((cr) => ({
                id: cr.id,
                sortDate: cr.created_at,
                type: 'credit' as const,
                label: 'Recarga de créditos',
                subtitle: new Date(cr.created_at).toLocaleDateString('pt-BR'),
                amount: cr.amount,
                badge: cr.status === 'pago' ? 'Creditado' : cr.status === 'cobrado' ? 'A pagar' : 'Solicitado',
                badgeColor: cr.status === 'pago' ? 'bg-green-100 text-green-700' : cr.status === 'cobrado' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500',
              }));
              const debitItems = inspections
                .filter((i) => i.price > 0 && i.status !== 'cancelada' && i.status !== 'solicitada')
                .map((insp) => ({
                  id: insp.id,
                  sortDate: insp.created_at,
                  type: 'debit' as const,
                  label: `${insp.code} — ${insp.address}`,
                  subtitle: insp.available_datetime ? formatDateTime(insp.available_datetime) : new Date(insp.created_at).toLocaleDateString('pt-BR'),
                  amount: insp.price,
                  badge: insp.client_payment_status === 'recebido' ? 'Pago (pós-pago)' : 'Debitado',
                  badgeColor: 'bg-purple-100 text-purple-700',
                }));
              const all = [...creditItems, ...debitItems].sort((a, b) => new Date(b.sortDate).getTime() - new Date(a.sortDate).getTime());
              if (all.length === 0) return null;
              return (
                <section>
                  <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-purple-500" /> Extrato de Movimentações
                  </h2>
                  <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
                    {all.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 p-4">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${item.type === 'credit' ? 'bg-green-100' : 'bg-red-100'}`}>
                          {item.type === 'credit'
                            ? <TrendingUp className="w-4 h-4 text-green-600" />
                            : <TrendingDown className="w-4 h-4 text-red-500" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{item.label}</p>
                          <p className="text-xs text-gray-400">{item.subtitle}</p>
                        </div>
                        <p className={`text-sm font-bold whitespace-nowrap ${item.type === 'credit' ? 'text-green-600' : 'text-red-600'}`}>
                          {item.type === 'credit' ? '+' : '−'}{formatCurrency(item.amount)}
                        </p>
                        <span className={`text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap ${item.badgeColor}`}>
                          {item.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <SummaryCard icon={<Clock className="w-5 h-5 text-yellow-600" />} label="A Pagar" value={formatCurrency(totalPending)} color="yellow" />
              <SummaryCard icon={<BadgeCheck className="w-5 h-5 text-green-600" />} label="Já Pago" value={formatCurrency(totalPaid)} color="green" />
            </div>
            <section>
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-yellow-500" /> A Pagar
              </h2>
              {pending.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
                  <BadgeCheck className="w-10 h-10 text-green-300 mx-auto mb-2" />
                  <p className="text-gray-400 text-sm">Nenhum pagamento pendente.</p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
                  {pending.map((insp) => (
                    <div key={insp.id} className="flex items-center gap-4 p-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-mono font-medium text-sm text-gray-800">{insp.code}</p>
                        <p className="text-xs text-gray-500">{insp.address}{insp.neighborhood ? `, ${insp.neighborhood}` : ''}</p>
                        <p className="text-xs text-gray-400">{insp.available_datetime ? formatDateTime(insp.available_datetime) : 'Aguardando agendamento'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-yellow-600">{formatCurrency(insp.price)}</p>
                        <span className="text-xs text-yellow-600 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-full">Pendente</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            {paid.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-green-500" /> Já Pago
                </h2>
                <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
                  {paid.map((insp) => (
                    <div key={insp.id} className="flex items-center gap-4 p-4">
                      <BadgeCheck className="w-5 h-5 text-green-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-mono font-medium text-sm text-gray-800">{insp.code}</p>
                        <p className="text-xs text-gray-500">{insp.address}</p>
                      </div>
                      <p className="text-sm font-medium text-green-600">{formatCurrency(insp.price)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function SummaryCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  const colors: Record<string, string> = {
    green: 'bg-green-50 border-green-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    orange: 'bg-orange-50 border-orange-200',
    blue: 'bg-blue-50 border-blue-200',
    purple: 'bg-purple-50 border-purple-200',
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-2">{icon}<p className="text-xs text-gray-500">{label}</p></div>
      <p className="text-xl font-bold text-gray-800">{value}</p>
    </div>
  );
}

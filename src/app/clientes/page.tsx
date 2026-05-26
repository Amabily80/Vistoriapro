'use client';
import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, Phone, Mail, Building2, Users, Edit, KeyRound, CheckCircle, AlertCircle } from 'lucide-react';
import { useStore } from '@/lib/store';
import Header from '@/components/layout/Header';
import { Client } from '@/types';
import { supabase } from '@/lib/supabase';

export default function ClientesPage() {
  const { state, dispatch } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', company: '', payment_type: 'pospago' as 'pospago' | 'prepago' });
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginStatus, setLoginStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({});
  const [loginMsg, setLoginMsg] = useState<Record<string, string>>({});

  function openNew() {
    setEditing(null);
    setForm({ name: '', phone: '', email: '', company: '', payment_type: 'pospago' });
    setPassword('');
    setErrors({});
    setShowForm(true);
  }

  function openEdit(client: Client) {
    setEditing(client);
    setForm({ name: client.name, phone: client.phone, email: client.email ?? '', company: client.company ?? '', payment_type: client.payment_type ?? 'pospago' });
    setPassword('');
    setErrors({});
    setShowForm(true);
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Nome obrigatório';
    if (!form.phone.trim()) e.phone = 'Telefone obrigatório';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    let savedId = editing?.id;

    if (editing) {
      dispatch({ type: 'UPDATE_CLIENT', payload: { ...editing, ...form } });
    } else {
      savedId = uuidv4();
      dispatch({ type: 'ADD_CLIENT', payload: { id: savedId, ...form, credit_balance: 0, created_at: new Date().toISOString() } });
    }

    if (form.email && password && savedId) {
      await createLogin(savedId, form.name, form.email, password);
    }

    setShowForm(false);
    setPassword('');
  }

  async function createLogin(clientId: string, name: string, email: string, pwd: string) {
    setLoginStatus((s) => ({ ...s, [clientId]: 'loading' }));
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/create-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          email, password: pwd, name,
          role: 'cliente',
          linkedId: clientId,
          linkedTable: 'clients',
        }),
      });
      const data = await res.json();
      if (data.error) {
        setLoginStatus((s) => ({ ...s, [clientId]: 'error' }));
        setLoginMsg((s) => ({ ...s, [clientId]: data.error }));
      } else {
        setLoginStatus((s) => ({ ...s, [clientId]: 'ok' }));
        setLoginMsg((s) => ({ ...s, [clientId]: 'Login criado!' }));
        // Atualiza o estado local com o user_id recém-criado
        const client = state.clients.find((c) => c.id === clientId);
        if (client && data.userId) {
          dispatch({ type: 'UPDATE_CLIENT', payload: { ...client, user_id: data.userId } });
        }
      }
    } catch {
      setLoginStatus((s) => ({ ...s, [clientId]: 'error' }));
      setLoginMsg((s) => ({ ...s, [clientId]: 'Erro ao criar login' }));
    }
  }

  function handleDelete(id: string) {
    if (!confirm('Excluir este cliente?')) return;
    dispatch({ type: 'DELETE_CLIENT', payload: id });
  }

  function getClientInspections(id: string) {
    return state.inspections.filter((i) => i.client_id === id).length;
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title="Clientes" />
      <main className="flex-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <p className="text-gray-500 text-sm">{state.clients.length} cliente{state.clients.length !== 1 ? 's' : ''} cadastrado{state.clients.length !== 1 ? 's' : ''}</p>
          <button onClick={openNew}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Plus className="w-4 h-4" /> Novo Cliente
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
            <h3 className="font-semibold text-gray-800 mb-4">{editing ? 'Editar Cliente' : 'Novo Cliente'}</h3>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <FormField label="Nome *" error={errors.name}>
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Nome do cliente"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </FormField>
              <FormField label="Telefone *" error={errors.phone}>
                <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="(41) 99999-9999"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </FormField>
              <FormField label="E-mail">
                <input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="email@exemplo.com"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </FormField>
              <FormField label="Empresa / Imobiliária">
                <input value={form.company} onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                  placeholder="Opcional"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </FormField>
              <FormField label="Tipo de Pagamento">
                <select value={form.payment_type} onChange={(e) => setForm((p) => ({ ...p, payment_type: e.target.value as 'pospago' | 'prepago' }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="pospago">Pós-pago (cobrança por vistoria)</option>
                  <option value="prepago">Pré-pago (saldo de créditos)</option>
                </select>
                {editing && editing.payment_type !== form.payment_type && (
                  <p className="text-xs text-amber-600 mt-1">
                    ⚠ Alterando tipo de pagamento. O saldo de créditos existente ({(editing.credit_balance ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}) será mantido.
                  </p>
                )}
              </FormField>
            </div>

            {/* Login creation */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <KeyRound className="w-4 h-4 text-green-600" />
                <p className="text-sm font-medium text-green-800">Criar Login de Acesso ao Portal</p>
                <span className="text-xs text-green-500">(opcional — requer e-mail preenchido)</span>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha temporária para o cliente"
                className="w-full border border-green-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <p className="text-xs text-green-600 mt-2">
                O cliente vai usar este e-mail + senha para visualizar suas vistorias e laudos.
              </p>
            </div>

            <div className="flex gap-2">
              <button onClick={handleSave}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
                {editing ? 'Salvar' : 'Cadastrar'}
              </button>
              <button onClick={() => setShowForm(false)}
                className="px-5 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50">
                Cancelar
              </button>
            </div>
          </div>
        )}

        {state.clients.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
            <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Nenhum cliente cadastrado.</p>
            <button onClick={openNew} className="mt-3 text-sm text-blue-600 hover:underline">
              Cadastrar primeiro cliente
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.clients.map((client) => {
              const inspCount = getClientInspections(client.id);
              const hasLogin = !!(client as Client & { user_id?: string }).user_id;
              const status = loginStatus[client.id];
              const msg = loginMsg[client.id];

              return (
                <div key={client.id} className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium text-gray-800">{client.name}</p>
                        {hasLogin && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 flex items-center gap-1">
                            <KeyRound className="w-2.5 h-2.5" /> Login
                          </span>
                        )}
                      </div>
                      {client.company && (
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3" /> {client.company}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(client)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(client.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <a href={`tel:${client.phone}`} className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                      <Phone className="w-3.5 h-3.5" /> {client.phone}
                    </a>
                    {client.email && (
                      <p className="flex items-center gap-2 text-sm text-gray-500">
                        <Mail className="w-3.5 h-3.5" /> {client.email}
                      </p>
                    )}
                  </div>

                  {status === 'loading' && (
                    <p className="mt-2 text-xs text-blue-500 flex items-center gap-1">
                      <span className="animate-spin w-3 h-3 border border-blue-400 border-t-transparent rounded-full" /> Criando login...
                    </p>
                  )}
                  {status === 'ok' && (
                    <p className="mt-2 text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> {msg}
                    </p>
                  )}
                  {status === 'error' && (
                    <p className="mt-2 text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {msg}
                    </p>
                  )}

                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <p className="text-xs text-gray-400">
                      {inspCount} vistoria{inspCount !== 1 ? 's' : ''} realizada{inspCount !== 1 ? 's' : ''}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${client.payment_type === 'prepago' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-500'}`}>
                      {client.payment_type === 'prepago' ? `Pré-pago • R$${(client.credit_balance ?? 0).toFixed(2)}` : 'Pós-pago'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function FormField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );
}

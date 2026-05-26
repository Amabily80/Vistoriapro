'use client';
import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, Phone, Mail, Edit, UserCheck, ToggleLeft, ToggleRight, KeyRound, CheckCircle, AlertCircle } from 'lucide-react';
import { useStore } from '@/lib/store';
import Header from '@/components/layout/Header';
import { Inspector } from '@/types';
import { supabase } from '@/lib/supabase';

export default function VistoriadoresPage() {
  const { state, dispatch } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Inspector | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginStatus, setLoginStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({});
  const [loginMsg, setLoginMsg] = useState<Record<string, string>>({});

  function openNew() {
    setEditing(null);
    setForm({ name: '', phone: '', email: '' });
    setPassword('');
    setErrors({});
    setShowForm(true);
  }

  function openEdit(inspector: Inspector) {
    setEditing(inspector);
    setForm({ name: inspector.name, phone: inspector.phone, email: inspector.email ?? '' });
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
      dispatch({ type: 'UPDATE_INSPECTOR', payload: { ...editing, ...form } });
    } else {
      savedId = uuidv4();
      dispatch({
        type: 'ADD_INSPECTOR',
        payload: { id: savedId, ...form, active: true, created_at: new Date().toISOString() },
      });
    }

    // Create login if email + password provided
    if (form.email && password && savedId) {
      await createLogin(savedId, form.name, form.email, password);
    }

    setShowForm(false);
    setPassword('');
  }

  async function createLogin(inspectorId: string, name: string, email: string, pwd: string) {
    setLoginStatus((s) => ({ ...s, [inspectorId]: 'loading' }));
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
          role: 'vistoriador',
          linkedId: inspectorId,
          linkedTable: 'inspectors',
        }),
      });
      const data = await res.json();
      if (data.error) {
        setLoginStatus((s) => ({ ...s, [inspectorId]: 'error' }));
        setLoginMsg((s) => ({ ...s, [inspectorId]: data.error }));
      } else {
        setLoginStatus((s) => ({ ...s, [inspectorId]: 'ok' }));
        setLoginMsg((s) => ({ ...s, [inspectorId]: 'Login criado!' }));
        // Atualiza o estado local com o user_id recém-criado
        const inspector = state.inspectors.find((i) => i.id === inspectorId);
        if (inspector && data.userId) {
          dispatch({ type: 'UPDATE_INSPECTOR', payload: { ...inspector, user_id: data.userId } });
        }
      }
    } catch {
      setLoginStatus((s) => ({ ...s, [inspectorId]: 'error' }));
      setLoginMsg((s) => ({ ...s, [inspectorId]: 'Erro ao criar login' }));
    }
  }

  function toggleActive(inspector: Inspector) {
    dispatch({ type: 'UPDATE_INSPECTOR', payload: { ...inspector, active: !inspector.active } });
  }

  function handleDelete(id: string) {
    if (!confirm('Excluir este vistoriador?')) return;
    dispatch({ type: 'DELETE_INSPECTOR', payload: id });
  }

  function getInspectorStats(id: string) {
    const all = state.inspections.filter((i) => i.inspector_id === id);
    return { total: all.length, done: all.filter((i) => i.status === 'concluida').length };
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title="Vistoriadores" />
      <main className="flex-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <p className="text-gray-500 text-sm">
            {state.inspectors.filter((i) => i.active).length} ativo{state.inspectors.filter((i) => i.active).length !== 1 ? 's' : ''} de {state.inspectors.length} cadastrado{state.inspectors.length !== 1 ? 's' : ''}
          </p>
          <button onClick={openNew}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Plus className="w-4 h-4" /> Novo Vistoriador
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
            <h3 className="font-semibold text-gray-800 mb-4">{editing ? 'Editar Vistoriador' : 'Novo Vistoriador'}</h3>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nome *</label>
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Nome completo"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">WhatsApp / Telefone *</label>
                <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="(41) 99999-9999"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">E-mail</label>
                <input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="email@exemplo.com"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>

            {/* Login creation */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <p className="text-sm font-medium text-blue-800">Criar Login de Acesso</p>
                <span className="text-xs text-blue-500">(opcional — requer e-mail preenchido)</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha temporária para o vistoriador"
                  className="flex-1 border border-blue-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <p className="text-xs text-blue-500 mt-2">
                O vistoriador vai usar este e-mail + senha para acessar o portal e enviar fotos.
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

        {state.inspectors.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
            <UserCheck className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Nenhum vistoriador cadastrado.</p>
            <button onClick={openNew} className="mt-3 text-sm text-blue-600 hover:underline">
              Cadastrar primeiro vistoriador
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.inspectors.map((inspector) => {
              const stats = getInspectorStats(inspector.id);
              const hasLogin = !!(inspector as Inspector & { user_id?: string }).user_id;
              const status = loginStatus[inspector.id];
              const msg = loginMsg[inspector.id];

              return (
                <div key={inspector.id} className={`bg-white rounded-xl border p-5 ${inspector.active ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-800">{inspector.name}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${inspector.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {inspector.active ? 'Ativo' : 'Inativo'}
                        </span>
                        {hasLogin && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 flex items-center gap-1">
                            <KeyRound className="w-2.5 h-2.5" /> Login
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => toggleActive(inspector)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded" title={inspector.active ? 'Desativar' : 'Ativar'}>
                        {inspector.active ? <ToggleRight className="w-4 h-4 text-green-500" /> : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      <button onClick={() => openEdit(inspector)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(inspector.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <a href={`tel:${inspector.phone}`} className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                      <Phone className="w-3.5 h-3.5" /> {inspector.phone}
                    </a>
                    {inspector.email && (
                      <p className="flex items-center gap-2 text-sm text-gray-500">
                        <Mail className="w-3.5 h-3.5" /> {inspector.email}
                      </p>
                    )}
                  </div>

                  {/* Login feedback */}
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

                  <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2">
                    <div className="text-center">
                      <p className="text-lg font-bold text-gray-700">{stats.total}</p>
                      <p className="text-xs text-gray-400">Vistorias</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold text-green-600">{stats.done}</p>
                      <p className="text-xs text-gray-400">Concluídas</p>
                    </div>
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

'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { Calculator, Info, Loader2, Paperclip, X as XIcon } from 'lucide-react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import Header from '@/components/layout/Header';
import { INSPECTION_TYPE_LABELS, InspectionType, InspectionPurpose, Inspection } from '@/types';
import { calculatePrice } from '@/lib/pricing';
import { formatCurrency, generateCode } from '@/lib/utils';
import { supabase } from '@/lib/supabase';

const TYPES = Object.entries(INSPECTION_TYPE_LABELS) as [InspectionType, string][];

export default function NovaVistoriaPage() {
  const router = useRouter();
  const { state, dispatch } = useStore();
  const { user, profile } = useAuth();

  const isClient = profile?.role === 'cliente';
  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()) ??
       state.clients.find((c) => profile?.name && c.name.toLowerCase() === profile.name.toLowerCase()))
    : null;

  const [form, setForm] = useState({
    address: '',
    neighborhood: '',
    city: 'Curitiba',
    type: 'apartamento' as InspectionType,
    purpose: 'residencial' as InspectionPurpose,
    area: '',
    furnished: false,
    rooms: '',
    bathrooms: '',
    available_datetime: '',
    client_id: '',
    inspector_id: '',
    details: '',
    price: '',
    inspector_price: '',
    priceOverride: false,
    tenant_name: '',
    owner_name: '',
    laudo_type: 'entrada' as 'entrada' | 'saida',
    accompanied: false,
    with_entry_comparison: false,
    desired_datetime: '',
  });
  const [documents, setDocuments] = useState<Array<{ name: string; type: string; dataUrl: string }>>([]);

  const [newClient, setNewClient] = useState({ name: '', phone: '', email: '', company: '' });
  const [addingClient, setAddingClient] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const basePrice = form.area
    ? calculatePrice(Number(form.area), form.furnished, form.purpose, state.pricing)
    : 0;
  const suggestedPrice = form.with_entry_comparison ? Math.round(basePrice * 1.2) : basePrice;

  useEffect(() => {
    if (!form.priceOverride && form.area) {
      setForm((prev) => ({ ...prev, price: String(suggestedPrice) }));
    }
  }, [form.area, form.furnished, form.purpose, form.priceOverride, suggestedPrice]);

  function set(field: string, value: unknown) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.address.trim()) e.address = 'Endereço obrigatório';
    if (!form.area || Number(form.area) <= 0) e.area = 'Área inválida';
    if (!isClient && !form.available_datetime) e.available_datetime = 'Data/hora obrigatória';
    if (!isClient && (!form.price || Number(form.price) <= 0)) e.price = 'Preço inválido';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSaveClient() {
    if (!newClient.name.trim() || !newClient.phone.trim()) return;
    const client = { id: uuidv4(), ...newClient, created_at: new Date().toISOString() };
    dispatch({ type: 'ADD_CLIENT', payload: client });
    set('client_id', client.id);
    setAddingClient(false);
    setNewClient({ name: '', phone: '', email: '', company: '' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitError('');
    setSubmitting(true);

    const code = generateCode('VIS', state.inspections.length + 1);
    const inspection: Inspection = {
      id: uuidv4(),
      code,
      address: form.address,
      neighborhood: form.neighborhood,
      city: form.city,
      type: form.type,
      purpose: form.purpose,
      area: Number(form.area),
      furnished: form.furnished,
      rooms: Number(form.rooms) || 0,
      bathrooms: Number(form.bathrooms) || 0,
      available_datetime: form.available_datetime,
      client_id: isClient ? (myClient?.id ?? '') : form.client_id,
      inspector_id: isClient ? '' : form.inspector_id,
      price: isClient ? suggestedPrice : Number(form.price),
      inspector_price: isClient ? 0 : (Number(form.inspector_price) || 0),
      status: isClient ? 'solicitada' : 'agendada',
      client_payment_status: 'pendente',
      inspector_payment_status: 'pendente',
      details: form.details,
      tenant_name: form.tenant_name || undefined,
      owner_name: form.owner_name || undefined,
      laudo_type: form.laudo_type,
      accompanied: form.accompanied,
      with_entry_comparison: form.laudo_type === 'saida' ? form.with_entry_comparison : false,
      desired_datetime: isClient ? (form.desired_datetime || undefined) : undefined,
      documents: documents.length > 0 ? documents : undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isClient) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { available_datetime, ...rest } = inspection;
      const clientPayload: Record<string, unknown> = { ...rest };
      if (!clientPayload.client_id) delete clientPayload.client_id;
      if (!clientPayload.inspector_id) delete clientPayload.inspector_id;
      const { error: insertError } = await supabase.from('inspections').insert(clientPayload);
      if (insertError) {
        setSubmitError(`Erro ao salvar: ${insertError.message}`);
        setSubmitting(false);
        return;
      }
      dispatch({ type: 'SET_STATE', payload: { inspections: [...state.inspections, inspection] } });
      router.push(`/vistorias/${inspection.id}`);
      return;
    }

    // Auto-deduct credit when admin creates agendada inspection for a pre-paid client
    const selectedClient = state.clients.find((c) => c.id === form.client_id);
    if (selectedClient?.payment_type === 'prepago' && inspection.price > 0) {
      const newBalance = (selectedClient.credit_balance ?? 0) - inspection.price;
      if (newBalance < -200) {
        setSubmitError(`Saldo insuficiente para este cliente.\nSaldo atual: R$ ${(selectedClient.credit_balance ?? 0).toFixed(2)}\nLimite negativo: R$ 200,00`);
        setSubmitting(false);
        return;
      }
      dispatch({ type: 'UPDATE_CLIENT', payload: { ...selectedClient, credit_balance: newBalance } });
      dispatch({ type: 'ADD_INSPECTION', payload: { ...inspection, credit_deducted: true } });
    } else {
      dispatch({ type: 'ADD_INSPECTION', payload: inspection });
    }
    router.push(`/vistorias/${inspection.id}`);
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title={isClient ? 'Solicitar Vistoria' : 'Nova Vistoria'} />
      <main className="flex-1 p-6 max-w-4xl">
        {isClient && (
          <div className="mb-5 p-4 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800">
            Preencha os dados do imóvel e envie sua solicitação. Nossa equipe entrará em contato para agendar e informar o valor.
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Property identification */}
          <Section title="Identificação do Imóvel">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Label>Endereço completo *</Label>
                <Input value={form.address} onChange={(v) => set('address', v)}
                  placeholder="Rua, número, complemento" error={errors.address} />
              </div>
              <div>
                <Label>Bairro</Label>
                <Input value={form.neighborhood} onChange={(v) => set('neighborhood', v)} placeholder="Bairro" />
              </div>
              <div>
                <Label>Cidade</Label>
                <Input value={form.city} onChange={(v) => set('city', v)} placeholder="Cidade" />
              </div>
            </div>
          </Section>

          {/* Property characteristics */}
          <Section title="Características do Imóvel">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <Label>Tipo *</Label>
                <select value={form.type} onChange={(e) => set('type', e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  {TYPES.map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Propósito *</Label>
                <select value={form.purpose} onChange={(e) => set('purpose', e.target.value as InspectionPurpose)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="residencial">Residencial</option>
                  <option value="comercial">Comercial</option>
                </select>
              </div>
              <div>
                <Label>Área (m²) *</Label>
                <Input type="number" value={form.area} onChange={(v) => set('area', v)}
                  placeholder="Ex: 75" error={errors.area} />
              </div>
              <div>
                <Label>Mobiliado *</Label>
                <select value={form.furnished ? 'sim' : 'nao'} onChange={(e) => set('furnished', e.target.value === 'sim')}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </select>
              </div>
              <div>
                <Label>Quartos</Label>
                <Input type="number" value={form.rooms} onChange={(v) => set('rooms', v)} placeholder="0" />
              </div>
              <div>
                <Label>Banheiros</Label>
                <Input type="number" value={form.bathrooms} onChange={(v) => set('bathrooms', v)} placeholder="0" />
              </div>
            </div>
          </Section>

          {/* Tenant / Owner */}
          <Section title="Partes Envolvidas">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Nome do Inquilino</Label>
                <Input value={form.tenant_name} onChange={(v) => set('tenant_name', v)} placeholder="Nome completo do inquilino" />
              </div>
              <div>
                <Label>Nome do Proprietário</Label>
                <Input value={form.owner_name} onChange={(v) => set('owner_name', v)} placeholder="Nome completo do proprietário" />
              </div>
            </div>
          </Section>

          {/* Inspection type (entrada/saida) + accompanied — visible for all */}
          <Section title="Tipo de Vistoria">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Tipo de Vistoria *</Label>
                <select value={form.laudo_type} onChange={(e) => set('laudo_type', e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="entrada">Vistoria de Entrada</option>
                  <option value="saida">Vistoria de Saída</option>
                </select>
              </div>
              <div>
                <Label>A vistoria será acompanhada?</Label>
                <select value={form.accompanied ? 'sim' : 'nao'} onChange={(e) => set('accompanied', e.target.value === 'sim')}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </select>
              </div>
              {form.laudo_type === 'saida' && (
                <div className="md:col-span-2">
                  <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
                    <input type="checkbox" checked={form.with_entry_comparison}
                      onChange={(e) => set('with_entry_comparison', e.target.checked)}
                      className="mt-0.5 w-4 h-4 text-blue-600 rounded" />
                    <div>
                      <p className="text-sm font-medium text-gray-800">Incluir comparativo com vistoria de entrada</p>
                      <p className="text-xs text-gray-500 mt-0.5">Acréscimo de 20% sobre o valor base da vistoria</p>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </Section>

          {/* Client desired datetime */}
          {isClient && (
            <Section title="Disponibilidade">
              <div className="max-w-xs">
                <Label>Data e hora desejada para a vistoria</Label>
                <Input type="datetime-local" value={form.desired_datetime} onChange={(v) => set('desired_datetime', v)} />
                <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  Nossa equipe confirmará o agendamento por contato
                </p>
              </div>
            </Section>
          )}

          {/* Document upload — client only */}
          {isClient && (
            <Section title="Documentos (opcional)">
              <p className="text-xs text-gray-500 mb-3">Anexe a vistoria de entrada ou outros documentos relevantes (PDF, imagens — máx. 5MB por arquivo)</p>
              <label className="flex items-center gap-2 cursor-pointer border border-dashed border-blue-300 text-blue-600 hover:bg-blue-50 rounded-lg px-4 py-3 text-sm w-fit">
                <Paperclip className="w-4 h-4" />
                Anexar documento
                <input type="file" multiple accept=".pdf,image/*" className="hidden"
                  onChange={(e) => {
                    if (!e.target.files) return;
                    Array.from(e.target.files).forEach((file) => {
                      if (file.size > 5 * 1024 * 1024) { alert(`Arquivo "${file.name}" excede 5MB`); return; }
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        setDocuments((prev) => [...prev, { name: file.name, type: file.type, dataUrl: ev.target!.result as string }]);
                      };
                      reader.readAsDataURL(file);
                    });
                    e.target.value = '';
                  }} />
              </label>
              {documents.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {documents.map((doc, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                      <Paperclip className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <span className="flex-1 truncate">{doc.name}</span>
                      <button type="button" onClick={() => setDocuments((prev) => prev.filter((_, j) => j !== i))}
                        className="text-gray-400 hover:text-red-500">
                        <XIcon className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {/* Approximate price for client */}
          {isClient && form.area && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-4">
              <Calculator className="w-8 h-8 text-blue-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-blue-800">Valor aproximado da vistoria</p>
                <p className="text-2xl font-bold text-blue-700">{formatCurrency(suggestedPrice)}</p>
                {form.with_entry_comparison && (
                  <p className="text-xs text-blue-600 mt-0.5">Inclui acréscimo de 20% pelo comparativo de entrada</p>
                )}
                <p className="text-xs text-gray-500 mt-1">Valor sujeito a confirmação pela nossa equipe</p>
              </div>
            </div>
          )}

          {/* Scheduling — hidden for clients (admin will schedule) */}
          {!isClient && (
            <Section title="Agendamento">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Data e Hora disponível para vistoria *</Label>
                  <Input type="datetime-local" value={form.available_datetime}
                    onChange={(v) => set('available_datetime', v)} error={errors.available_datetime} />
                  <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Horário de disponibilidade do imóvel, não do agendamento
                  </p>
                </div>
              </div>
            </Section>
          )}

          {/* Client — hidden for clients (auto-linked) */}
          {!isClient && (
            <Section title="Cliente">
              {addingClient ? (
                <div className="border border-blue-200 rounded-lg p-4 bg-blue-50 space-y-3">
                  <p className="text-sm font-medium text-blue-800">Novo Cliente</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Nome *</Label>
                      <Input value={newClient.name} onChange={(v) => setNewClient((p) => ({ ...p, name: v }))} placeholder="Nome do cliente" />
                    </div>
                    <div>
                      <Label>Telefone *</Label>
                      <Input value={newClient.phone} onChange={(v) => setNewClient((p) => ({ ...p, phone: v }))} placeholder="(41) 99999-9999" />
                    </div>
                    <div>
                      <Label>E-mail</Label>
                      <Input value={newClient.email} onChange={(v) => setNewClient((p) => ({ ...p, email: v }))} placeholder="email@exemplo.com" />
                    </div>
                    <div>
                      <Label>Empresa / Imobiliária</Label>
                      <Input value={newClient.company} onChange={(v) => setNewClient((p) => ({ ...p, company: v }))} placeholder="Opcional" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleSaveClient}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                      Salvar cliente
                    </button>
                    <button type="button" onClick={() => setAddingClient(false)}
                      className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <select value={form.client_id} onChange={(e) => set('client_id', e.target.value)}
                    className="flex-1 border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                    <option value="">Selecionar cliente existente</option>
                    {state.clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} {c.company ? `— ${c.company}` : ''}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setAddingClient(true)}
                    className="px-4 py-2.5 border border-dashed border-blue-300 text-blue-600 rounded-lg text-sm hover:bg-blue-50 whitespace-nowrap">
                    + Novo cliente
                  </button>
                </div>
              )}
            </Section>
          )}

          {/* Inspector — hidden for clients */}
          {!isClient && (
            <Section title="Vistoriador Responsável">
              <select value={form.inspector_id} onChange={(e) => set('inspector_id', e.target.value)}
                className="w-full max-w-sm border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="">Selecionar vistoriador</option>
                {state.inspectors.filter((i) => i.active).map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </select>
              {state.inspectors.length === 0 && (
                <p className="text-xs text-gray-400 mt-1">
                  Nenhum vistoriador cadastrado.{' '}
                  <a href="/vistoriadores" className="text-blue-600 hover:underline">Cadastrar agora</a>
                </p>
              )}
            </Section>
          )}

          {/* Price — hidden for clients */}
          {!isClient && (
            <Section title="Precificação">
              <div className="flex items-start gap-4 flex-wrap">
                <div className="flex-1 min-w-36 max-w-xs">
                  <Label>Valor cobrado do cliente (R$) *</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                    <input
                      type="number" step="0.01" value={form.price}
                      onChange={(e) => { set('price', e.target.value); set('priceOverride', true); }}
                      placeholder="0,00"
                      className={`w-full border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${errors.price ? 'border-red-400' : 'border-gray-200'}`}
                    />
                  </div>
                  {errors.price && <p className="text-red-500 text-xs mt-1">{errors.price}</p>}
                </div>
                <div className="flex-1 min-w-36 max-w-xs">
                  <Label>Valor a pagar ao vistoriador (R$)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                    <input
                      type="number" step="0.01" value={form.inspector_price}
                      onChange={(e) => set('inspector_price', e.target.value)}
                      placeholder="0,00"
                      className="w-full border border-gray-200 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                </div>
                {form.area && (
                  <div className="mt-6 flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5">
                    <Calculator className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="text-xs text-blue-600 font-medium">Preço sugerido</p>
                      <p className="text-lg font-bold text-blue-700">{formatCurrency(suggestedPrice)}</p>
                    </div>
                    {form.priceOverride && (
                      <button type="button" onClick={() => { set('price', String(suggestedPrice)); set('priceOverride', false); }}
                        className="ml-2 text-xs text-blue-600 underline hover:no-underline">
                        Usar sugerido
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="mt-3 text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                Tabela base: até 50m² sem mobília = R$ 180 | com mobília +40% | comercial +25%
              </div>
            </Section>
          )}

          {/* Details */}
          <Section title="Observações (internas — não exibidas no laudo)">
            <textarea
              value={form.details}
              onChange={(e) => set('details', e.target.value)}
              placeholder="Detalhes internos, instruções ao vistoriador, observações do cliente..."
              rows={4}
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white resize-none"
            />
          </Section>

          {submitError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {submitError}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={submitting}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg font-medium transition-colors">
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isClient ? 'Enviar Solicitação' : 'Agendar Vistoria'}
            </button>
            <button type="button" onClick={() => router.back()}
              className="px-6 py-3 border border-gray-200 text-gray-600 rounded-lg font-medium hover:bg-gray-50 transition-colors">
              Cancelar
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-gray-800 mb-4 text-sm uppercase tracking-wide">{title}</h3>
      {children}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-gray-600 mb-1">{children}</label>;
}

function Input({
  value, onChange, placeholder, type = 'text', error,
}: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string; error?: string;
}) {
  return (
    <>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${error ? 'border-red-400' : 'border-gray-200'}`}
      />
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </>
  );
}

'use client';
import { useState, useRef, use, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, MessageCircle, Camera, Trash2, CheckCircle,
  XCircle, PlayCircle, MapPin, Calendar, DollarSign, Wrench,
  Upload, X, ChevronDown, ImageIcon, FileText, ExternalLink,
  BadgeCheck, Clock, Banknote, Download, ChevronLeft, ChevronRight, Users,
  Send, Paperclip, Edit2, MessageSquare,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { ChatMessage } from '@/types';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import Header from '@/components/layout/Header';
import { INSPECTION_STATUS_COLORS, INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS, InspectionStatus } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { calculatePrice } from '@/lib/pricing';
import { buildWhatsAppMessage, openWhatsApp } from '@/lib/whatsapp';
import { v4 as uuidv4 } from 'uuid';

const ROOMS = ['Sala', 'Quarto 1', 'Quarto 2', 'Quarto 3', 'Cozinha', 'Banheiro', 'Área de Serviço', 'Garagem', 'Varanda', 'Externo', 'Outros'];

export default function VistoriaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { state, dispatch } = useStore();
  const { user, profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const comparisonDocInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = !profile?.role || profile.role === 'admin';
  const isInspector = profile?.role === 'vistoriador';
  const isClient = profile?.role === 'cliente';

  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()) ??
       state.clients.find((c) => profile?.name && c.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const myInspector = isInspector
    ? (state.inspectors.find((i) => i.user_id === user?.id) ??
       state.inspectors.find((i) => i.email && user?.email && i.email.toLowerCase() === user.email.toLowerCase()) ??
       state.inspectors.find((i) => profile?.name && i.name.toLowerCase() === profile.name.toLowerCase()))
    : null;

  const inspection = state.inspections.find((i) => i.id === id);
  const client = state.clients.find((c) => c.id === inspection?.client_id);
  const inspector = state.inspectors.find((i) => i.id === inspection?.inspector_id);

  // Local photo state — loaded fresh from Supabase so inspector uploads are visible immediately
  const [pagePhotos, setPagePhotos] = useState<import('@/types').Photo[]>([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const photos = photosLoaded ? pagePhotos : state.photos.filter((p) => p.inspection_id === id);

  // Access guard: clients can only see their own inspections
  const accessDenied =
    inspection &&
    ((isClient && myClient && inspection.client_id !== myClient.id) ||
     (isInspector && myInspector && inspection.inspector_id !== myInspector.id));

  const [selectedRoom, setSelectedRoom] = useState(ROOMS[0]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [editingInspectorPrice, setEditingInspectorPrice] = useState(false);
  const [inspectorPriceInput, setInspectorPriceInput] = useState('');
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState('');
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [scheduleInput, setScheduleInput] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const laudo = state.laudos.find((l) => l.inspection_id === id);

  // Always load photos fresh from Supabase — inspector uploads via portal won't be in the store
  useEffect(() => {
    supabase.from('photos').select('*').eq('inspection_id', id).order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) {
          setPagePhotos(data.map((row) => ({ ...row, dataUrl: row.data_url as string }) as import('@/types').Photo));
        }
        setPhotosLoaded(true);
      });
  }, [id]);

  useEffect(() => {
    supabase.from('chat_messages').select('*').eq('inspection_id', id).order('created_at', { ascending: true })
      .then(({ data }) => { if (data) setChatMessages(data as ChatMessage[]); });
    const channel = supabase.channel(`chat:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `inspection_id=eq.${id}` },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          // Avoid duplicating optimistic messages inserted by this client
          setChatMessages((prev) => prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  if (!inspection || accessDenied) {
    return (
      <div className="flex flex-col flex-1">
        <Header title="Vistoria não encontrada" />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-500 mb-4">Esta vistoria não existe ou você não tem acesso a ela.</p>
            <Link href="/vistorias" className="text-blue-600 hover:underline">Voltar para vistorias</Link>
          </div>
        </main>
      </div>
    );
  }

  function saveInspectorPrice() {
    const value = parseFloat(inspectorPriceInput.replace(',', '.'));
    if (isNaN(value) || value < 0) return;
    dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection!, inspector_price: value, updated_at: new Date().toISOString() } });
    setEditingInspectorPrice(false);
  }

  function savePrice() {
    const value = parseFloat(priceInput.replace(',', '.'));
    if (isNaN(value) || value < 0) return;
    dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection!, price: value, updated_at: new Date().toISOString() } });
    setEditingPrice(false);
  }

  function saveSchedule() {
    if (!scheduleInput) return;
    dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection!, available_datetime: scheduleInput, status: inspection!.status === 'solicitada' ? 'agendada' : inspection!.status, updated_at: new Date().toISOString() } });
    setEditingSchedule(false);
  }

  async function sendChatMessage() {
    if (!chatInput.trim() || sendingChat) return;
    setSendingChat(true);
    const text = chatInput.trim();
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      inspection_id: id,
      sender_id: user?.id,
      sender_name: profile?.name ?? (isAdmin ? 'Admin' : 'Cliente'),
      sender_role: profile?.role ?? 'admin',
      message: text,
      created_at: new Date().toISOString(),
    };
    // Optimistic update — show immediately
    setChatMessages((prev) => [...prev, msg]);
    setChatInput('');
    const { error } = await supabase.from('chat_messages').insert(msg);
    if (error) {
      // Rollback
      setChatMessages((prev) => prev.filter((m) => m.id !== msg.id));
      setChatInput(text);
      alert('Erro ao enviar mensagem. Tente novamente.');
    }
    setSendingChat(false);
  }

  function markClientPaid() {
    dispatch({
      type: 'UPDATE_INSPECTION',
      payload: {
        ...inspection!,
        client_payment_status: 'recebido',
        inspector_payment_status: inspection!.inspector_payment_status === 'pendente' ? 'a_pagar' : inspection!.inspector_payment_status,
        updated_at: new Date().toISOString(),
      },
    });
  }

  function updateStatus(status: InspectionStatus) {
    // Auto-deduct credit for pre-paid clients on first agendada transition
    if (status === 'agendada' && !inspection!.credit_deducted) {
      const inspClient = state.clients.find((c) => c.id === inspection!.client_id);
      if (inspClient?.payment_type === 'prepago' && inspection!.price > 0) {
        const newBalance = (inspClient.credit_balance ?? 0) - inspection!.price;
        if (newBalance < -200) {
          alert(`Saldo insuficiente.\nSaldo atual: ${formatCurrency(inspClient.credit_balance ?? 0)}\nLimite de crédito negativo: R$ 200,00`);
          setShowStatusMenu(false);
          return;
        }
        dispatch({ type: 'UPDATE_CLIENT', payload: { ...inspClient, credit_balance: newBalance } });
        dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection!, status, credit_deducted: true, updated_at: new Date().toISOString() } });
        setShowStatusMenu(false);
        return;
      }
    }
    dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection!, status, updated_at: new Date().toISOString() } });
    setShowStatusMenu(false);
  }

  function deleteInspection() {
    if (!confirm('Confirmar exclusão desta vistoria?')) return;
    dispatch({ type: 'DELETE_INSPECTION', payload: id });
    router.push('/vistorias');
  }

  function handleWhatsApp() {
    if (!inspector) { alert('Selecione um vistoriador antes de enviar.'); return; }
    const msg = buildWhatsAppMessage(inspection!, client, inspector);
    openWhatsApp(inspector.phone, msg);
  }

  function handlePhotoUpload(files: FileList | null) {
    if (!files) return;
    setUploading(true);
    let done = 0;
    const total = files.length;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const newPhoto = {
          id: uuidv4(),
          inspection_id: id,
          dataUrl,
          caption: photoCaption || file.name,
          room: selectedRoom,
          media_type: file.type.startsWith('video/') ? 'video' as const : 'photo' as const,
          created_at: new Date().toISOString(),
        };
        dispatch({ type: 'ADD_PHOTO', payload: newPhoto });
        setPagePhotos((prev) => [...prev, newPhoto]);
        done++;
        if (done === total) { setUploading(false); setPhotoCaption(''); }
      };
      reader.readAsDataURL(file);
    });
  }

  function handleComparisonDocUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      dispatch({
        type: 'UPDATE_INSPECTION',
        payload: { ...inspection!, comparison_document: { name: file.name, type: file.type, dataUrl }, updated_at: new Date().toISOString() },
      });
    };
    reader.readAsDataURL(file);
  }

  function downloadAllMedia() {
    photos.forEach((photo, i) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = photo.dataUrl;
        a.download = `${inspection!.code}_${photo.room}_${i + 1}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, i * 300);
    });
  }

  const photosByRoom = ROOMS.map((room) => ({
    room,
    photos: photos.filter((p) => p.room === room),
  })).filter((g) => g.photos.length > 0);

  const unclassified = photos.filter((p) => !ROOMS.includes(p.room));

  return (
    <div className="flex flex-col flex-1">
      <Header title={`Vistoria ${inspection.code}`} />
      <main className="flex-1 p-6 space-y-6 max-w-5xl">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <Link href="/vistorias" className="flex items-center gap-2 text-gray-500 hover:text-gray-800 text-sm">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Link>
          <div className="flex items-center gap-2">
            {/* Status badge — read-only for clients */}
            {isAdmin ? (
              <>
                <button onClick={handleWhatsApp}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  <MessageCircle className="w-4 h-4" />
                  Enviar WhatsApp
                </button>
                <div className="relative">
                  <button onClick={() => setShowStatusMenu(!showStatusMenu)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${INSPECTION_STATUS_COLORS[inspection.status]}`}>
                    {INSPECTION_STATUS_LABELS[inspection.status]}
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  {showStatusMenu && (
                    <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-40">
                      {([
                        { status: 'agendada' as InspectionStatus, icon: <Calendar className="w-4 h-4" /> },
                        { status: 'em_andamento' as InspectionStatus, icon: <PlayCircle className="w-4 h-4" /> },
                        { status: 'fotos_recebidas' as InspectionStatus, icon: <ImageIcon className="w-4 h-4" /> },
                        { status: 'laudo_em_andamento' as InspectionStatus, icon: <FileText className="w-4 h-4" /> },
                        { status: 'concluida' as InspectionStatus, icon: <CheckCircle className="w-4 h-4" /> },
                        { status: 'cancelada' as InspectionStatus, icon: <XCircle className="w-4 h-4" /> },
                      ]).map(({ status, icon }) => (
                        <button key={status} onClick={() => updateStatus(status)}
                          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 text-left">
                          {icon}
                          {INSPECTION_STATUS_LABELS[status]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button onClick={deleteInspection}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            ) : (
              <span className={`px-3 py-1.5 rounded-lg text-sm font-medium ${INSPECTION_STATUS_COLORS[inspection.status]}`}>
                {INSPECTION_STATUS_LABELS[inspection.status]}
              </span>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main info */}
          <div className="lg:col-span-2 space-y-4">
            <InfoCard title="Imóvel">
              <div className="grid grid-cols-2 gap-4">
                <InfoRow icon={<MapPin />} label="Endereço" value={`${inspection.address}, ${inspection.neighborhood} — ${inspection.city}`} />
                <InfoRow icon={<Wrench />} label="Tipo" value={`${INSPECTION_TYPE_LABELS[inspection.type]} (${inspection.purpose})`} />
                <InfoRow icon={<Wrench />} label="Área" value={`${inspection.area} m²`} />
                <InfoRow icon={<Wrench />} label="Mobiliado" value={inspection.furnished ? 'Sim' : 'Não'} />
                {inspection.rooms > 0 && <InfoRow icon={<Wrench />} label="Quartos" value={String(inspection.rooms)} />}
                {inspection.bathrooms > 0 && <InfoRow icon={<Wrench />} label="Banheiros" value={String(inspection.bathrooms)} />}
                {inspection.tenant_name && <InfoRow icon={<Users />} label="Inquilino" value={inspection.tenant_name} />}
                {inspection.owner_name && <InfoRow icon={<Users />} label="Proprietário" value={inspection.owner_name} />}
                {inspection.laudo_type && <InfoRow icon={<FileText />} label="Tipo de Vistoria" value={inspection.laudo_type === 'entrada' ? 'Entrada' : 'Saída'} />}
                {inspection.accompanied !== undefined && <InfoRow icon={<Users />} label="Acompanhada" value={inspection.accompanied ? 'Sim' : 'Não'} />}
                {inspection.with_entry_comparison && <InfoRow icon={<FileText />} label="Comparativo entrada" value="Sim (+20%)" />}
              </div>
            </InfoCard>

            <InfoCard title="Agendamento">
              <div className="grid grid-cols-2 gap-4">
                {/* Desired datetime (from client) */}
                {inspection.desired_datetime && (
                  <InfoRow icon={<Calendar />} label="Data desejada pelo cliente" value={formatDateTime(inspection.desired_datetime)} />
                )}
                {/* Scheduled datetime — editable by admin */}
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Data / Hora agendada</p>
                  {isAdmin && editingSchedule ? (
                    <div className="flex items-center gap-2">
                      <input type="datetime-local" autoFocus value={scheduleInput}
                        onChange={(e) => setScheduleInput(e.target.value)}
                        className="border border-blue-400 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      <button onClick={saveSchedule} className="text-xs bg-blue-600 text-white px-2 py-1.5 rounded-lg hover:bg-blue-700">Salvar</button>
                      <button onClick={() => setEditingSchedule(false)} className="text-xs text-gray-500">✕</button>
                    </div>
                  ) : (
                    <button onClick={isAdmin ? () => { setScheduleInput(inspection.available_datetime ?? ''); setEditingSchedule(true); } : undefined}
                      className={`flex items-center gap-2 ${isAdmin ? 'group cursor-pointer' : 'cursor-default'}`}>
                      <span className="text-sm font-medium text-gray-800">
                        {inspection.available_datetime ? formatDateTime(inspection.available_datetime) : <span className="text-gray-400 italic">A definir</span>}
                      </span>
                      {isAdmin && <Edit2 className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100" />}
                    </button>
                  )}
                </div>
                {/* Client price — editable by admin */}
                {(() => {
                  const base = calculatePrice(inspection.area, inspection.furnished, inspection.purpose, state.pricing);
                  const suggested = inspection.with_entry_comparison ? Math.round(base * 1.2) : base;
                  const displayPrice = inspection.price > 0 ? inspection.price : suggested;
                  const isSuggested = inspection.price === 0 && suggested > 0;
                  return (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Valor do cliente</p>
                      {isAdmin && editingPrice ? (
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                            <input type="number" step="0.01" autoFocus value={priceInput}
                              onChange={(e) => setPriceInput(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') savePrice(); if (e.key === 'Escape') setEditingPrice(false); }}
                              className="w-32 border border-blue-400 rounded-lg pl-7 pr-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                          </div>
                          <button onClick={savePrice} className="text-xs bg-blue-600 text-white px-2 py-1.5 rounded-lg hover:bg-blue-700">Salvar</button>
                          <button onClick={() => setEditingPrice(false)} className="text-xs text-gray-500">✕</button>
                        </div>
                      ) : (
                        <button
                          onClick={isAdmin ? () => { setPriceInput(String(displayPrice)); setEditingPrice(true); } : undefined}
                          className={`flex items-center gap-2 ${isAdmin ? 'group cursor-pointer' : 'cursor-default'}`}
                        >
                          <div>
                            <span className="text-lg font-bold text-green-700">{formatCurrency(displayPrice)}</span>
                            {isSuggested && (
                              <span className="ml-2 text-xs text-orange-500 font-medium">sugerido</span>
                            )}
                          </div>
                          {isAdmin && <Edit2 className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100" />}
                        </button>
                      )}
                    </div>
                  );
                })()}
                {isClient && inspection.price > 0 && <InfoRow icon={<DollarSign />} label="Valor da vistoria" value={formatCurrency(inspection.price)} highlight />}
                {isAdmin && (
                  <div>
                    <p className="text-xs text-gray-400 mb-0.5">Valor do vistoriador</p>
                    {editingInspectorPrice ? (
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                          <input type="number" step="0.01" autoFocus value={inspectorPriceInput}
                            onChange={(e) => setInspectorPriceInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') saveInspectorPrice(); if (e.key === 'Escape') setEditingInspectorPrice(false); }}
                            className="w-32 border border-blue-400 rounded-lg pl-7 pr-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </div>
                        <button onClick={saveInspectorPrice} className="text-xs bg-blue-600 text-white px-2 py-1.5 rounded-lg hover:bg-blue-700">Salvar</button>
                        <button onClick={() => setEditingInspectorPrice(false)} className="text-xs text-gray-500">✕</button>
                      </div>
                    ) : (
                      <button onClick={() => { setInspectorPriceInput(String(inspection.inspector_price ?? 0)); setEditingInspectorPrice(true); }}
                        className="flex items-center gap-2 group">
                        <span className="text-sm font-medium text-gray-800">
                          {inspection.inspector_price > 0 ? formatCurrency(inspection.inspector_price) : <span className="text-gray-400 italic">Não definido</span>}
                        </span>
                        <Edit2 className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </InfoCard>

            {/* Financial panel — admin only */}
            {isAdmin && (
              <InfoCard title="Financeiro">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-400 mb-2">Recebimento do cliente</p>
                    {inspection.client_payment_status === 'recebido' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm font-medium">
                        <BadgeCheck className="w-4 h-4" /> Recebido
                      </span>
                    ) : (
                      <button onClick={markClientPaid}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-100 text-yellow-700 text-sm font-medium hover:bg-yellow-200 transition-colors">
                        <Clock className="w-4 h-4" /> Marcar como Recebido
                      </button>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-2">Pagamento ao vistoriador</p>
                    {inspection.inspector_payment_status === 'pago' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm font-medium">
                        <BadgeCheck className="w-4 h-4" /> Pago
                      </span>
                    ) : inspection.inspector_payment_status === 'a_pagar' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-100 text-orange-700 text-sm font-medium">
                        <Clock className="w-4 h-4" /> A pagar — {formatCurrency(inspection.inspector_price)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 text-gray-500 text-sm">
                        <Clock className="w-4 h-4" /> Aguardando recebimento
                      </span>
                    )}
                  </div>
                </div>
              </InfoCard>
            )}

            {/* Payment status — client view */}
            {isClient && inspection.price > 0 && (
              <InfoCard title="Pagamento">
                <div className="flex items-center gap-3">
                  {inspection.client_payment_status === 'recebido' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm font-medium">
                      <BadgeCheck className="w-4 h-4" /> Pago
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-100 text-yellow-700 text-sm font-medium">
                      <Clock className="w-4 h-4" /> Pagamento pendente
                    </span>
                  )}
                </div>
              </InfoCard>
            )}

            {isAdmin && inspection.details && (
              <InfoCard title="Observações internas">
                <p className="text-sm text-gray-700 bg-yellow-50 border border-yellow-200 rounded-lg p-3">{inspection.details}</p>
              </InfoCard>
            )}

            {/* Comparison document — saída with entry comparison */}
            {isAdmin && inspection.laudo_type === 'saida' && inspection.with_entry_comparison && (
              <InfoCard title="Documento de Comparação (Entrada × Saída)">
                <input ref={comparisonDocInputRef} type="file" accept=".pdf,image/*" className="hidden"
                  onChange={(e) => handleComparisonDocUpload(e.target.files)} />
                {inspection.comparison_document ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                      <FileText className="w-5 h-5 text-blue-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{inspection.comparison_document.name}</p>
                        <p className="text-xs text-gray-400 uppercase">{inspection.comparison_document.type.split('/')[1] ?? inspection.comparison_document.type}</p>
                      </div>
                      <a href={inspection.comparison_document.dataUrl} download={inspection.comparison_document.name}
                        className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg flex-shrink-0">
                        <Download className="w-3 h-3" /> Baixar
                      </a>
                      <button onClick={() => dispatch({ type: 'UPDATE_INSPECTION', payload: { ...inspection, comparison_document: undefined, updated_at: new Date().toISOString() } })}
                        className="p-1 text-red-400 hover:text-red-600 flex-shrink-0">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button onClick={() => comparisonDocInputRef.current?.click()}
                      className="text-xs text-gray-400 hover:text-gray-600 underline">
                      Substituir documento
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm text-gray-400 mb-3">Nenhum documento de comparação anexado.</p>
                    <button onClick={() => comparisonDocInputRef.current?.click()}
                      className="flex items-center gap-2 border border-blue-300 text-blue-600 hover:bg-blue-50 px-4 py-2 rounded-lg text-sm font-medium">
                      <Upload className="w-4 h-4" />
                      Anexar Documento de Comparação
                    </button>
                    <p className="text-xs text-gray-400 mt-2">PDF ou imagem · Disponibilizado ao cliente ao concluir</p>
                  </div>
                )}
              </InfoCard>
            )}
          </div>

          {/* Side info */}
          <div className="space-y-4">
            <InfoCard title="Cliente">
              {client ? (
                <div className="space-y-2">
                  <p className="font-medium text-gray-800">{client.name}</p>
                  {client.company && <p className="text-sm text-gray-500">{client.company}</p>}
                  <a href={`tel:${client.phone}`} className="text-sm text-blue-600 hover:underline block">{client.phone}</a>
                  {client.email && <p className="text-sm text-gray-500">{client.email}</p>}
                </div>
              ) : (
                <p className="text-sm text-gray-400">Nenhum cliente vinculado.</p>
              )}
            </InfoCard>

            <InfoCard title="Vistoriador">
              {inspector ? (
                <div className="space-y-2">
                  <p className="font-medium text-gray-800">{inspector.name}</p>
                  {!isClient && (
                    <>
                      <a href={`tel:${inspector.phone}`} className="text-sm text-blue-600 hover:underline block">{inspector.phone}</a>
                      {inspector.email && <p className="text-sm text-gray-500">{inspector.email}</p>}
                      <button onClick={handleWhatsApp}
                        className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-lg hover:bg-green-100 mt-2">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Enviar vistoria
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-400">Nenhum vistoriador vinculado.</p>
              )}
            </InfoCard>

            <InfoCard title="Código">
              <p className="font-mono text-2xl font-bold text-blue-700 text-center py-2">{inspection.code}</p>
              <p className="text-xs text-gray-400 text-center">
                Criado em {new Date(inspection.created_at).toLocaleDateString('pt-BR')}
              </p>
              {isAdmin && (
                <div className="mt-3 space-y-2">
                  <Link href={`/portal/${id}`} target="_blank"
                    className="flex items-center justify-center gap-2 text-xs bg-purple-50 text-purple-700 border border-purple-200 px-3 py-2 rounded-lg hover:bg-purple-100 w-full">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Portal do Vistoriador
                  </Link>
                  {(inspection.status === 'fotos_recebidas' || inspection.status === 'laudo_em_andamento' || laudo) && (
                    <Link
                      href={laudo?.status === 'finalizado' ? `/laudos/${id}/imprimir` : `/laudos/${id}`}
                      target={laudo?.status === 'finalizado' ? '_blank' : undefined}
                      className="flex items-center justify-center gap-2 text-xs bg-orange-50 text-orange-700 border border-orange-200 px-3 py-2 rounded-lg hover:bg-orange-100 w-full">
                      <FileText className="w-3.5 h-3.5" />
                      {laudo?.status === 'finalizado' ? 'Visualizar Laudo' : laudo ? 'Elaborar Laudo' : 'Elaborar Laudo'}
                    </Link>
                  )}
                </div>
              )}
              {/* Client: download laudo when concluida */}
              {isClient && laudo && inspection.status === 'concluida' && (
                <div className="mt-3 space-y-2">
                  <Link href={`/laudos/${id}/imprimir`} target="_blank"
                    className="flex items-center justify-center gap-2 text-xs bg-green-50 text-green-700 border border-green-200 px-3 py-2 rounded-lg hover:bg-green-100 w-full">
                    <Download className="w-3.5 h-3.5" />
                    Baixar Laudo (PDF)
                  </Link>
                  {inspection.comparison_document && (
                    <a href={inspection.comparison_document.dataUrl} download={inspection.comparison_document.name}
                      className="flex items-center justify-center gap-2 text-xs bg-purple-50 text-purple-700 border border-purple-200 px-3 py-2 rounded-lg hover:bg-purple-100 w-full">
                      <Download className="w-3.5 h-3.5" />
                      Baixar Comparativo Entrada × Saída
                    </a>
                  )}
                </div>
              )}
            </InfoCard>
          </div>
        </div>

        {/* Photos Section */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-gray-800">
              Fotos da Vistoria <span className="text-gray-400 font-normal">({photos.length})</span>
            </h3>
            <div className="flex items-center gap-2">
            {photos.length > 0 && (
              <button onClick={downloadAllMedia}
                className="flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 px-3 py-2 rounded-lg text-sm">
                <Download className="w-4 h-4" /> Baixar todas
              </button>
            )}
            {isAdmin && (
              <button onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
                <Upload className="w-4 h-4" />
                Adicionar Mídias
              </button>
            )}
          </div>
          </div>

          {/* Upload controls — admin only */}
          {isAdmin && (
            <>
              <div className="mb-4 flex flex-wrap gap-3">
                <select value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {ROOMS.map((r) => <option key={r}>{r}</option>)}
                </select>
                <input value={photoCaption} onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Descrição da foto (opcional)"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1 min-w-32" />
              </div>

              <input ref={fileInputRef} type="file" multiple accept="image/*,video/*" className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files)} />

              <div
                className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center mb-5 cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); handlePhotoUpload(e.dataTransfer.files); }}
              >
                <Camera className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">Clique ou arraste fotos aqui</p>
                <p className="text-xs text-gray-300 mt-1">JPG, PNG, HEIC, MP4, MOV — múltiplos arquivos permitidos</p>
              </div>
            </>
          )}

          {/* Photos grid by room */}
          {photos.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-4">Nenhuma foto adicionada ainda.</p>
          ) : (
            <div className="space-y-6">
              {photosByRoom.map(({ room, photos: roomPhotos }) => (
                <div key={room}>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{room} ({roomPhotos.length})</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {roomPhotos.map((photo) => {
                      const globalIndex = photos.indexOf(photo);
                      return (
                        <div key={photo.id} className="rounded-lg border border-gray-200 overflow-hidden bg-black">
                          <div
                            className="relative group aspect-square cursor-pointer"
                            onClick={() => setLightboxIndex(globalIndex)}>
                            {photo.media_type === 'video' ? (
                              <>
                                <video src={photo.dataUrl} className="w-full h-full object-cover opacity-80" muted playsInline />
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <div className="bg-black/50 rounded-full p-1.5">
                                    <PlayCircle className="w-6 h-6 text-white" />
                                  </div>
                                </div>
                              </>
                            ) : (
                              <img src={photo.dataUrl} alt={photo.caption} className="w-full h-full object-cover" />
                            )}
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2">
                              <p className="text-white text-xs flex-1 truncate">{photo.caption}</p>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <a href={photo.dataUrl} download={`${inspection.code}_${photo.room}_${globalIndex + 1}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-blue-300 hover:text-blue-100">
                                  <Download className="w-4 h-4" />
                                </a>
                                {isAdmin && (
                                  <button onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DELETE_PHOTO', payload: photo.id }); setPagePhotos((prev) => prev.filter((p) => p.id !== photo.id)); }}
                                    className="ml-1 text-red-400 hover:text-red-300">
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          {photo.inspector_note && (
                            <div className="bg-orange-50 border-t border-orange-100 px-2 py-1.5">
                              <div className="flex items-start gap-1.5">
                                <MessageSquare className="w-3 h-3 text-orange-500 mt-0.5 flex-shrink-0" />
                                <p className="text-xs text-orange-700 flex-1 leading-tight">{photo.inspector_note}</p>
                              </div>
                              {isAdmin && (
                                <label className="flex items-center gap-1.5 mt-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={photo.include_in_laudo !== false}
                                    onChange={() => { const u = { ...photo, include_in_laudo: photo.include_in_laudo === false }; dispatch({ type: 'UPDATE_PHOTO', payload: u }); setPagePhotos((prev) => prev.map((p) => p.id === photo.id ? u : p)); }}
                                    className="w-3 h-3 accent-orange-500"
                                  />
                                  <span className="text-xs text-orange-600">Incluir no laudo</span>
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {isAdmin && inspection.inspector_room_notes?.[room] && (
                    <div className="mt-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-orange-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-orange-600 mb-0.5">Observação do vistoriador ({room})</p>
                        <p className="text-xs text-orange-700">{inspection.inspector_room_notes[room]}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {unclassified.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Sem classificação ({unclassified.length})</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {unclassified.map((photo) => {
                      const globalIndex = photos.indexOf(photo);
                      return (
                        <div key={photo.id} className="rounded-lg border border-gray-200 overflow-hidden bg-black">
                          <div
                            className="relative group aspect-square cursor-pointer"
                            onClick={() => setLightboxIndex(globalIndex)}>
                            {photo.media_type === 'video' ? (
                              <>
                                <video src={photo.dataUrl} className="w-full h-full object-cover opacity-80" muted playsInline />
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <div className="bg-black/50 rounded-full p-1.5">
                                    <PlayCircle className="w-6 h-6 text-white" />
                                  </div>
                                </div>
                              </>
                            ) : (
                              <img src={photo.dataUrl} alt={photo.caption} className="w-full h-full object-cover" />
                            )}
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2">
                              <p className="text-white text-xs flex-1 truncate">{photo.caption}</p>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <a href={photo.dataUrl} download={`${inspection.code}_sem-classificacao_${globalIndex + 1}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-blue-300 hover:text-blue-100">
                                  <Download className="w-4 h-4" />
                                </a>
                                {isAdmin && (
                                  <button onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DELETE_PHOTO', payload: photo.id }); setPagePhotos((prev) => prev.filter((p) => p.id !== photo.id)); }}
                                    className="ml-1 text-red-400 hover:text-red-300">
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          {photo.inspector_note && (
                            <div className="bg-orange-50 border-t border-orange-100 px-2 py-1.5">
                              <div className="flex items-start gap-1.5">
                                <MessageSquare className="w-3 h-3 text-orange-500 mt-0.5 flex-shrink-0" />
                                <p className="text-xs text-orange-700 flex-1 leading-tight">{photo.inspector_note}</p>
                              </div>
                              {isAdmin && (
                                <label className="flex items-center gap-1.5 mt-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={photo.include_in_laudo !== false}
                                    onChange={() => { const u = { ...photo, include_in_laudo: photo.include_in_laudo === false }; dispatch({ type: 'UPDATE_PHOTO', payload: u }); setPagePhotos((prev) => prev.map((p) => p.id === photo.id ? u : p)); }}
                                    className="w-3 h-3 accent-orange-500"
                                  />
                                  <span className="text-xs text-orange-600">Incluir no laudo</span>
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Documents attached by client */}
      {inspection.documents && inspection.documents.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Documentos Anexados</h3>
          <ul className="space-y-2">
            {inspection.documents.map((doc, i) => (
              <li key={i} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                <Paperclip className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <span className="flex-1 text-sm text-gray-700 truncate">{doc.name}</span>
                <a href={doc.dataUrl} download={doc.name}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg">
                  <Download className="w-3 h-3" /> Baixar
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Chat */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-blue-500" /> Mensagens
        </h3>
        <div className="space-y-3 max-h-80 overflow-y-auto mb-4 pr-1">
          {chatMessages.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Nenhuma mensagem ainda. Inicie uma conversa.</p>
          ) : (
            chatMessages.map((msg) => {
              const isMe = msg.sender_id === user?.id;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${isMe ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
                    {!isMe && <p className="text-xs font-semibold mb-1 text-gray-500">{msg.sender_name}</p>}
                    <p className="text-sm">{msg.message}</p>
                    <p className={`text-xs mt-1 ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>
                      {new Date(msg.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="flex gap-2">
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
            placeholder="Digite sua mensagem..."
            className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button onClick={sendChatMessage} disabled={sendingChat || !chatInput.trim()}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-sm font-medium">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div className="fixed inset-0 bg-black/95 z-50 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}>
          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm truncate flex-1">
                <span className="text-gray-400 mr-2">{photos[lightboxIndex].room}</span>
                <span className="text-white">{photos[lightboxIndex].caption}</span>
                <span className="text-gray-500 ml-2 text-xs">{lightboxIndex + 1}/{photos.length}</span>
              </p>
              <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                <a
                  href={photos[lightboxIndex].dataUrl}
                  download={`${inspection.code}_${photos[lightboxIndex].room}_${lightboxIndex + 1}`}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm"
                >
                  <Download className="w-4 h-4" /> Baixar
                </a>
                <button onClick={() => setLightboxIndex(null)}
                  className="text-gray-400 hover:text-white p-1.5 hover:bg-white/10 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {photos[lightboxIndex].media_type === 'video' ? (
              <video src={photos[lightboxIndex].dataUrl} controls autoPlay
                className="max-h-[75vh] w-full mx-auto rounded-lg" />
            ) : (
              <img src={photos[lightboxIndex].dataUrl} alt={photos[lightboxIndex].caption}
                className="max-h-[75vh] mx-auto rounded-lg object-contain" />
            )}

            <div className="flex items-center justify-center gap-6 mt-4">
              <button
                disabled={lightboxIndex === 0}
                onClick={() => setLightboxIndex((l) => Math.max(0, l! - 1))}
                className="text-white disabled:opacity-30 bg-white/10 hover:bg-white/20 rounded-full p-2 transition-colors">
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                disabled={lightboxIndex === photos.length - 1}
                onClick={() => setLightboxIndex((l) => Math.min(photos.length - 1, l! + 1))}
                className="text-white disabled:opacity-30 bg-white/10 hover:bg-white/20 rounded-full p-2 transition-colors">
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{title}</h3>
      {children}
    </div>
  );
}

function InfoRow({ icon, label, value, highlight }: {
  icon: React.ReactNode; label: string; value: string; highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-gray-400 mb-0.5">{label}</p>
      <p className={`text-sm font-medium ${highlight ? 'text-green-700 text-lg' : 'text-gray-800'}`}>{value}</p>
    </div>
  );
}

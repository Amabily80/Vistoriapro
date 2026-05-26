'use client';
import { useState, use, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Plus, Trash2, ChevronDown, ChevronUp, Printer,
  Camera, Save, CheckCircle, Circle,
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useStore } from '@/lib/store';
import Header from '@/components/layout/Header';
import {
  INSPECTION_TYPE_LABELS, ITEM_CONDITION_LABELS, ITEM_CONDITION_COLORS,
  type Laudo, type LaudoItem, type ItemCondition,
} from '@/types';
import { formatDateTime } from '@/lib/utils';

const ROOM_ITEMS: Record<string, string[]> = {
  'Sala': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Rodapé'],
  'Quarto 1': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Rodapé', 'Armário'],
  'Quarto 2': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Rodapé', 'Armário'],
  'Quarto 3': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Rodapé', 'Armário'],
  'Cozinha': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Pia', 'Torneira', 'Gabinete'],
  'Banheiro': ['Piso', 'Parede', 'Teto', 'Tomada', 'Interruptor', 'Janela', 'Porta', 'Vaso Sanitário', 'Pia', 'Torneira', 'Chuveiro', 'Box'],
  'Área de Serviço': ['Piso', 'Parede', 'Teto', 'Tomada', 'Tanque', 'Torneira', 'Porta'],
  'Garagem': ['Piso', 'Parede', 'Teto', 'Portão', 'Iluminação'],
  'Varanda': ['Piso', 'Parede', 'Teto', 'Grades/Guarda-corpo', 'Porta'],
  'Externo': ['Fachada', 'Portão', 'Calçada', 'Jardim'],
  'Outros': ['Item'],
};

const CONDITIONS: { value: ItemCondition; label: string }[] = [
  { value: 'bom', label: 'Bom' },
  { value: 'regular', label: 'Regular' },
  { value: 'ruim', label: 'Ruim' },
  { value: 'pessimo', label: 'Péssimo' },
];

export default function LaudoBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { state, dispatch } = useStore();

  const inspection = state.inspections.find((i) => i.id === id);
  const client = state.clients.find((c) => c.id === inspection?.client_id);
  const inspector = state.inspectors.find((i) => i.id === inspection?.inspector_id);
  const [pagePhotos, setPagePhotos] = useState(state.photos.filter((p) => p.inspection_id === id));
  const photosBootstrapped = useRef(false);
  useEffect(() => {
    if (photosBootstrapped.current) return;
    photosBootstrapped.current = true;
    import('@/lib/supabase').then(({ supabase }) =>
      supabase.from('photos').select('*').eq('inspection_id', id).order('created_at', { ascending: true })
        .then(({ data }) => {
          if (data) setPagePhotos(data.map((r) => ({ ...r, dataUrl: r.data_url as string }) as import('@/types').Photo));
        })
    );
  }, [id]);
  const photos = pagePhotos;

  const [dbLaudo, setDbLaudo] = useState<import('@/types').Laudo | null | undefined>(undefined);
  useEffect(() => {
    import('@/lib/supabase').then(({ supabase }) =>
      supabase.from('laudos').select('*').eq('inspection_id', id).single()
        .then(({ data }) => setDbLaudo(data as import('@/types').Laudo | null))
    );
  }, [id]);

  const existingLaudo = dbLaudo ?? state.laudos.find((l) => l.inspection_id === id);

  const [laudoType, setLaudoType] = useState<'entrada' | 'saida'>(existingLaudo?.type ?? inspection?.laudo_type ?? 'entrada');
  const [keysCount, setKeysCount] = useState(String(existingLaudo?.keys_count ?? ''));
  const [cleanliness, setCleanliness] = useState(existingLaudo?.cleanliness ?? '');
  const [energyMeter, setEnergyMeter] = useState(existingLaudo?.energy_meter ?? '');
  const [gasMeter, setGasMeter] = useState(existingLaudo?.gas_meter ?? '');
  const [waterMeter, setWaterMeter] = useState(existingLaudo?.water_meter ?? '');
  const [generalObs, setGeneralObs] = useState(existingLaudo?.general_observations ?? '');
  const [items, setItems] = useState<LaudoItem[]>(existingLaudo?.items ?? []);
  const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);

  const formInitialized = useRef(false);
  useEffect(() => {
    if (dbLaudo && !formInitialized.current) {
      formInitialized.current = true;
      setLaudoType(dbLaudo.type ?? inspection?.laudo_type ?? 'entrada');
      setKeysCount(String(dbLaudo.keys_count ?? ''));
      setCleanliness(dbLaudo.cleanliness ?? '');
      setEnergyMeter(dbLaudo.energy_meter ?? '');
      setGasMeter(dbLaudo.gas_meter ?? '');
      setWaterMeter(dbLaudo.water_meter ?? '');
      setGeneralObs(dbLaudo.general_observations ?? '');
      setItems(dbLaudo.items ?? []);
    }
  }, [dbLaudo]);

  // Redirect to view-only if laudo is already finalized
  useEffect(() => {
    if (existingLaudo?.status === 'finalizado') {
      router.replace(`/laudos/${id}/imprimir`);
    }
  }, [existingLaudo?.status, id]);

  if (!inspection) {
    return (
      <div className="flex flex-col flex-1">
        <Header title="Laudo não encontrado" />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-500 mb-4">Esta vistoria não existe.</p>
            <Link href="/laudos" className="text-blue-600 hover:underline">Voltar para laudos</Link>
          </div>
        </main>
      </div>
    );
  }

  if (existingLaudo?.status === 'finalizado') {
    return null; // useEffect redirect in progress
  }

  const rooms = [...new Set(photos.map((p) => p.room))];

  function toggleRoom(room: string) {
    setExpandedRooms((prev) => {
      const next = new Set(prev);
      next.has(room) ? next.delete(room) : next.add(room);
      return next;
    });
  }

  function addItem(room: string, itemName: string) {
    const roomItems = items.filter((i) => i.room === room);
    const roomIndex = rooms.indexOf(room) + 1;
    const number = `${roomIndex}.${roomItems.length + 1}`;
    setItems((prev) => [
      ...prev,
      {
        id: uuidv4(),
        room,
        number,
        name: itemName,
        condition: 'bom',
        photo_ids: [],
      },
    ]);
  }

  function updateItem(itemId: string, updates: Partial<LaudoItem>) {
    setItems((prev) => prev.map((i) => i.id === itemId ? { ...i, ...updates } : i));
  }

  function removeItem(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  function togglePhotoOnItem(itemId: string, photoId: string) {
    setItems((prev) => prev.map((i) => {
      if (i.id !== itemId) return i;
      const ids = i.photo_ids.includes(photoId)
        ? i.photo_ids.filter((p) => p !== photoId)
        : [...i.photo_ids, photoId];
      return { ...i, photo_ids: ids };
    }));
  }

  function saveLaudo(finalize = false) {
    const now = new Date().toISOString();
    const laudo: Laudo = {
      id: existingLaudo?.id ?? uuidv4(),
      inspection_id: id,
      type: laudoType,
      keys_count: keysCount ? Number(keysCount) : undefined,
      cleanliness,
      energy_meter: energyMeter,
      gas_meter: gasMeter,
      water_meter: waterMeter,
      general_observations: generalObs,
      items,
      status: finalize ? 'finalizado' : 'rascunho',
      created_at: existingLaudo?.created_at ?? now,
      updated_at: now,
    };

    if (existingLaudo) {
      dispatch({ type: 'UPDATE_LAUDO', payload: laudo });
    } else {
      dispatch({ type: 'ADD_LAUDO', payload: laudo });
    }

    if (finalize) {
      dispatch({
        type: 'UPDATE_INSPECTION',
        payload: { ...inspection!, status: 'concluida', updated_at: now },
      });
    } else {
      dispatch({
        type: 'UPDATE_INSPECTION',
        payload: { ...inspection!, status: 'laudo_em_andamento', updated_at: now },
      });
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);

    if (finalize) {
      router.push(`/laudos/${id}/imprimir`);
    }
  }

  const itemsByRoom = (room: string) => items.filter((i) => i.room === room);
  const photosByRoom = (room: string) => photos.filter((p) => p.room === room);

  return (
    <div className="flex flex-col flex-1">
      <Header title={`Laudo — ${inspection.code}`} />
      <main className="flex-1 p-6 space-y-6 max-w-5xl">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <Link href="/laudos" className="flex items-center gap-2 text-gray-500 hover:text-gray-800 text-sm">
            <ArrowLeft className="w-4 h-4" /> Laudos a Realizar
          </Link>
          <div className="flex items-center gap-2">
            {saved && (
              <span className="text-sm text-green-600 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Salvo
              </span>
            )}
            <button onClick={() => saveLaudo(false)}
              className="flex items-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg text-sm font-medium">
              <Save className="w-4 h-4" /> Salvar Rascunho
            </button>
            <Link href={`/laudos/${id}/imprimir`} target="_blank"
              className="flex items-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg text-sm font-medium">
              <Printer className="w-4 h-4" /> Visualizar
            </Link>
            <button onClick={() => saveLaudo(true)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
              <CheckCircle className="w-4 h-4" /> Finalizar Laudo
            </button>
          </div>
        </div>

        {/* Info bar */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-wrap gap-4 text-sm">
          <span><span className="text-gray-500">Imóvel:</span> <strong>{INSPECTION_TYPE_LABELS[inspection.type]}</strong> — {inspection.address}, {inspection.neighborhood}</span>
          <span><span className="text-gray-500">Área:</span> <strong>{inspection.area} m²</strong></span>
          {client && <span><span className="text-gray-500">Cliente:</span> <strong>{client.name}</strong></span>}
          {inspector && <span><span className="text-gray-500">Vistoriador:</span> <strong>{inspector.name}</strong></span>}
          <span><span className="text-gray-500">Data:</span> <strong>{formatDateTime(inspection.available_datetime)}</strong></span>
          {inspection.laudo_type && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${inspection.laudo_type === 'entrada' ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
              Vistoria de {inspection.laudo_type === 'entrada' ? 'Entrada' : 'Saída'}
            </span>
          )}
          {inspection.accompanied && (
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-200 text-blue-800">Acompanhada</span>
          )}
          {inspection.with_entry_comparison && (
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-200 text-purple-800">Com comparativo de entrada</span>
          )}
        </div>

        {/* Laudo type + general info */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Informações Gerais</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Tipo de Vistoria</label>
              <select value={laudoType} onChange={(e) => setLaudoType(e.target.value as 'entrada' | 'saida')}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="entrada">Entrada</option>
                <option value="saida">Saída</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Qtd. de Chaves</label>
              <input type="number" value={keysCount} onChange={(e) => setKeysCount(e.target.value)}
                placeholder="2"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Limpeza Geral</label>
              <select value={cleanliness} onChange={(e) => setCleanliness(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Selecione</option>
                <option>Limpo</option>
                <option>Regular</option>
                <option>Sujo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Medidor de Energia</label>
              <input value={energyMeter} onChange={(e) => setEnergyMeter(e.target.value)}
                placeholder="000000 kWh"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Medidor de Gás</label>
              <input value={gasMeter} onChange={(e) => setGasMeter(e.target.value)}
                placeholder="000000 m³"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Medidor de Água</label>
              <input value={waterMeter} onChange={(e) => setWaterMeter(e.target.value)}
                placeholder="000000 m³"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-xs font-medium text-gray-600 mb-1">Observações Gerais</label>
            <textarea value={generalObs} onChange={(e) => setGeneralObs(e.target.value)}
              rows={3} placeholder="Observações gerais sobre o imóvel..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
        </div>

        {/* Rooms */}
        {rooms.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
            <Camera className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium mb-1">Nenhuma foto recebida</p>
            <p className="text-gray-400 text-sm">Adicione fotos à vistoria para elaborar o laudo por cômodo.</p>
            <Link href={`/vistorias/${id}`} className="mt-3 inline-block text-sm text-blue-600 hover:underline">
              Ir para a vistoria
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-800">Cômodos e Itens</h3>
            {rooms.map((room, roomIndex) => {
              const expanded = expandedRooms.has(room);
              const roomPhotos = photosByRoom(room);
              const roomItems = itemsByRoom(room);
              const suggestedItems = ROOM_ITEMS[room] ?? ['Piso', 'Parede', 'Teto', 'Item'];

              return (
                <div key={room} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  {/* Room header */}
                  <button onClick={() => toggleRoom(room)}
                    className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 bg-blue-100 text-blue-700 rounded-full text-sm font-bold flex items-center justify-center">
                        {roomIndex + 1}
                      </span>
                      <span className="font-medium text-gray-800">{room}</span>
                      <span className="text-xs text-gray-400">{roomPhotos.length} foto{roomPhotos.length !== 1 ? 's' : ''} · {roomItems.length} item{roomItems.length !== 1 ? 'ns' : ''}</span>
                    </div>
                    {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>

                  {expanded && (
                    <div className="border-t border-gray-100 p-5 space-y-5">
                      {/* Room photos overview */}
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Fotos do Cômodo</p>
                        <div className="flex gap-2 flex-wrap">
                          {roomPhotos.map((photo) => (
                            <img key={photo.id} src={photo.dataUrl} alt={photo.caption}
                              className="w-20 h-20 object-cover rounded-lg border border-gray-200" />
                          ))}
                        </div>
                      </div>

                      {/* Items */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Itens</p>
                          <div className="flex gap-1 flex-wrap justify-end">
                            {suggestedItems.filter((s) => !roomItems.some((i) => i.name === s)).slice(0, 4).map((s) => (
                              <button key={s} onClick={() => addItem(room, s)}
                                className="text-xs bg-gray-100 hover:bg-blue-100 hover:text-blue-700 text-gray-600 px-2 py-1 rounded transition-colors">
                                + {s}
                              </button>
                            ))}
                            <button onClick={() => {
                              const name = prompt('Nome do item:');
                              if (name?.trim()) addItem(room, name.trim());
                            }}
                              className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 px-2 py-1 rounded flex items-center gap-1">
                              <Plus className="w-3 h-3" /> Outro
                            </button>
                          </div>
                        </div>

                        {roomItems.length === 0 ? (
                          <p className="text-sm text-gray-400 text-center py-4 border border-dashed border-gray-200 rounded-lg">
                            Adicione itens usando os botões acima
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {roomItems.map((item) => (
                              <ItemEditor
                                key={item.id}
                                item={item}
                                roomPhotos={roomPhotos}
                                onUpdate={(u) => updateItem(item.id, u)}
                                onRemove={() => removeItem(item.id)}
                                onTogglePhoto={(pid) => togglePhotoOnItem(item.id, pid)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom save bar */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 -mx-6 flex justify-end gap-3">
          <button onClick={() => saveLaudo(false)}
            className="flex items-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Salvar Rascunho
          </button>
          <button onClick={() => saveLaudo(true)}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-lg text-sm font-medium">
            <CheckCircle className="w-4 h-4" /> Finalizar e Gerar Laudo
          </button>
        </div>
      </main>
    </div>
  );
}

function ItemEditor({
  item,
  roomPhotos,
  onUpdate,
  onRemove,
  onTogglePhoto,
}: {
  item: LaudoItem;
  roomPhotos: { id: string; dataUrl: string; caption: string }[];
  onUpdate: (u: Partial<LaudoItem>) => void;
  onRemove: () => void;
  onTogglePhoto: (id: string) => void;
}) {
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-gray-400 w-8">{item.number}</span>
          <span className="font-medium text-sm text-gray-800">{item.name}</span>
        </div>
        <button onClick={onRemove} className="text-gray-300 hover:text-red-500 p-1 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Condition selector */}
      <div className="flex gap-2">
        {CONDITIONS.map(({ value, label }) => (
          <button key={value} onClick={() => onUpdate({ condition: value })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              item.condition === value
                ? 'border-transparent text-white shadow-sm'
                : 'border-gray-200 text-gray-500 hover:border-gray-300 bg-white'
            }`}
            style={item.condition === value ? { backgroundColor: conditionHex(value) } : {}}>
            <Circle className={`w-2.5 h-2.5 ${item.condition === value ? 'fill-white' : ''}`} />
            {label}
          </button>
        ))}
      </div>

      {/* Attributes */}
      <div className="grid grid-cols-3 gap-2">
        <input value={item.material ?? ''} onChange={(e) => onUpdate({ material: e.target.value })}
          placeholder="Material"
          className="border border-gray-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
        <input value={item.color ?? ''} onChange={(e) => onUpdate({ color: e.target.value })}
          placeholder="Cor"
          className="border border-gray-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
        <textarea value={item.observations ?? ''} onChange={(e) => onUpdate({ observations: e.target.value })}
          placeholder="Observações" rows={2}
          className="border border-gray-200 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 resize-none col-span-3" />
      </div>

      {/* Photo association */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <button onClick={() => setShowPhotoPicker(!showPhotoPicker)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800">
            <Camera className="w-3.5 h-3.5" />
            {item.photo_ids.length > 0 ? `${item.photo_ids.length} foto(s) vinculada(s)` : 'Vincular fotos'}
          </button>
        </div>
        {item.photo_ids.length > 0 && (
          <div className="flex gap-1.5 flex-wrap mb-2">
            {item.photo_ids.map((pid) => {
              const photo = roomPhotos.find((p) => p.id === pid);
              if (!photo) return null;
              return (
                <img key={pid} src={photo.dataUrl} alt={photo.caption}
                  className="w-14 h-14 object-cover rounded border border-blue-300" />
              );
            })}
          </div>
        )}
        {showPhotoPicker && roomPhotos.length > 0 && (
          <div className="flex gap-2 flex-wrap p-3 bg-gray-50 rounded-lg border border-gray-200">
            {roomPhotos.map((photo) => {
              const selected = item.photo_ids.includes(photo.id);
              return (
                <button key={photo.id} onClick={() => onTogglePhoto(photo.id)}
                  className={`relative rounded-lg overflow-hidden border-2 transition-all ${selected ? 'border-blue-500' : 'border-transparent'}`}>
                  <img src={photo.dataUrl} alt={photo.caption} className="w-16 h-16 object-cover" />
                  {selected && (
                    <div className="absolute inset-0 bg-blue-500/20 flex items-center justify-center">
                      <CheckCircle className="w-5 h-5 text-blue-600" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {showPhotoPicker && roomPhotos.length === 0 && (
          <p className="text-xs text-gray-400">Nenhuma foto disponível para este cômodo.</p>
        )}
      </div>
    </div>
  );
}

function conditionHex(c: ItemCondition) {
  return { bom: '#22c55e', regular: '#eab308', ruim: '#f97316', pessimo: '#dc2626' }[c];
}

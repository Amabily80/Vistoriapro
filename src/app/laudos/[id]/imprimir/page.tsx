'use client';
import { use, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Printer, ArrowLeft } from 'lucide-react';
import { useStore } from '@/lib/store';
import {
  INSPECTION_TYPE_LABELS, ITEM_CONDITION_LABELS, ITEM_CONDITION_COLORS,
} from '@/types';
import { formatDateTime } from '@/lib/utils';

export default function LaudoImprimirPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { state } = useStore();

  const inspection = state.inspections.find((i) => i.id === id);
  const client = state.clients.find((c) => c.id === inspection?.client_id);
  const inspector = state.inspectors.find((i) => i.id === inspection?.inspector_id);

  const [photos, setPhotos] = useState(state.photos.filter((p) => p.inspection_id === id));
  const [laudo, setLaudo] = useState(state.laudos.find((l) => l.inspection_id === id));
  const [loading, setLoading] = useState(true);

  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    import('@/lib/supabase').then(({ supabase }) => {
      Promise.all([
        supabase.from('photos').select('*').eq('inspection_id', id).order('created_at', { ascending: true }),
        supabase.from('laudos').select('*').eq('inspection_id', id).single(),
      ]).then(([photosRes, laudoRes]) => {
        if (photosRes.data) {
          setPhotos(photosRes.data.map((r) => ({ ...r, dataUrl: r.data_url as string }) as import('@/types').Photo));
        }
        if (laudoRes.data) {
          setLaudo(laudoRes.data as import('@/types').Laudo);
        }
        setLoading(false);
      });
    });
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400 text-sm">Carregando laudo...</p>
      </div>
    );
  }

  if (!inspection || !laudo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Laudo não encontrado.</p>
          <Link href={`/laudos/${id}`} className="text-blue-600 hover:underline">Criar Laudo</Link>
          {' · '}
          <Link href="/laudos" className="text-blue-600 hover:underline">Voltar</Link>
        </div>
      </div>
    );
  }

  const rooms = [...new Set(photos.map((p) => p.room))];
  const getPhoto = (pid: string) => photos.find((p) => p.id === pid);

  return (
    <>
      {/* Screen controls - hidden on print */}
      <div className="print:hidden fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <Link href={`/laudos/${id}`} className="flex items-center gap-2 text-gray-600 hover:text-gray-800 text-sm">
          <ArrowLeft className="w-4 h-4" /> Voltar ao Editor
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {laudo.status === 'finalizado' ? '✓ Laudo Finalizado' : 'Rascunho'}
          </span>
          <button onClick={() => window.print()}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Printer className="w-4 h-4" /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Print content */}
      <div className="print:pt-0 pt-14">
        <div className="max-w-4xl mx-auto print:max-w-none bg-white">

          {/* Cover page */}
          <div className="laudo-page cover-page">
            <div className="flex flex-col items-center justify-center min-h-screen p-12 text-center border-b-4 border-blue-700 print:border-none print:min-h-0 print:page-break-after">

              {/* Logo / Header */}
              <div className="mb-10">
                <div className="w-20 h-20 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <svg width="48" height="48" viewBox="0 0 36 36" fill="none">
                    <path d="M18 5L6 14v16h9v-8h6v8h9V14L18 5z" fill="white" fillOpacity="0.9" />
                    <circle cx="27" cy="9" r="7" fill="#22C55E" />
                    <path d="M24 9l2 2 4-4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h1 className="text-3xl font-bold text-gray-900">{state.companyName}</h1>
                <p className="text-gray-500 mt-1">Vistorias de Imóveis</p>
              </div>

              <div className="border-t border-b border-gray-200 py-8 w-full max-w-lg space-y-3">
                <p className="text-4xl font-black text-blue-700 uppercase tracking-wide">
                  Vistoria de {laudo.type === 'entrada' ? 'Entrada' : 'Saída'}
                </p>
                <p className="font-mono text-2xl font-bold text-gray-600">{inspection.code}</p>
              </div>

              <div className="mt-8 space-y-2 text-sm text-gray-600 max-w-md">
                <p><strong>Imóvel:</strong> {INSPECTION_TYPE_LABELS[inspection.type]}</p>
                <p><strong>Endereço:</strong> {inspection.address}, {inspection.neighborhood} — {inspection.city}</p>
                <p><strong>Área:</strong> {inspection.area} m²  ·  {inspection.furnished ? 'Mobiliado' : 'Sem mobília'}</p>
                <p><strong>Data:</strong> {formatDateTime(inspection.available_datetime)}</p>
                {inspection.tenant_name && <p><strong>Inquilino:</strong> {inspection.tenant_name}</p>}
                {inspection.owner_name && <p><strong>Proprietário:</strong> {inspection.owner_name}</p>}
              </div>

              <div className="mt-8 grid grid-cols-2 gap-8 text-sm w-full max-w-md">
                <div className="text-left">
                  <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Cliente</p>
                  <p className="font-semibold text-gray-800">{client?.name ?? '—'}</p>
                  {client?.company && <p className="text-gray-500 text-xs">{client.company}</p>}
                  {client?.phone && <p className="text-gray-500 text-xs">{client.phone}</p>}
                </div>
                <div className="text-left">
                  <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Vistoriador</p>
                  <p className="font-semibold text-gray-800">{inspector?.name ?? '—'}</p>
                  {inspector?.phone && <p className="text-gray-500 text-xs">{inspector.phone}</p>}
                </div>
              </div>

              <div className="mt-10 text-xs text-gray-400">
                Gerado em {new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })}
              </div>
            </div>
          </div>

          {/* General info page */}
          <div className="laudo-page p-10 print:page-break-before">
            <SectionTitle number="1" title="Informações Gerais do Imóvel" />

            <table className="w-full text-sm mb-6">
              <tbody className="divide-y divide-gray-100">
                <TableRow label="Data da Vistoria" value={formatDateTime(inspection.available_datetime)} highlight />
                <TableRow label="Tipo de Imóvel" value={INSPECTION_TYPE_LABELS[inspection.type]} />
                <TableRow label="Tipo de Vistoria" value={inspection.laudo_type === 'saida' ? 'Saída' : 'Entrada'} />
                <TableRow label="Acompanhada" value={inspection.accompanied ? 'Sim' : 'Não'} />
                {inspection.with_entry_comparison && <TableRow label="Comparativo com Entrada" value="Sim" />}
                <TableRow label="Finalidade" value={inspection.purpose === 'residencial' ? 'Residencial' : 'Comercial'} />
                <TableRow label="Área Total" value={`${inspection.area} m²`} />
                <TableRow label="Mobiliado" value={inspection.furnished ? 'Sim' : 'Não'} />
                {inspection.rooms > 0 && <TableRow label="Dormitórios" value={String(inspection.rooms)} />}
                {inspection.bathrooms > 0 && <TableRow label="Banheiros" value={String(inspection.bathrooms)} />}
                <TableRow label="Endereço" value={`${inspection.address}, ${inspection.neighborhood} — ${inspection.city}`} />
                {laudo.keys_count !== undefined && <TableRow label="Chaves Entregues" value={String(laudo.keys_count)} />}
                {laudo.cleanliness && <TableRow label="Limpeza" value={laudo.cleanliness} />}
                {laudo.energy_meter && <TableRow label="Medidor de Energia" value={laudo.energy_meter} />}
                {laudo.gas_meter && <TableRow label="Medidor de Gás" value={laudo.gas_meter} />}
                {laudo.water_meter && <TableRow label="Medidor de Água" value={laudo.water_meter} />}
              </tbody>
            </table>

            {laudo.general_observations && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Observações Gerais</p>
                <p className="text-sm text-gray-700">{laudo.general_observations}</p>
              </div>
            )}

            {inspection.details && (
              <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Notas Internas</p>
                <p className="text-sm text-gray-700">{inspection.details}</p>
              </div>
            )}
          </div>

          {/* Rooms */}
          {rooms.map((room, roomIndex) => {
            const roomPhotos = photos.filter((p) => p.room === room);
            const roomItems = laudo.items.filter((i) => i.room === room);

            return (
              <div key={room} className="laudo-page p-10 print:page-break-before">
                <SectionTitle number={String(roomIndex + 2)} title={room} />

                {/* Overview photos for the room */}
                {roomPhotos.length > 0 && (
                  <div className="mb-6">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Fotos Panorâmicas</p>
                    <div className="grid grid-cols-3 gap-3">
                      {roomPhotos.map((photo) => (
                        <div key={photo.id} className="rounded-lg overflow-hidden border border-gray-200">
                          <img src={photo.dataUrl} alt={photo.caption} className="w-full h-32 object-cover" />
                          {photo.caption && (
                            <p className="text-xs text-gray-500 px-2 py-1 break-words">{photo.caption}</p>
                          )}
                          {photo.inspector_note && photo.include_in_laudo !== false && (
                            <div className="px-2 pb-1.5 bg-orange-50 border-t border-orange-100">
                              <p className="text-xs text-orange-700 leading-tight">{photo.inspector_note}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {inspection.inspector_room_notes?.[room] && (
                  <div className="mb-6 bg-orange-50 border border-orange-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-orange-700 uppercase mb-1">Observações do Vistoriador</p>
                    <p className="text-sm text-orange-800">{inspection.inspector_room_notes[room]}</p>
                  </div>
                )}

                {/* Items */}
                {roomItems.length > 0 && (
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Itens Vistoriados</p>
                    {roomItems.map((item) => {
                      const itemPhotos = item.photo_ids.map(getPhoto).filter(Boolean);
                      return (
                        <div key={item.id} className="border border-gray-200 rounded-lg overflow-hidden">
                          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-200">
                            <span className="font-mono text-xs text-gray-400 w-8">{item.number}</span>
                            <span className="font-semibold text-gray-800 flex-1">{item.name}</span>
                            <div className="flex items-center gap-2">
                              <span className={`w-3 h-3 rounded-full ${ITEM_CONDITION_COLORS[item.condition]}`} />
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${conditionBadge(item.condition)}`}>
                                {ITEM_CONDITION_LABELS[item.condition]}
                              </span>
                            </div>
                          </div>
                          <div className="px-4 py-3">
                            <div className="grid grid-cols-3 gap-4 text-sm mb-3">
                              {item.material && (
                                <div>
                                  <p className="text-xs text-gray-400">Material</p>
                                  <p className="text-gray-700">{item.material}</p>
                                </div>
                              )}
                              {item.color && (
                                <div>
                                  <p className="text-xs text-gray-400">Cor</p>
                                  <p className="text-gray-700">{item.color}</p>
                                </div>
                              )}
                              {item.observations && (
                                <div>
                                  <p className="text-xs text-gray-400">Observações</p>
                                  <p className="text-gray-700">{item.observations}</p>
                                </div>
                              )}
                            </div>
                            {itemPhotos.length > 0 && (
                              <div className="flex gap-2 flex-wrap">
                                {itemPhotos.map((photo) => photo && (
                                  <img key={photo.id} src={photo.dataUrl} alt={photo.caption}
                                    className="w-28 h-28 object-cover rounded-lg border border-gray-200" />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Signature page */}
          <div className="laudo-page p-10 print:page-break-before">
            <SectionTitle number={String(rooms.length + 2)} title="Assinaturas" />

            <div className="grid grid-cols-2 gap-10 mt-8">
              {[
                { label: 'Locador / Proprietário', name: inspection.owner_name },
                { label: 'Locatário / Inquilino', name: inspection.tenant_name },
              ].map(({ label, name }) => (
                <div key={label} className="text-center">
                  <div className="border-b-2 border-gray-400 h-16 mb-3" />
                  <p className="text-sm font-medium text-gray-700">{label}</p>
                  {name && <p className="text-xs text-gray-500 mt-0.5">{name}</p>}
                </div>
              ))}
            </div>

            <div className="mt-12 text-center text-xs text-gray-400 border-t border-gray-200 pt-6">
              <p>{state.companyName} · Curitiba, {new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })}</p>
              <p className="mt-1">Laudo #{inspection.code}</p>
            </div>
          </div>

        </div>
      </div>

      <style>{`
        @media print {
          body { margin: 0; }
          .print\\:page-break-before { page-break-before: always; }
          .print\\:page-break-after { page-break-after: always; }
        }
      `}</style>
    </>
  );
}

function SectionTitle({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-6 pb-3 border-b-2 border-blue-600">
      <span className="w-8 h-8 bg-blue-600 text-white rounded-full text-sm font-bold flex items-center justify-center flex-shrink-0">
        {number}
      </span>
      <h2 className="text-xl font-bold text-gray-900">{title}</h2>
    </div>
  );
}

function TableRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <tr className={highlight ? 'bg-blue-50' : ''}>
      <td className={`py-2 pr-4 font-medium w-40 ${highlight ? 'text-blue-700' : 'text-gray-500'}`}>{label}</td>
      <td className={`py-2 ${highlight ? 'text-blue-900 font-semibold' : 'text-gray-800'}`}>{value}</td>
    </tr>
  );
}

function conditionBadge(c: string) {
  return {
    bom: 'bg-green-100 text-green-700',
    regular: 'bg-yellow-100 text-yellow-700',
    ruim: 'bg-orange-100 text-orange-700',
    pessimo: 'bg-red-100 text-red-700',
  }[c] ?? 'bg-gray-100 text-gray-600';
}

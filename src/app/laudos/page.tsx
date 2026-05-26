'use client';
import Link from 'next/link';
import { FileText, Clock, Camera, ArrowRight } from 'lucide-react';
import { useStore } from '@/lib/store';
import Header from '@/components/layout/Header';
import { INSPECTION_STATUS_LABELS, INSPECTION_STATUS_COLORS, INSPECTION_TYPE_LABELS } from '@/types';
import { formatDateTime, formatCurrency } from '@/lib/utils';

export default function LaudosPage() {
  const { state } = useStore();

  const pending = state.inspections.filter(
    (i) => i.status === 'fotos_recebidas' || i.status === 'laudo_em_andamento'
  );

  const getClient = (id: string) => state.clients.find((c) => c.id === id);
  const getInspector = (id: string) => state.inspectors.find((i) => i.id === id);
  const getPhotoCount = (inspectionId: string) =>
    state.photos.filter((p) => p.inspection_id === inspectionId).length;
  const getLaudo = (inspectionId: string) =>
    state.laudos.find((l) => l.inspection_id === inspectionId);

  if (pending.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <Header title="Laudos a Realizar" />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <FileText className="w-16 h-16 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-500 font-medium mb-1">Nenhum laudo pendente</p>
            <p className="text-gray-400 text-sm">
              Laudos aparecem aqui quando o vistoriador envia as fotos.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title="Laudos a Realizar" />
      <main className="flex-1 p-6">
        <p className="text-gray-500 text-sm mb-6">
          {pending.length} laudo{pending.length !== 1 ? 's' : ''} aguardando elaboração
        </p>

        <div className="space-y-3">
          {pending.map((inspection) => {
            const client = getClient(inspection.client_id);
            const inspector = getInspector(inspection.inspector_id);
            const photoCount = getPhotoCount(inspection.id);
            const laudo = getLaudo(inspection.id);

            return (
              <div key={inspection.id}
                className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4 hover:border-blue-300 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-orange-500" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-mono font-bold text-gray-800">{inspection.code}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${INSPECTION_STATUS_COLORS[inspection.status]}`}>
                      {INSPECTION_STATUS_LABELS[inspection.status]}
                    </span>
                    {laudo && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium">
                        Laudo iniciado
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 font-medium truncate">
                    {INSPECTION_TYPE_LABELS[inspection.type]} — {inspection.address}, {inspection.neighborhood}
                  </p>
                  <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-400">
                    {client && <span>{client.name}</span>}
                    {inspector && <span>Vistoriador: {inspector.name}</span>}
                    <span className="flex items-center gap-1">
                      <Camera className="w-3 h-3" /> {photoCount} foto{photoCount !== 1 ? 's' : ''}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDateTime(inspection.available_datetime)}
                    </span>
                    <span className="text-green-600 font-medium">{formatCurrency(inspection.price)}</span>
                  </div>
                </div>

                <Link href={`/laudos/${inspection.id}`}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex-shrink-0 transition-colors">
                  {laudo ? 'Continuar Laudo' : 'Elaborar Laudo'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

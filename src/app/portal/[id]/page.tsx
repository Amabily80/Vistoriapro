'use client';
import { useState, useRef, use, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Camera, Upload, X, CheckCircle, MapPin, Calendar, ArrowLeft, Loader2, PlayCircle, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { INSPECTION_TYPE_LABELS, INSPECTION_STATUS_LABELS, Inspection, Photo } from '@/types';
import { formatDateTime } from '@/lib/utils';

const ROOMS = ['Sala', 'Quarto 1', 'Quarto 2', 'Quarto 3', 'Cozinha', 'Banheiro', 'Área de Serviço', 'Garagem', 'Varanda', 'Externo', 'Outros'];

export default function PortalInspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loadingInspection, setLoadingInspection] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [selectedRoom, setSelectedRoom] = useState(ROOMS[0]);
  const [caption, setCaption] = useState('');
  const [inspectorNote, setInspectorNote] = useState('');
  // Room-level observations: { [roomName]: note }
  const [roomNotes, setRoomNotes] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from('inspections')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error || !data) {
        setNotFound(true);
      } else {
        setInspection(data as Inspection);
        // Pre-fill existing room notes
        if ((data as Inspection).inspector_room_notes) {
          setRoomNotes((data as Inspection).inspector_room_notes ?? {});
        }
        const { data: photosData } = await supabase
          .from('photos')
          .select('*')
          .eq('inspection_id', id);
        if (photosData) {
          setPhotos(photosData.map((p) => ({ ...p, dataUrl: p.data_url })) as Photo[]);
        }
      }
      setLoadingInspection(false);
    }
    load();
  }, [id]);

  if (loadingInspection) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-white animate-spin" />
      </div>
    );
  }

  if (notFound || !inspection) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full">
          <p className="text-gray-500 mb-4">Vistoria não encontrada.</p>
          <Link href="/portal" className="text-blue-600 hover:underline text-sm">Tentar outro código</Link>
        </div>
      </div>
    );
  }

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const MAX_SIZE = 100 * 1024 * 1024;
    const validFiles = Array.from(files).filter((f) => {
      if (f.size > MAX_SIZE) {
        alert(`"${f.name}" é grande demais (máx 100 MB).`);
        return false;
      }
      return true;
    });
    if (validFiles.length === 0) return;

    setUploading(true);
    setUploadError(null);
    let done = 0;
    let failed = 0;
    validFiles.forEach((file) => {
      const isVideo = file.type.startsWith('video/');
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        const newPhoto: Photo = {
          id: uuidv4(),
          inspection_id: id,
          dataUrl,
          caption: caption || file.name,
          inspector_note: inspectorNote || undefined,
          include_in_laudo: true,
          room: selectedRoom,
          media_type: isVideo ? 'video' : 'photo',
          created_at: new Date().toISOString(),
        };
        const { error } = await supabase.from('photos').insert({
          id: newPhoto.id,
          inspection_id: newPhoto.inspection_id,
          data_url: dataUrl,
          caption: newPhoto.caption,
          inspector_note: newPhoto.inspector_note ?? null,
          include_in_laudo: true,
          room: newPhoto.room,
          media_type: newPhoto.media_type,
          created_at: newPhoto.created_at,
        });
        if (error) {
          failed++;
          console.error('[upload error]', error.message);
        } else {
          setPhotos((prev) => [...prev, newPhoto]);
        }
        done++;
        if (done === validFiles.length) {
          setUploading(false);
          const saved = done - failed;
          if (saved > 0) setUploadedCount((c) => c + saved);
          if (failed > 0) setUploadError(`Erro ao salvar ${failed} arquivo(s). Verifique sua conexão e tente novamente.`);
          setCaption('');
          setInspectorNote('');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleDelete(photoId: string) {
    await supabase.from('photos').delete().eq('id', photoId);
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  }

  async function handleSubmit() {
    if (photos.length === 0) return;
    // Save room notes + mark as submitted
    await supabase
      .from('inspections')
      .update({
        status: 'fotos_recebidas',
        inspector_room_notes: Object.keys(roomNotes).length > 0 ? roomNotes : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">Mídias Enviadas!</h2>
          <p className="text-gray-500 text-sm mb-2">
            {photos.length} mídia{photos.length !== 1 ? 's' : ''} enviada{photos.length !== 1 ? 's' : ''} com sucesso.
          </p>
          <p className="text-gray-400 text-xs">O escritório foi notificado e irá preparar o laudo.</p>
        </div>
      </div>
    );
  }

  const photosByRoom = ROOMS.map((r) => ({
    room: r,
    photos: photos.filter((p) => p.room === r),
  })).filter((g) => g.photos.length > 0);

  const roomsWithPhotos = [...new Set(photos.map((p) => p.room))];

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="bg-slate-800 border-b border-slate-700 px-4 py-4">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link href="/portal" className="text-slate-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <p className="text-white font-bold font-mono">{inspection.code}</p>
            <p className="text-slate-400 text-xs">{INSPECTION_TYPE_LABELS[inspection.type]} · {INSPECTION_STATUS_LABELS[inspection.status]}</p>
          </div>
          <span className="text-xs text-slate-400 bg-slate-700 px-2 py-1 rounded-lg">
            {photos.length} mídia{photos.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Property info */}
        <div className="bg-white rounded-2xl p-5">
          <h3 className="font-semibold text-gray-800 mb-3">Dados do Imóvel</h3>
          <div className="space-y-2">
            <div className="flex items-start gap-2 text-sm text-gray-600">
              <MapPin className="w-4 h-4 mt-0.5 text-gray-400 flex-shrink-0" />
              <span>{inspection.address}, {inspection.neighborhood} — {inspection.city}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span>{formatDateTime(inspection.available_datetime)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-400">Área:</span>
              <span className="font-medium text-gray-700">{inspection.area} m²</span>
              <span className="text-gray-400 mx-1">·</span>
              <span className="text-gray-400">Mobiliado:</span>
              <span className="font-medium text-gray-700">{inspection.furnished ? 'Sim' : 'Não'}</span>
            </div>
          </div>
        </div>

        {/* Add photos */}
        <div className="bg-white rounded-2xl p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Adicionar Fotos</h3>
          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Cômodo</label>
              <select value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                {ROOMS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Descrição da foto (opcional)</label>
              <input value={caption} onChange={(e) => setCaption(e.target.value)}
                placeholder="Ex: Vista da janela, detalhe do piso..."
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Observação do vistoriador (opcional — aparecerá no laudo se o admin aprovar)
              </label>
              <textarea value={inspectorNote} onChange={(e) => setInspectorNote(e.target.value)}
                placeholder="Ex: Parede com infiltração, piso riscado..."
                rows={2}
                className="w-full border border-orange-200 bg-orange-50 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none" />
            </div>
          </div>

          <input ref={fileInputRef} type="file" multiple accept="image/*,video/*" capture="environment"
            className="hidden" onChange={(e) => handleFiles(e.target.files)} />

          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-xl text-sm font-semibold">
              <Camera className="w-5 h-5" />
              Câmera / Vídeo
            </button>
            <button onClick={() => {
              if (fileInputRef.current) {
                fileInputRef.current.removeAttribute('capture');
                fileInputRef.current.click();
                fileInputRef.current.setAttribute('capture', 'environment');
              }
            }}
              className="flex items-center justify-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-3 rounded-xl text-sm font-semibold">
              <Upload className="w-5 h-5" />
              Galeria
            </button>
          </div>
          <p className="text-xs text-gray-400 text-center mt-2">Fotos e vídeos aceitos · Máx. 100 MB por arquivo</p>

          {uploading && (
            <p className="text-center text-sm text-blue-600 mt-3 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Salvando mídias...
            </p>
          )}
          {uploadError && !uploading && (
            <p className="text-center text-sm text-red-600 mt-3 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {uploadError}
            </p>
          )}
          {uploadedCount > 0 && !uploading && (
            <p className="text-center text-sm text-green-600 mt-3 flex items-center justify-center gap-1">
              <CheckCircle className="w-4 h-4" />
              {uploadedCount} mídia{uploadedCount !== 1 ? 's' : ''} adicionada{uploadedCount !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        {/* Room-level observations */}
        {roomsWithPhotos.length > 0 && (
          <div className="bg-white rounded-2xl p-5">
            <h3 className="font-semibold text-gray-800 mb-1 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-orange-500" />
              Observações por Cômodo
            </h3>
            <p className="text-xs text-gray-400 mb-4">Adicione observações gerais sobre cada cômodo (visíveis apenas para o escritório)</p>
            <div className="space-y-3">
              {roomsWithPhotos.map((room) => (
                <div key={room}>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{room}</label>
                  <textarea
                    value={roomNotes[room] ?? ''}
                    onChange={(e) => setRoomNotes((prev) => ({ ...prev, [room]: e.target.value }))}
                    placeholder={`Observações sobre ${room.toLowerCase()}...`}
                    rows={2}
                    className="w-full border border-orange-200 bg-orange-50 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Photos grid */}
        {photosByRoom.length > 0 && (
          <div className="bg-white rounded-2xl p-5 space-y-4">
            <h3 className="font-semibold text-gray-800">Mídias Adicionadas</h3>
            {photosByRoom.map(({ room, photos: rPhotos }) => (
              <div key={room}>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  {room} ({rPhotos.length})
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {rPhotos.map((photo) => (
                    <div key={photo.id} className="relative rounded-xl overflow-hidden border border-gray-200 bg-black">
                      <div className="aspect-square">
                        {photo.media_type === 'video' ? (
                          <>
                            <video src={photo.dataUrl} className="w-full h-full object-cover opacity-80" muted playsInline />
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <PlayCircle className="w-8 h-8 text-white drop-shadow" />
                            </div>
                          </>
                        ) : (
                          <img src={photo.dataUrl} alt={photo.caption} className="w-full h-full object-cover" />
                        )}
                      </div>
                      {photo.inspector_note && (
                        <div className="bg-orange-50 px-2 py-1 border-t border-orange-100">
                          <p className="text-xs text-orange-700 leading-tight truncate">{photo.inspector_note}</p>
                        </div>
                      )}
                      <button
                        onClick={() => handleDelete(photo.id)}
                        className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {photos.length > 0 && (
          <button onClick={handleSubmit}
            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-4 rounded-2xl text-base font-bold shadow-lg">
            <CheckCircle className="w-5 h-5" />
            Finalizar e Enviar {photos.length} Mídia{photos.length !== 1 ? 's' : ''}
          </button>
        )}

        <p className="text-center text-xs text-slate-500 pb-4">
          Após finalizar, o escritório irá elaborar o laudo.
        </p>
      </div>
    </div>
  );
}

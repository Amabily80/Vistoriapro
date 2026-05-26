import { Inspection, Inspector, INSPECTION_TYPE_LABELS } from '@/types';

export function buildWhatsAppMessage(
  inspection: Inspection,
  _client: unknown,
  _inspector: Inspector | undefined
): string {
  const date = new Date(inspection.available_datetime);
  const dateStr = date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines = [
    `📋 *VISTORIA AGENDADA — ${inspection.code}*`,
    ``,
    `📍 *Imóvel:* ${INSPECTION_TYPE_LABELS[inspection.type]} — ${inspection.purpose === 'comercial' ? 'Comercial' : 'Residencial'}`,
    `🏠 *Endereço:* ${inspection.address}, ${inspection.neighborhood} — ${inspection.city}`,
    `📐 *Área:* ${inspection.area} m²`,
    `🛋 *Mobiliado:* ${inspection.furnished ? 'Sim' : 'Não'}`,
    inspection.rooms > 0 ? `🛏 *Quartos:* ${inspection.rooms}` : '',
    inspection.bathrooms > 0 ? `🚿 *Banheiros:* ${inspection.bathrooms}` : '',
    inspection.laudo_type ? `📝 *Tipo:* Vistoria de ${inspection.laudo_type === 'entrada' ? 'Entrada' : 'Saída'}` : '',
    inspection.accompanied ? `👥 *Acompanhada:* Sim` : '',
    ``,
    `📅 *Data/Hora disponível:* ${dateStr} às ${timeStr}`,
    ``,
    `📸 *Para enviar as fotos, acesse:*`,
    `${typeof window !== 'undefined' ? window.location.origin : ''}/portal/${inspection.id}`,
    ``,
    `_Sistema VistoriaPro_`,
  ];

  return lines.filter((l) => l !== '').join('\n');
}

export function openWhatsApp(phone: string, message: string): void {
  const cleaned = phone.replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  window.open(`https://wa.me/55${cleaned}?text=${encoded}`, '_blank');
}

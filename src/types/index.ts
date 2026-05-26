export type InspectionType =
  | 'apartamento'
  | 'casa'
  | 'sobrado'
  | 'studio'
  | 'loft'
  | 'loja'
  | 'sala'
  | 'galpao'
  | 'garagem'
  | 'duplex'
  | 'predio'
  | 'terreno'
  | 'chacara';

export type InspectionPurpose = 'residencial' | 'comercial';

export type InspectionStatus =
  | 'solicitada'
  | 'agendada'
  | 'em_andamento'
  | 'fotos_recebidas'
  | 'laudo_em_andamento'
  | 'concluida'
  | 'cancelada';

export type ItemCondition = 'bom' | 'regular' | 'ruim' | 'pessimo';

export interface LaudoItem {
  id: string;
  room: string;
  number: string;
  name: string;
  condition: ItemCondition;
  material?: string;
  color?: string;
  observations?: string;
  photo_ids: string[];
}

export interface Laudo {
  id: string;
  inspection_id: string;
  type: 'entrada' | 'saida';
  keys_count?: number;
  cleanliness?: string;
  energy_meter?: string;
  gas_meter?: string;
  water_meter?: string;
  general_observations?: string;
  items: LaudoItem[];
  status: 'rascunho' | 'finalizado';
  created_at: string;
  updated_at: string;
}

export interface Inspector {
  id: string;
  name: string;
  phone: string;
  email?: string;
  active: boolean;
  user_id?: string;
  created_at: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  user_id?: string;
  payment_type?: 'pospago' | 'prepago';
  credit_balance?: number;
  created_at: string;
}

export interface CreditRequest {
  id: string;
  client_id: string;
  amount: number;
  status: 'pendente' | 'cobrado' | 'pago';
  created_at: string;
}

export interface ChatMessage {
  id: string;
  inspection_id: string;
  sender_id?: string;
  sender_name: string;
  sender_role: string;
  message: string;
  created_at: string;
}

export interface Photo {
  id: string;
  inspection_id: string;
  dataUrl: string;
  caption: string;
  room: string;
  media_type?: 'photo' | 'video';
  inspector_note?: string;
  include_in_laudo?: boolean;
  created_at: string;
}

export type ClientPaymentStatus = 'pendente' | 'recebido';
export type InspectorPaymentStatus = 'pendente' | 'a_pagar' | 'pago';

export interface Inspection {
  id: string;
  code: string;
  address: string;
  neighborhood: string;
  city: string;
  type: InspectionType;
  purpose: InspectionPurpose;
  area: number;
  furnished: boolean;
  rooms: number;
  bathrooms: number;
  available_datetime: string;
  client_id: string;
  inspector_id: string;
  price: number;
  inspector_price: number;
  status: InspectionStatus;
  client_payment_status: ClientPaymentStatus;
  inspector_payment_status: InspectorPaymentStatus;
  details: string;
  tenant_name?: string;
  owner_name?: string;
  laudo_type?: 'entrada' | 'saida';
  accompanied?: boolean;
  with_entry_comparison?: boolean;
  desired_datetime?: string;
  scheduled_datetime?: string;
  documents?: Array<{ name: string; type: string; dataUrl: string }>;
  comparison_document?: { name: string; type: string; dataUrl: string };
  credit_deducted?: boolean;
  inspector_room_notes?: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export const INSPECTION_TYPE_LABELS: Record<InspectionType, string> = {
  apartamento: 'Apartamento',
  casa: 'Casa',
  sobrado: 'Sobrado',
  studio: 'Studio',
  loft: 'Loft',
  loja: 'Loja',
  sala: 'Sala',
  galpao: 'Galpão',
  garagem: 'Garagem',
  duplex: 'Duplex',
  predio: 'Prédio',
  terreno: 'Terreno',
  chacara: 'Chácara',
};

export const INSPECTION_STATUS_LABELS: Record<InspectionStatus, string> = {
  solicitada: 'Solicitada',
  agendada: 'Agendada',
  em_andamento: 'Em Andamento',
  fotos_recebidas: 'Fotos Recebidas',
  laudo_em_andamento: 'Laudo em Andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export const INSPECTION_STATUS_COLORS: Record<InspectionStatus, string> = {
  solicitada: 'bg-pink-100 text-pink-700',
  agendada: 'bg-blue-100 text-blue-700',
  em_andamento: 'bg-yellow-100 text-yellow-700',
  fotos_recebidas: 'bg-purple-100 text-purple-700',
  laudo_em_andamento: 'bg-orange-100 text-orange-700',
  concluida: 'bg-green-100 text-green-700',
  cancelada: 'bg-red-100 text-red-700',
};

export const ITEM_CONDITION_LABELS: Record<ItemCondition, string> = {
  bom: 'Bom',
  regular: 'Regular',
  ruim: 'Ruim',
  pessimo: 'Péssimo',
};

export const ITEM_CONDITION_COLORS: Record<ItemCondition, string> = {
  bom: 'bg-green-500',
  regular: 'bg-yellow-400',
  ruim: 'bg-orange-500',
  pessimo: 'bg-red-600',
};

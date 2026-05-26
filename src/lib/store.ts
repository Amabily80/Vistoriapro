'use client';
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import type { Inspection, Inspector, Client, Photo, Laudo, CreditRequest } from '@/types';
import type { PricingConfig } from './pricing';
import { DEFAULT_PRICING } from './pricing';
import { supabase } from './supabase';

export interface AppState {
  inspections: Inspection[];
  inspectors: Inspector[];
  clients: Client[];
  photos: Photo[];
  laudos: Laudo[];
  credit_requests: CreditRequest[];
  pricing: PricingConfig;
  companyName: string;
  companyPhone: string;
  companyLogo: string;
}

export type Action =
  | { type: 'SET_STATE'; payload: Partial<AppState> }
  | { type: 'ADD_INSPECTION'; payload: Inspection }
  | { type: 'UPDATE_INSPECTION'; payload: Inspection }
  | { type: 'DELETE_INSPECTION'; payload: string }
  | { type: 'ADD_INSPECTOR'; payload: Inspector }
  | { type: 'UPDATE_INSPECTOR'; payload: Inspector }
  | { type: 'DELETE_INSPECTOR'; payload: string }
  | { type: 'ADD_CLIENT'; payload: Client }
  | { type: 'UPDATE_CLIENT'; payload: Client }
  | { type: 'DELETE_CLIENT'; payload: string }
  | { type: 'ADD_PHOTO'; payload: Photo }
  | { type: 'UPDATE_PHOTO'; payload: Photo }
  | { type: 'DELETE_PHOTO'; payload: string }
  | { type: 'ADD_LAUDO'; payload: Laudo }
  | { type: 'UPDATE_LAUDO'; payload: Laudo }
  | { type: 'DELETE_LAUDO'; payload: string }
  | { type: 'UPDATE_PRICING'; payload: PricingConfig }
  | { type: 'UPDATE_COMPANY'; payload: { name: string; phone: string; logo?: string } }
  | { type: 'ADD_CREDIT_REQUEST'; payload: CreditRequest }
  | { type: 'UPDATE_CREDIT_REQUEST'; payload: CreditRequest };

const INITIAL_STATE: AppState = {
  inspections: [],
  inspectors: [],
  clients: [],
  photos: [],
  laudos: [],
  credit_requests: [],
  pricing: DEFAULT_PRICING,
  companyName: 'VistoriaPro',
  companyPhone: '',
  companyLogo: '',
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_STATE': return { ...state, ...action.payload };
    case 'ADD_INSPECTION': return { ...state, inspections: [...state.inspections, action.payload] };
    case 'UPDATE_INSPECTION': return { ...state, inspections: state.inspections.map((i) => i.id === action.payload.id ? action.payload : i) };
    case 'DELETE_INSPECTION': return { ...state, inspections: state.inspections.filter((i) => i.id !== action.payload) };
    case 'ADD_INSPECTOR': return { ...state, inspectors: [...state.inspectors, action.payload] };
    case 'UPDATE_INSPECTOR': return { ...state, inspectors: state.inspectors.map((i) => i.id === action.payload.id ? action.payload : i) };
    case 'DELETE_INSPECTOR': return { ...state, inspectors: state.inspectors.filter((i) => i.id !== action.payload) };
    case 'ADD_CLIENT': return { ...state, clients: [...state.clients, action.payload] };
    case 'UPDATE_CLIENT': return { ...state, clients: state.clients.map((c) => c.id === action.payload.id ? action.payload : c) };
    case 'DELETE_CLIENT': return { ...state, clients: state.clients.filter((c) => c.id !== action.payload) };
    case 'ADD_PHOTO': return { ...state, photos: [...state.photos, action.payload] };
    case 'UPDATE_PHOTO': return { ...state, photos: state.photos.map((p) => p.id === action.payload.id ? action.payload : p) };
    case 'DELETE_PHOTO': return { ...state, photos: state.photos.filter((p) => p.id !== action.payload) };
    case 'ADD_LAUDO': return { ...state, laudos: [...state.laudos, action.payload] };
    case 'UPDATE_LAUDO': return { ...state, laudos: state.laudos.map((l) => l.id === action.payload.id ? action.payload : l) };
    case 'DELETE_LAUDO': return { ...state, laudos: state.laudos.filter((l) => l.id !== action.payload) };
    case 'UPDATE_PRICING': return { ...state, pricing: action.payload };
    case 'UPDATE_COMPANY': return { ...state, companyName: action.payload.name, companyPhone: action.payload.phone, companyLogo: action.payload.logo ?? state.companyLogo };
    case 'ADD_CREDIT_REQUEST': return { ...state, credit_requests: [...state.credit_requests, action.payload] };
    case 'UPDATE_CREDIT_REQUEST': return { ...state, credit_requests: state.credit_requests.map((c) => c.id === action.payload.id ? action.payload : c) };
    default: return state;
  }
}

// Map DB row → Photo (data_url → dataUrl)
function photoFromDb(row: Record<string, unknown>): Photo {
  return { ...row, dataUrl: row.data_url as string } as Photo;
}

// Map Photo → DB row
function photoToDb(p: Photo) {
  const { dataUrl, ...rest } = p;
  return { ...rest, data_url: dataUrl };
}

interface StoreContextValue {
  state: AppState;
  dispatch: (action: Action) => void;
}

export const StoreContext = createContext<StoreContextValue>({
  state: INITIAL_STATE,
  dispatch: () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const [loaded, setLoaded] = React.useState(false);
  const isAuthenticated = useRef(false);

  // Load data: Supabase if authenticated, localStorage otherwise
  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        isAuthenticated.current = true;
        const [
          { data: inspections },
          { data: inspectors },
          { data: clients },
          { data: photos },
          { data: laudos },
          { data: settings },
          { data: creditRequests },
        ] = await Promise.all([
          supabase.from('inspections').select('*').order('created_at', { ascending: false }),
          supabase.from('inspectors').select('*').order('created_at', { ascending: false }),
          supabase.from('clients').select('*').order('created_at', { ascending: false }),
          supabase.from('photos').select('*').order('created_at', { ascending: false }),
          supabase.from('laudos').select('*'),
          supabase.from('company_settings').select('*').eq('id', 1).single(),
          supabase.from('credit_requests').select('*').order('created_at', { ascending: false }),
        ]);

        dispatch({
          type: 'SET_STATE',
          payload: {
            inspections: (inspections ?? []) as Inspection[],
            inspectors: (inspectors ?? []) as Inspector[],
            clients: (clients ?? []) as Client[],
            photos: (photos ?? []).map(photoFromDb),
            laudos: (laudos ?? []) as Laudo[],
            credit_requests: (creditRequests ?? []) as CreditRequest[],
            companyName: (settings as Record<string, unknown>)?.name as string ?? 'VistoriaPro',
            companyPhone: (settings as Record<string, unknown>)?.phone as string ?? '',
            companyLogo: (settings as Record<string, unknown>)?.logo as string ?? '',
            pricing: (settings as Record<string, unknown>)?.pricing as PricingConfig ?? DEFAULT_PRICING,
          },
        });
      } else {
        // Fallback: localStorage
        try {
          const saved = localStorage.getItem('vistoria-pro-state');
          if (saved) dispatch({ type: 'SET_STATE', payload: JSON.parse(saved) });
          const savedPhotos = localStorage.getItem('vistoria-pro-photos');
          if (savedPhotos) dispatch({ type: 'SET_STATE', payload: { photos: JSON.parse(savedPhotos) } });
        } catch { /* ignore */ }
      }
      setLoaded(true);
    }

    load();

    // Re-load only when auth status actually changes (not on token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        isAuthenticated.current = false;
        load();
      } else if (event === 'SIGNED_IN' && !isAuthenticated.current) {
        load();
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Persist to localStorage (fallback for unauthenticated use)
  useEffect(() => {
    if (!loaded || isAuthenticated.current) return;
    try {
      const { photos, ...rest } = state;
      localStorage.setItem('vistoria-pro-state', JSON.stringify(rest));
      localStorage.setItem('vistoria-pro-photos', JSON.stringify(photos));
    } catch { /* storage full */ }
  }, [state, loaded]);

  // Dispatch that also syncs to Supabase
  function syncedDispatch(action: Action) {
    dispatch(action);
    if (isAuthenticated.current) syncToSupabase(action).catch(console.error);
  }

  async function syncToSupabase(action: Action) {
    let result: { error: unknown } | null = null;
    switch (action.type) {
      case 'ADD_INSPECTION':
        result = await supabase.from('inspections').insert(action.payload);
        break;
      case 'UPDATE_INSPECTION':
        result = await supabase.from('inspections').update(action.payload).eq('id', action.payload.id);
        break;
      case 'DELETE_INSPECTION':
        result = await supabase.from('inspections').delete().eq('id', action.payload);
        break;
      case 'ADD_INSPECTOR':
        result = await supabase.from('inspectors').insert(action.payload);
        break;
      case 'UPDATE_INSPECTOR':
        result = await supabase.from('inspectors').update(action.payload).eq('id', action.payload.id);
        break;
      case 'DELETE_INSPECTOR':
        result = await supabase.from('inspectors').delete().eq('id', action.payload);
        break;
      case 'ADD_CLIENT':
        result = await supabase.from('clients').insert(action.payload);
        break;
      case 'UPDATE_CLIENT':
        result = await supabase.from('clients').update(action.payload).eq('id', action.payload.id);
        break;
      case 'DELETE_CLIENT':
        result = await supabase.from('clients').delete().eq('id', action.payload);
        break;
      case 'ADD_PHOTO':
        result = await supabase.from('photos').insert(photoToDb(action.payload));
        break;
      case 'UPDATE_PHOTO':
        result = await supabase.from('photos').update(photoToDb(action.payload)).eq('id', action.payload.id);
        break;
      case 'DELETE_PHOTO':
        result = await supabase.from('photos').delete().eq('id', action.payload);
        break;
      case 'ADD_LAUDO':
        result = await supabase.from('laudos').upsert(action.payload, { onConflict: 'inspection_id' });
        break;
      case 'UPDATE_LAUDO':
        result = await supabase.from('laudos').upsert(action.payload, { onConflict: 'inspection_id' });
        break;
      case 'DELETE_LAUDO':
        result = await supabase.from('laudos').delete().eq('id', action.payload);
        break;
      case 'UPDATE_PRICING':
        result = await supabase.from('company_settings').update({ pricing: action.payload }).eq('id', 1);
        break;
      case 'UPDATE_COMPANY':
        result = await supabase.from('company_settings').update({ name: action.payload.name, phone: action.payload.phone, logo: action.payload.logo }).eq('id', 1);
        break;
      case 'ADD_CREDIT_REQUEST':
        result = await supabase.from('credit_requests').insert(action.payload);
        break;
      case 'UPDATE_CREDIT_REQUEST':
        result = await supabase.from('credit_requests').update(action.payload).eq('id', action.payload.id);
        break;
    }
    const errMsg = (result?.error as Record<string, unknown> | null)?.message;
    if (errMsg && typeof errMsg === 'string' && errMsg.length > 0) {
      console.warn(`[Supabase sync] ${action.type}:`, errMsg);
    }
  }

  if (!loaded) {
    return React.createElement('div', { className: 'flex items-center justify-center h-screen bg-gray-50' },
      React.createElement('div', { className: 'text-gray-400 text-sm' }, 'Carregando...')
    );
  }

  return React.createElement(StoreContext.Provider, { value: { state, dispatch: syncedDispatch } }, children);
}

export function useStore() {
  return useContext(StoreContext);
}

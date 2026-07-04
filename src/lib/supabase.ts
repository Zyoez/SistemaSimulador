// Configuración del Cliente Supabase Realtime
// Proyecto UCSUR - Expreso 1

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Inicialización condicional para soportar Fallback Autónomo
export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

/**
 * Función auxiliar para registrar las métricas consolidadas en Supabase
 * si la base de datos está configurada.
 */
export async function saveConsolidatedMetrics(metrics: {
  buses_activos: number;
  total_pasajeros_transportados: number;
  tiempo_espera_promedio: number; // en minutos
  congestión_maxima: number;
  clima: string;
  trafico: string;
}) {
  if (!isSupabaseConfigured || !supabase) {
    console.warn(
      'Supabase no está configurado. Las métricas no se guardarán en la base de datos remota.'
    );
    return { error: 'Supabase no configurado' };
  }

  try {
    const { data, error } = await supabase
      .from('sim_history_metrics')
      .insert([
        {
          buses_activos: metrics.buses_activos,
          total_pasajeros_transportados: metrics.total_pasajeros_transportados,
          tiempo_espera_promedio: metrics.tiempo_espera_promedio,
          congestión_maxima: metrics.congestión_maxima,
          clima: metrics.clima,
          trafico: metrics.trafico,
        },
      ]);
    return { data, error };
  } catch (err) {
    console.error('Error al guardar métricas en Supabase:', err);
    return { error: err };
  }
}

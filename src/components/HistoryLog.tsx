// Componente de Historial de Auditorías - Expreso 1 (Proyecto UCSUR)
import React from 'react';
import { Database, FileSpreadsheet, Trash2, ShieldAlert } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export interface AuditRecord {
  id: string;
  created_at: string;
  buses_activos: number;
  total_pasajeros_transportados: number;
  tiempo_espera_promedio: number;
  congestión_maxima: number;
  clima: string;
  trafico: string;
}

interface HistoryLogProps {
  records: AuditRecord[];
  onClearHistory: () => void;
  isLoading: boolean;
}

export default function HistoryLog({ records, onClearHistory, isLoading }: HistoryLogProps) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-500" />
            Historial de Auditoría de Rendimiento
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Reportes consolidados guardados en base de datos para auditorías del sistema
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
            isSupabaseConfigured
              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
          }`}>
            {isSupabaseConfigured ? 'Supabase Realtime Cloud' : 'Almacenamiento Local (Offline)'}
          </span>

          {records.length > 0 && (
            <button
              onClick={onClearHistory}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          <span className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
          <p>Cargando registros históricos...</p>
        </div>
      ) : records.length === 0 ? (
        <div className="py-12 border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-xl text-center">
          <FileSpreadsheet className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">No hay registros guardados aún</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
            Haga clic en el botón <strong className="text-emerald-600">"Guardar Auditoría"</strong> en el panel de simulación para almacenar las métricas actuales del ciclo.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400">
            <thead className="text-xs uppercase bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="py-3 px-4 rounded-l-lg">Fecha / Hora</th>
                <th className="py-3 px-4">Buses</th>
                <th className="py-3 px-4">Pasajeros Transp.</th>
                <th className="py-3 px-4">Espera Prom.</th>
                <th className="py-3 px-4">Cola Máx.</th>
                <th className="py-3 px-4">Clima</th>
                <th className="py-3 px-4 rounded-r-lg">Tráfico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {records.map((rec) => {
                const date = new Date(rec.created_at);
                const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {dateStr}
                    </td>
                    <td className="py-3.5 px-4 font-medium">{rec.buses_activos}</td>
                    <td className="py-3.5 px-4 font-medium text-emerald-600 dark:text-emerald-400">
                      {rec.total_pasajeros_transportados}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-blue-600 dark:text-blue-400">
                      {rec.tiempo_espera_promedio.toFixed(2)} min
                    </td>
                    <td className="py-3.5 px-4 font-medium text-orange-600 dark:text-orange-400">
                      {rec.congestión_maxima} pas.
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span className={`px-2 py-0.5 rounded-full ${
                        rec.clima === 'DESPEJADO'
                          ? 'bg-amber-500/10 text-amber-600'
                          : rec.clima === 'LLUVIA'
                          ? 'bg-blue-500/10 text-blue-600'
                          : 'bg-indigo-500/10 text-indigo-600'
                      }`}>
                        {rec.clima}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span className={`px-2 py-0.5 rounded-full ${
                        rec.trafico === 'FLUIDO'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : rec.trafico === 'CONGESTIONADO'
                          ? 'bg-amber-500/10 text-amber-600'
                          : 'bg-rose-500/10 text-rose-600'
                      }`}>
                        {rec.trafico}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

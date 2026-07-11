// Componente del Panel de Control - Expreso 1 (Proyecto UCSUR)
import React from 'react';
import { Play, Pause, RotateCcw, Save, CloudRain, Sun, Cloud, Wifi, WifiOff, CheckCircle2, XCircle, Database } from 'lucide-react';
import { SimulationConfig } from '../lib/concurrency/Types';
import { isSupabaseConfigured } from '../lib/supabase';

interface ControlPanelProps {
  config: SimulationConfig;
  isRunning: boolean;
  isSavingMetrics: boolean;
  broadcastCount?: number;         // Número de mensajes broadcast enviados
  onConfigChange: (newConfig: Partial<SimulationConfig>) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSaveMetrics: () => void;
}

export default function ControlPanel({
  config,
  isRunning,
  isSavingMetrics,
  broadcastCount = 0,
  onConfigChange,
  onStart,
  onPause,
  onReset,
  onSaveMetrics,
}: ControlPanelProps) {
  // Clima presets
  const handleWeatherPreset = (weather: 'DESPEJADO' | 'LLUVIA' | 'NEBLINA') => {
    let modifier = 1.0;
    if (weather === 'LLUVIA') modifier = 0.75;
    if (weather === 'NEBLINA') modifier = 0.5;
    onConfigChange({ weatherTrafficModifier: modifier });
  };

  const weatherState = config.weatherTrafficModifier >= 0.9
    ? 'DESPEJADO'
    : config.weatherTrafficModifier >= 0.7
    ? 'LLUVIA'
    : 'NEBLINA';

  const syncIsActive = config.isRealtimeSyncEnabled && isSupabaseConfigured;
  const syncIsEnabled = config.isRealtimeSyncEnabled;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Panel de Simulación
        </h2>
        <span className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
          <span className={`w-2 h-2 rounded-full bg-blue-500 ${isRunning ? 'animate-ping' : ''}`} />
          {isRunning ? 'EJECUTANDO' : 'DETENIDO'}
        </span>
      </div>

      {/* Controles de Ejecución */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {!isRunning ? (
          <button
            onClick={onStart}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm hover:shadow transition-all duration-200"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar
          </button>
        ) : (
          <button
            onClick={onPause}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-sm hover:shadow transition-all duration-200"
          >
            <Pause className="w-4 h-4 fill-current" />
            Pausar
          </button>
        )}

        <button
          onClick={onReset}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold transition-all duration-200"
        >
          <RotateCcw className="w-4 h-4" />
          Reiniciar
        </button>

        <button
          onClick={onSaveMetrics}
          disabled={isSavingMetrics}
          className="col-span-2 sm:col-span-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-sm hover:shadow transition-all duration-200"
        >
          <Save className="w-4 h-4" />
          {isSavingMetrics ? 'Guardando...' : 'Guardar Auditoría'}
        </button>
      </div>

      {/* Sliders de Configuración */}
      <div className="space-y-5">
        {/* Buses Activos */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Buses Activos</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">{config.activeBusesCount} buses</span>
          </div>
          <input
            type="range"
            min="2"
            max="12"
            value={config.activeBusesCount}
            onChange={(e) => onConfigChange({ activeBusesCount: parseInt(e.target.value) })}
            className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
          <p className="text-[11px] text-slate-400 dark:text-slate-500">Cantidad total de hilos de buses activos compitiendo en andenes</p>
        </div>

        {/* Intervalo de Salida */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Intervalo de Salida</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">{config.departureInterval} seg</span>
          </div>
          <input
            type="range"
            min="5"
            max="60"
            step="5"
            value={config.departureInterval}
            onChange={(e) => onConfigChange({ departureInterval: parseInt(e.target.value) })}
            className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
        </div>

        {/* Densidad de Pasajeros */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Densidad de Pasajeros</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">{config.passengerDensityMultiplier.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.5"
            value={config.passengerDensityMultiplier}
            onChange={(e) => onConfigChange({ passengerDensityMultiplier: parseFloat(e.target.value) })}
            className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
        </div>

        {/* Velocidad de la Simulación */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Velocidad Simulación</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">{config.simulationSpeed}x</span>
          </div>
          <input
            type="range"
            min="1"
            max="50"
            step="5"
            value={config.simulationSpeed}
            onChange={(e) => onConfigChange({ simulationSpeed: parseInt(e.target.value) })}
            className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
        </div>

        {/* Clima / Tráfico Preset Buttons */}
        <div className="space-y-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 block">Modificador Clima / Tráfico</span>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleWeatherPreset('DESPEJADO')}
              className={`flex flex-col items-center justify-center p-3.5 rounded-xl border text-xs font-semibold gap-1.5 transition-all duration-200 ${
                weatherState === 'DESPEJADO'
                  ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                  : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500'
              }`}
            >
              <Sun className="w-5 h-5 text-amber-500" />
              Despejado (1.0x)
            </button>
            <button
              onClick={() => handleWeatherPreset('LLUVIA')}
              className={`flex flex-col items-center justify-center p-3.5 rounded-xl border text-xs font-semibold gap-1.5 transition-all duration-200 ${
                weatherState === 'LLUVIA'
                  ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                  : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500'
              }`}
            >
              <CloudRain className="w-5 h-5 text-blue-500" />
              Lluvia (0.75x)
            </button>
            <button
              onClick={() => handleWeatherPreset('NEBLINA')}
              className={`flex flex-col items-center justify-center p-3.5 rounded-xl border text-xs font-semibold gap-1.5 transition-all duration-200 ${
                weatherState === 'NEBLINA'
                  ? 'bg-indigo-500/10 text-indigo-600 border-indigo-500/30'
                  : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500'
              }`}
            >
              <Cloud className="w-5 h-5 text-slate-500" />
              Neblina (0.5x)
            </button>
          </div>
        </div>

        {/* ===== PANEL SUPABASE REALTIME ===== */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-500" />
            Supabase Realtime Sync
          </span>

          {/* Estado de Conexión Visual */}
          <div className={`rounded-xl p-3.5 border text-xs space-y-2 transition-all duration-300 ${
            syncIsActive
              ? 'bg-emerald-500/5 border-emerald-500/20'
              : syncIsEnabled && !isSupabaseConfigured
              ? 'bg-amber-500/5 border-amber-500/20'
              : 'bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800/50'
          }`}>
            {/* Indicador de Estado */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {syncIsActive ? (
                  <>
                    <Wifi className="w-4 h-4 text-emerald-500" />
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">CONECTADO</span>
                    <span className={`w-2 h-2 rounded-full bg-emerald-500 animate-pulse`} />
                  </>
                ) : syncIsEnabled && !isSupabaseConfigured ? (
                  <>
                    <WifiOff className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-amber-600 dark:text-amber-400">SIN CREDENCIALES</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-4 h-4 text-slate-400" />
                    <span className="font-bold text-slate-500">DESACTIVADO</span>
                  </>
                )}
              </div>
              {/* Toggle */}
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncIsEnabled}
                  onChange={(e) => onConfigChange({ isRealtimeSyncEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {/* Detalles según estado */}
            {syncIsActive && (
              <div className="space-y-1 text-emerald-700 dark:text-emerald-400">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Broadcast activo en canal <code className="bg-emerald-500/10 px-1 rounded text-[10px]">expreso-1-telemetry</code></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Telemetría enviada: <strong>{broadcastCount.toLocaleString()} frames</strong></span>
                </div>
              </div>
            )}

            {syncIsEnabled && !isSupabaseConfigured && (
              <div className="space-y-1 text-amber-700 dark:text-amber-400">
                <div className="flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Variables de entorno no configuradas</span>
                </div>
                <p className="text-[10px] text-amber-600/80 dark:text-amber-500/80 leading-relaxed">
                  Agrega <code className="bg-amber-500/10 px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> y{' '}
                  <code className="bg-amber-500/10 px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> en tu archivo <code className="bg-amber-500/10 px-1 rounded">.env.local</code> para activar la telemetría en la nube.
                </p>
              </div>
            )}

            {!syncIsEnabled && (
              <p className="text-slate-400 dark:text-slate-500">
                Activa el switch para transmitir telemetría en tiempo real a Supabase.
              </p>
            )}
          </div>

          {/* Indicador de velocidad de broadcast */}
          {syncIsActive && isRunning && (
            <div className="flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping inline-block" />
              Transmitiendo 10 fps al canal Realtime...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Dashboard Principal - Sistema Inteligente de Gestión de Filas Expreso 1 (Proyecto UCSUR)
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, HelpCircle, Activity, Award } from 'lucide-react';
import { SimulationConfig, BusState, StationState } from '../lib/concurrency/Types';
import { SimEngine } from '../lib/simulator/SimEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import MetricsGrid from '../components/MetricsGrid';
import ControlPanel from '../components/ControlPanel';
import RouteMap from '../components/RouteMap';
import HistoryLog, { AuditRecord } from '../components/HistoryLog';

export default function Home() {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingMetrics, setIsSavingMetrics] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [records, setRecords] = useState<AuditRecord[]>([]);

  // Configuración de la simulación
  const [config, setConfig] = useState<SimulationConfig>({
    activeBusesCount: 6,
    departureInterval: 20,
    passengerDensityMultiplier: 1.5,
    weatherTrafficModifier: 1.0, // 1.0 = Despejado, 0.75 = Lluvia, 0.5 = Neblina
    simulationSpeed: 10,
    isRealtimeSyncEnabled: false, // Se actualiza dinámicamente si Supabase está activo
  });

  // Telemetría para renderizado React
  const [buses, setBuses] = useState<BusState[]>([]);
  const [stationsNS, setStationsNS] = useState<StationState[]>([]);
  const [stationsSN, setStationsSN] = useState<StationState[]>([]);
  const [simTimeStr, setSimTimeStr] = useState('06:00:00');
  const [totalPassengers, setTotalPassengers] = useState(0);
  const [averageWaitTimeMin, setAverageWaitTimeMin] = useState(0);
  const [maxQueueLength, setMaxQueueLength] = useState(0);
  const [isPeakHour, setIsPeakHour] = useState(false);

  // Instancia del Motor de Simulación (Concurrencia)
  const simRef = useRef<SimEngine | null>(null);
  const [, setTick] = useState(0);

  // Inicializar motor y canal de Supabase Realtime
  useEffect(() => {
    // Intentar configurar canal de Supabase Realtime (Broadcast)
    let channel: any = null;

    if (supabase) {
      channel = supabase.channel('expreso-1-telemetry', {
        config: {
          broadcast: { self: true },
        },
      });
      channel.subscribe();
      
      // Activar sync por defecto si Supabase está disponible
      setConfig((c) => ({ ...c, isRealtimeSyncEnabled: true }));
    }

    const initialConfig: SimulationConfig = {
      activeBusesCount: 6,
      departureInterval: 20,
      passengerDensityMultiplier: 1.5,
      weatherTrafficModifier: 1.0,
      simulationSpeed: 10,
      isRealtimeSyncEnabled: !!supabase,
    };

    // Crear el motor de simulación
    const engine = new SimEngine(
      initialConfig,
      () => {
        // Callback que gatilla React cada tick (100ms)
        if (simRef.current) {
          setBuses([...simRef.current.buses]);
          setStationsNS([...simRef.current.stationsNS]);
          setStationsSN([...simRef.current.stationsSN]);
          setSimTimeStr(simRef.current.getSimTimeStr());
          setTotalPassengers(simRef.current.totalPassengersTransported);
          setAverageWaitTimeMin(simRef.current.getAverageWaitTimeMin());
          setMaxQueueLength(simRef.current.maxQueueLength);
          setIsPeakHour(simRef.current.isPeakHour());
        }
        setTick((t) => t + 1);
      },
      channel
    );

    simRef.current = engine;
    
    // Cargar telemetría inicial en la UI
    setBuses([...engine.buses]);
    setStationsNS([...engine.stationsNS]);
    setStationsSN([...engine.stationsSN]);

    // Cargar historial de auditorías
    loadHistory();

    return () => {
      engine.stop();
      if (channel) {
        channel.unsubscribe();
      }
    };
  }, []);

  // Cargar registros de auditoría
  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('sim_history_metrics')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        setRecords(data || []);
      } else {
        const localData = localStorage.getItem('expreso1_audit_history');
        setRecords(localData ? JSON.parse(localData) : []);
      }
    } catch (err) {
      console.error('Error al cargar historial, cargando local:', err);
      const localData = localStorage.getItem('expreso1_audit_history');
      setRecords(localData ? JSON.parse(localData) : []);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Guardar métricas actuales en Base de Datos y LocalStorage
  const handleSaveMetrics = async () => {
    if (!simRef.current) return;
    setIsSavingMetrics(true);
    
    const metrics = simRef.current.getConsolidatedMetrics();
    const payload = {
      buses_activos: metrics.totalBuses,
      total_pasajeros_transportados: metrics.totalPassengersTransported,
      tiempo_espera_promedio: parseFloat(metrics.averageWaitTimeSeconds.toFixed(1)) / 60, // Guardar en minutos
      congestión_maxima: metrics.maxQueueLength,
      clima: metrics.weather,
      trafico: metrics.traffic,
    };

    try {
      if (isSupabaseConfigured && supabase) {
        await supabase.from('sim_history_metrics').insert([payload]);
      }

      // Guardar localmente
      const localData = localStorage.getItem('expreso1_audit_history');
      const historyList = localData ? JSON.parse(localData) : [];
      const newRecord = {
        id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        created_at: new Date().toISOString(),
        ...payload,
      };
      historyList.unshift(newRecord);
      localStorage.setItem('expreso1_audit_history', JSON.stringify(historyList));

      loadHistory();
    } catch (err) {
      console.error('Error al guardar auditoría:', err);
    } finally {
      setIsSavingMetrics(false);
    }
  };

  // Limpiar historial
  const handleClearHistory = async () => {
    if (confirm('¿Está seguro de que desea limpiar todo el historial de auditoría?')) {
      try {
        if (isSupabaseConfigured && supabase) {
          await supabase.from('sim_history_metrics').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        }
        localStorage.removeItem('expreso1_audit_history');
        setRecords([]);
      } catch (err) {
        console.error('Error al limpiar historial:', err);
      }
    }
  };

  // Manejar cambios de configuración en caliente
  const handleConfigChange = (newConfig: Partial<SimulationConfig>) => {
    const updated = { ...config, ...newConfig };
    setConfig(updated);
    if (simRef.current) {
      simRef.current.updateConfig(updated);
    }
  };

  // Controles de Simulación
  const handleStart = () => {
    setIsRunning(true);
    if (simRef.current) {
      simRef.current.start();
    }
  };

  const handlePause = () => {
    setIsRunning(false);
    if (simRef.current) {
      simRef.current.stop();
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    if (simRef.current) {
      simRef.current.resetSimulation();
      // Recargar variables en UI
      setBuses([...simRef.current.buses]);
      setStationsNS([...simRef.current.stationsNS]);
      setStationsSN([...simRef.current.stationsSN]);
      setSimTimeStr(simRef.current.getSimTimeStr());
      setTotalPassengers(0);
      setAverageWaitTimeMin(0);
      setMaxQueueLength(0);
      setIsPeakHour(false);
    }
  };

  return (
    <div className={isDarkMode ? 'dark bg-slate-950 text-slate-100 min-h-screen' : 'bg-slate-50 text-slate-800 min-h-screen'}>
      {/* HEADER DE ALTA FIDELIDAD */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600 rounded-xl text-white shadow-lg shadow-blue-500/20">
              <Activity className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight leading-tight">
                Sistema Inteligente de Gestión de Filas
              </h1>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                Expreso 1 • Proyecto UCSUR 2026
              </p>
            </div>
          </div>

          {/* Reloj Virtual e Info */}
          <div className="flex items-center gap-6">
            <div className="bg-slate-100 dark:bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-200/50 dark:border-slate-700/50 text-center flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-widest uppercase">Hora Virtual</span>
              <span className="text-xl font-mono font-black text-blue-600 dark:text-blue-400 tracking-wider">
                {simTimeStr}
              </span>
            </div>

            {/* Selector de Tema */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-slate-500 dark:text-slate-400"
            >
              {isDarkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* CUERPO DEL DASHBOARD */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        
        {/* Panel de Métricas Claves (KPIs) */}
        <MetricsGrid
          totalPassengers={totalPassengers}
          averageWaitTimeMin={averageWaitTimeMin}
          maxQueueLength={maxQueueLength}
          activeBuses={buses.length}
          isPeakHour={isPeakHour}
        />

        {/* Mapa Interactivo SVG */}
        <RouteMap
          buses={buses}
          stationsNS={stationsNS}
          stationsSN={stationsSN}
        />

        {/* Sección Inferior de Controles e Historial */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Controles de Simulación */}
          <div className="lg:col-span-1">
            <ControlPanel
              config={config}
              isRunning={isRunning}
              isSavingMetrics={isSavingMetrics}
              onConfigChange={handleConfigChange}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSaveMetrics={handleSaveMetrics}
            />
          </div>

          {/* Historial de Auditoría */}
          <div className="lg:col-span-2">
            <HistoryLog
              records={records}
              onClearHistory={handleClearHistory}
              isLoading={isLoadingHistory}
            />
          </div>
        </div>

        {/* INFORMACIÓN ACADÉMICA / CONCEPTOS DE SO */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm space-y-4">
          <h2 className="text-md font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Principios Concurrentes y de Sistemas Operativos Aplicados
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-xs text-slate-500 dark:text-slate-400">
            <div className="space-y-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">🧵 Hilos de Buses (Threads)</span>
              Cada bus corre como un hilo independiente (bucle de promesa asíncrona) controlando de forma autónoma su posición, velocidad y pasajeros, simulando planificación por rodajas de tiempo.
            </div>
            <div className="space-y-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">🚥 Semáforos de Andén</span>
              Las 10 estaciones implementan un semáforo contador (N=2). Si los andenes están llenos, el bus entra en estado de espera (`WAITING_PLATFORM`), liberándose mediante una señal (`release`) cuando el bus precedente sale.
            </div>
            <div className="space-y-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">🔒 Exclusión Mutua (Mutex)</span>
              Para evitar condiciones de carrera (Race Conditions) al retirar/añadir pasajeros de las colas críticas de las estaciones, los hilos de los buses y del generador deben adquirir un bloqueo Mutex exclusivo.
            </div>
            <div className="space-y-1.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">🌀 Generador y Colas de Prioridad</span>
              El generador de pasajeros es un hilo productor con distribución variable según hora de simulación, depositando pasajeros en Colas Preferenciales (Prioridad) y Regulares (FIFO).
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 py-6 text-center text-xs text-slate-400 dark:text-slate-500 transition-colors">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Ruta Expreso 1 - Proyecto UCSUR. Desarrollado con Next.js, Tailwind CSS y Supabase Realtime.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:text-blue-500 transition-colors">Documentación</a>
            <a href="#" className="hover:text-blue-500 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

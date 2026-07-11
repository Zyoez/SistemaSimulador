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
  const [broadcastCount, setBroadcastCount] = useState(0);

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
          // Incrementar contador de broadcast si el sync está activo
          if (simRef.current && isSupabaseConfigured) {
            setBroadcastCount((c) => c + 1);
          }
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
      setBroadcastCount(0);
    }
  };

  return (
    <div className={isDarkMode ? 'dark bg-slate-950 text-slate-100 min-h-screen' : 'bg-slate-50 text-slate-800 min-h-screen'}>
      {/* HEADER DE ALTA FIDELIDAD */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          
          {/* Logo y Título Principal */}
          <div className="flex items-center gap-4">
            <img 
              src="/logo_cientifica.png" 
              alt="Logo Universidad Científica del Sur" 
              className="h-14 w-auto object-contain bg-white p-1 rounded-xl border border-slate-200 shadow-sm"
            />
            <div className="h-10 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block" />
            <div>
              <h1 className="text-md sm:text-lg font-black tracking-tight leading-tight text-slate-800 dark:text-slate-100">
                Sistema Inteligente de Gestión de Filas
              </h1>
              <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                Expreso 1 • Proyecto UCSUR 2026
              </p>
            </div>
          </div>

          {/* Información Académica (Ficha del Proyecto) */}
          <div className="hidden md:flex items-center gap-4 text-[11px] bg-slate-100/50 dark:bg-slate-800/40 px-4 py-2 rounded-xl border border-slate-200/40 dark:border-slate-800/40">
            <div className="border-r border-slate-200 dark:border-slate-800 pr-4 space-y-0.5">
              <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Curso & Docente</p>
              <p className="font-bold text-slate-700 dark:text-slate-200">Sistemas Operativos</p>
              <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Docente: AGUILAR PAREDES, RICHARD EDGARD</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Integrantes del Grupo</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-semibold text-slate-600 dark:text-slate-300">
                <span>• Espinal Chicoma, Lucia</span>
                <span>• Ortiz Anampa, Arleht Angeli</span>
                <span>• Enriquez Nuñez, Matias N.</span>
                <span>• Zavala De La Cruz, Yhon Noe</span>
              </div>
            </div>
          </div>

          {/* Reloj Virtual e Info */}
          <div className="flex items-center justify-between sm:justify-end gap-6">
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
              broadcastCount={broadcastCount}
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
        <section className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          {/* Ficha Académica del Grupo */}
          <div className="xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm space-y-4">
            <h2 className="text-md font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Ficha del Proyecto Académico
            </h2>
            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Curso</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">Sistemas Operativos</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Docente</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">AGUILAR PAREDES, RICHARD EDGARD</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Integrantes de Grupo</span>
                <ul className="space-y-1 font-semibold text-slate-700 dark:text-slate-350">
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Espinal Chicoma, Lucia
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Enriquez Nuñez, Matias Nicolas
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Ortiz Anampa, Arleht Angeli
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Zavala De La Cruz, Yhon Noe
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Principios de Sistemas Operativos */}
          <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm space-y-4">
            <h2 className="text-md font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Principios Concurrentes y de Sistemas Operativos Aplicados
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-500 dark:text-slate-400">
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

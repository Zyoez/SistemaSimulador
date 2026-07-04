// Componente de Métricas y KPIs - Expreso 1 (Proyecto UCSUR)
import React from 'react';
import { Users, Clock, Flame, AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';

interface MetricsGridProps {
  totalPassengers: number;
  averageWaitTimeMin: number;
  maxQueueLength: number;
  activeBuses: number;
  isPeakHour: boolean;
}

export default function MetricsGrid({
  totalPassengers,
  averageWaitTimeMin,
  maxQueueLength,
  activeBuses,
  isPeakHour,
}: MetricsGridProps) {
  // Determinar nivel de alerta
  let alertStatus: 'FLUIDO' | 'ALTA_CONFLUENCIA' | 'SATURADO' = 'FLUIDO';
  let alertText = 'SITUACIÓN ACTUAL: TRÁNSITO FLUIDO';
  let alertBg = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 dark:bg-emerald-500/5';
  let AlertIcon = CheckCircle;

  if (maxQueueLength > 40 || averageWaitTimeMin > 10) {
    alertStatus = 'SATURADO';
    alertText = 'SITUACIÓN ACTUAL: SATURACIÓN EXTREMA';
    alertBg = 'bg-rose-500/10 text-rose-500 border-rose-500/20 dark:bg-rose-500/5 animate-pulse';
    AlertIcon = ShieldAlert;
  } else if (maxQueueLength > 15 || averageWaitTimeMin > 4 || isPeakHour) {
    alertStatus = 'ALTA_CONFLUENCIA';
    alertText = 'SITUACIÓN ACTUAL: ALTA CONFLUENCIA';
    alertBg = 'bg-amber-500/10 text-amber-500 border-amber-500/20 dark:bg-amber-500/5';
    AlertIcon = AlertTriangle;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* Alerta de Situación Actual */}
      <div className={`col-span-1 md:col-span-2 lg:col-span-4 p-4 rounded-xl border flex items-center gap-3 font-semibold tracking-wide ${alertBg} transition-all duration-300`}>
        <AlertIcon className="w-6 h-6 shrink-0" />
        <div className="flex-1 flex flex-col md:flex-row md:items-center justify-between gap-2">
          <span>{alertText}</span>
          <span className="text-xs opacity-75 font-normal">
            {isPeakHour ? '🕒 Horario de Alta Demanda (Hora Punta)' : '🕒 Horario de Baja Demanda (Hora Valle)'}
          </span>
        </div>
      </div>

      {/* KPI 1: Pasajeros Transportados */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between group">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Pasajeros</p>
          <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            {totalPassengers.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Transportados y desembarcados</p>
        </div>
        <div className="p-4 bg-blue-500/10 dark:bg-blue-500/5 text-blue-600 dark:text-blue-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
          <Users className="w-6 h-6" />
        </div>
      </div>

      {/* KPI 2: Espera Estimada */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between group">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Espera Promedio</p>
          <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            {averageWaitTimeMin.toFixed(1)} <span className="text-lg font-semibold">min</span>
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Tiempo estimado en cola</p>
        </div>
        <div className="p-4 bg-teal-500/10 dark:bg-teal-500/5 text-teal-600 dark:text-teal-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
          <Clock className="w-6 h-6" />
        </div>
      </div>

      {/* KPI 3: Cola Máxima */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between group">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Cola Máxima</p>
          <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            {maxQueueLength} <span className="text-lg font-semibold">pas.</span>
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Punto máximo de congestión</p>
        </div>
        <div className="p-4 bg-orange-500/10 dark:bg-orange-500/5 text-orange-600 dark:text-orange-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
          <Flame className="w-6 h-6" />
        </div>
      </div>

      {/* KPI 4: Flota en Operación */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between group">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Buses Activos</p>
          <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            {activeBuses} <span className="text-lg font-semibold">buses</span>
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Asignados a la ruta Expreso 1</p>
        </div>
        <div className="p-4 bg-purple-500/10 dark:bg-purple-500/5 text-purple-600 dark:text-purple-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
          <svg
            className="w-6 h-6 fill-none stroke-current"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M19 16v3c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2v-3M5 11V6a2 2 0 012-2h10a2 2 0 012 2v5m-14 0h14M8 21v-4a1 1 0 011-1h6a1 1 0 011 1v4M6 8h2m8 0h2"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

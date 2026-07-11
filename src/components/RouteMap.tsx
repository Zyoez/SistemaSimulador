// Componente del Mapa de Ruta Interactivo - Expreso 1 (Proyecto UCSUR)
import React from 'react';
import { BusState, StationState } from '../lib/concurrency/Types';
import { TOTAL_ROUTE_DISTANCE } from '../lib/simulator/RouteConfig';
import { DoorOpen, ArrowRight, ArrowLeft, Hourglass } from 'lucide-react';

interface RouteMapProps {
  buses: BusState[];
  stationsNS: StationState[];
  stationsSN: StationState[];
}

export default function RouteMap({ buses, stationsNS, stationsSN }: RouteMapProps) {
  const mapWidth = 900; // Ancho virtual del SVG

  // Formatea el nombre de la estación a mayúsculas y lo divide en 2 filas si es largo
  const formatStationName = (name: string): string[] => {
    const upper = name.toUpperCase();
    if (upper === 'CANAVAL Y MOREYRA') return ['CANAVAL Y', 'MOREYRA'];
    if (upper === 'ESTACIÓN CENTRAL') return ['ESTACIÓN', 'CENTRAL'];
    if (upper === 'ESTADIO NACIONAL') return ['ESTADIO', 'NACIONAL'];
    if (upper === 'JAVIER PRADO') return ['JAVIER', 'PRADO'];
    if (upper === '28 DE JULIO') return ['28 DE', 'JULIO'];
    if (upper === 'TERMINAL MATELLINI') return ['TERMINAL', 'MATELLINI'];

    const words = upper.split(' ');
    if (words.length > 1 && upper.length > 10) {
      const mid = Math.ceil(words.length / 2);
      return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    }
    return [upper];
  };

  // Convertir kilometraje a posición X en el mapa (0% a 100% de mapWidth)
  const getXCoordinate = (position: number, direction: 'NORTH_TO_SOUTH' | 'SOUTH_TO_NORTH') => {
    const margin = 50; // Margen en los extremos del mapa
    const usableWidth = mapWidth - 2 * margin;
    const progress = position / TOTAL_ROUTE_DISTANCE;

    if (direction === 'NORTH_TO_SOUTH') {
      return margin + progress * usableWidth;
    } else {
      // Sentido Sur a Norte va de derecha a izquierda
      return margin + (1 - progress) * usableWidth;
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-2xl shadow-sm overflow-x-auto">
      <div className="min-w-[950px] relative select-none">
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-6 flex items-center justify-between">
          <span>Mapa de Control y Telemetría en Tiempo Real</span>
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
            Los buses se desplazan en tiempo real respetando semáforos de andén
          </span>
        </h2>

        {/* Contenedor del Mapa SVG */}
        <svg viewBox={`0 0 ${mapWidth} 340`} className="w-full h-auto">
          {/* Definición de sombreados y gradientes */}
          <defs>
            <linearGradient id="track-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.15" />
              <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.15" />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* ================= PISTA NORTE A SUR ================= */}
          <text x="50" y="20" className="text-xs font-bold fill-slate-400 dark:fill-slate-500 tracking-wider">
            SENTIDO NORTE A SUR (HACIA TERMINAL MATELLINI)
          </text>
          {/* Línea de pista */}
          <line
            x1="50"
            y1="105"
            x2={mapWidth - 50}
            y2="105"
            stroke="url(#track-gradient)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Línea punteada de guía */}
          <line
            x1="50"
            y1="105"
            x2={mapWidth - 50}
            y2="105"
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="5,5"
            className="opacity-40"
          />

          {/* Estaciones Norte a Sur */}
          {stationsNS.map((station, index) => {
            const x = getXCoordinate(station.position, 'NORTH_TO_SOUTH');
            const totalQueue = station.regularQueue.length + station.priorityQueue.length;
            const isCongested = totalQueue > 15;
            
            const lines = formatStationName(station.name);
            const startY = lines.length > 1 ? 36 : 42;
            
            return (
              <g key={station.id} className="cursor-pointer group">
                {/* Poste de la estación */}
                <line x1={x} y1="105" x2={x} y2="82" stroke={isCongested ? '#f97316' : '#64748b'} strokeWidth="2" />
                
                {/* Globo/Nodo de la estación */}
                <circle
                  cx={x}
                  cy="82"
                  r={isCongested ? '8' : '6'}
                  fill={isCongested ? '#ef4444' : '#3b82f6'}
                  className={`${isCongested ? 'animate-pulse' : ''} transition-all duration-300`}
                />

                {/* Semáforo de Andén (Representación Visual del Semaphore) */}
                <g transform={`translate(${x - 12}, 57)`}>
                  {/* Fondo */}
                  <rect width="24" height="10" rx="4" fill="#0f172a" className="opacity-90" />
                  {/* LED de andenes ocupados/disponibles (2 andenes) */}
                  <circle cx="7" cy="5" r="3.5" fill={station.availablePlatforms >= 1 ? '#10b981' : '#ef4444'} />
                  <circle cx="17" cy="5" r="3.5" fill={station.availablePlatforms >= 2 ? '#10b981' : '#ef4444'} />
                </g>

                {/* Nombre de la estación en Mayúsculas y Multilínea */}
                <text
                  x={x}
                  y={startY}
                  textAnchor="middle"
                  className="text-[9px] font-extrabold fill-slate-700 dark:fill-slate-300 leading-none"
                >
                  {lines.map((line, idx) => (
                    <tspan x={x} dy={idx === 0 ? 0 : 10} key={idx}>
                      {line}
                    </tspan>
                  ))}
                </text>

                {/* Información de Cola de Pasajeros */}
                <rect
                  x={x - 22}
                  y="117"
                  width="44"
                  height="18"
                  rx="4"
                  fill={isCongested ? '#fee2e2' : '#f1f5f9'}
                  className="dark:fill-slate-800 transition-colors"
                />
                <text
                  x={x}
                  y="129"
                  textAnchor="middle"
                  className={`text-[9px] font-extrabold ${
                    isCongested ? 'fill-red-600 dark:fill-red-400' : 'fill-slate-600 dark:fill-slate-400'
                  }`}
                >
                  P:{station.priorityQueue.length} R:{station.regularQueue.length}
                </text>

                {/* Tooltip Hover */}
                <title>
                  {station.name.toUpperCase()}&#10;
                  Andenes Disponibles: {station.availablePlatforms} de {station.totalPlatforms}&#10;
                  Fila Preferencial: {station.priorityQueue.length} pasajeros&#10;
                  Fila Regular: {station.regularQueue.length} pasajeros&#10;
                  Semáforo: {station.availablePlatforms > 0 ? '🟢 PERMITIDO' : '🔴 BLOQUEADO (ESPERAR)'}
                </title>
              </g>
            );
          })}


          {/* ================= PISTA SUR A NORTE ================= */}
          <text x="50" y="180" className="text-xs font-bold fill-slate-400 dark:fill-slate-500 tracking-wider">
            SENTIDO SUR A NORTE (HACIA ESTACIÓN CENTRAL)
          </text>
          {/* Línea de pista */}
          <line
            x1="50"
            y1="265"
            x2={mapWidth - 50}
            y2="265"
            stroke="url(#track-gradient)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Guía */}
          <line
            x1="50"
            y1="265"
            x2={mapWidth - 50}
            y2="265"
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="5,5"
            className="opacity-40"
          />

          {/* Estaciones Sur a Norte */}
          {stationsSN.map((station, index) => {
            const x = getXCoordinate(station.position, 'SOUTH_TO_NORTH');
            const totalQueue = station.regularQueue.length + station.priorityQueue.length;
            const isCongested = totalQueue > 15;

            const lines = formatStationName(station.name);
            const startY = lines.length > 1 ? 196 : 202;

            return (
              <g key={station.id} className="cursor-pointer group">
                {/* Poste de la estación */}
                <line x1={x} y1="265" x2={x} y2="242" stroke={isCongested ? '#f97316' : '#64748b'} strokeWidth="2" />
                
                {/* Nodo de la estación */}
                <circle
                  cx={x}
                  cy="242"
                  r={isCongested ? '8' : '6'}
                  fill={isCongested ? '#ef4444' : '#a855f7'}
                  className={`${isCongested ? 'animate-pulse' : ''} transition-all duration-300`}
                />

                {/* Semáforo de Andén */}
                <g transform={`translate(${x - 12}, 217)`}>
                  <rect width="24" height="10" rx="4" fill="#0f172a" className="opacity-90" />
                  <circle cx="7" cy="5" r="3.5" fill={station.availablePlatforms >= 1 ? '#10b981' : '#ef4444'} />
                  <circle cx="17" cy="5" r="3.5" fill={station.availablePlatforms >= 2 ? '#10b981' : '#ef4444'} />
                </g>

                {/* Nombre de la estación en Mayúsculas y Multilínea */}
                <text
                  x={x}
                  y={startY}
                  textAnchor="middle"
                  className="text-[9px] font-extrabold fill-slate-700 dark:fill-slate-300 leading-none"
                >
                  {lines.map((line, idx) => (
                    <tspan x={x} dy={idx === 0 ? 0 : 10} key={idx}>
                      {line}
                    </tspan>
                  ))}
                </text>

                {/* Información de Cola de Pasajeros */}
                <rect
                  x={x - 22}
                  y="277"
                  width="44"
                  height="18"
                  rx="4"
                  fill={isCongested ? '#fee2e2' : '#f1f5f9'}
                  className="dark:fill-slate-800 transition-colors"
                />
                <text
                  x={x}
                  y="289"
                  textAnchor="middle"
                  className={`text-[9px] font-extrabold ${
                    isCongested ? 'fill-red-600 dark:fill-red-400' : 'fill-slate-600 dark:fill-slate-400'
                  }`}
                >
                  P:{station.priorityQueue.length} R:{station.regularQueue.length}
                </text>

                <title>
                  {station.name.toUpperCase()}&#10;
                  Andenes Disponibles: {station.availablePlatforms} de {station.totalPlatforms}&#10;
                  Fila Preferencial: {station.priorityQueue.length} pasajeros&#10;
                  Fila Regular: {station.regularQueue.length} pasajeros&#10;
                  Semáforo: {station.availablePlatforms > 0 ? '🟢 PERMITIDO' : '🔴 BLOQUEADO (ESPERAR)'}
                </title>
              </g>
            );
          })}


          {/* ================= DIBUJAR LOS BUSES EN TIEMPO REAL ================= */}
          {buses.map((bus) => {
            const isNorthToSouth = bus.direction === 'NORTH_TO_SOUTH';
            const x = getXCoordinate(bus.currentPosition, bus.direction);
            const y = isNorthToSouth ? 105 : 265;

            // Color del bus según carga
            const fillRatio = bus.passengersOnBoard / bus.capacityMax;
            let busColor = '#22c55e'; // Verde (Vacío/Medio)
            let busText = 'text-green-500';
            if (fillRatio > 0.85) {
              busColor = '#ef4444'; // Rojo (Saturado)
              busText = 'text-red-500';
            } else if (fillRatio > 0.5) {
              busColor = '#eab308'; // Amarillo (Llenándose)
              busText = 'text-yellow-500';
            }

            // Animación/Icono de estado
            const isWaiting = bus.status === 'WAITING_PLATFORM';
            const isBoarding = bus.status === 'BOARDING';

            return (
              <g
                key={bus.id}
                transform={`translate(${x}, ${y})`}
                className="transition-all duration-300 ease-out cursor-pointer"
              >
                {/* Círculo indicador de fondo (para bus en espera o abordando) */}
                {isWaiting && (
                  <circle
                    cx="0"
                    cy="0"
                    r="20"
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="1.5"
                    strokeDasharray="4,2"
                    className="animate-spin"
                  />
                )}
                {isBoarding && (
                  <circle
                    cx="0"
                    cy="0"
                    r="18"
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="2"
                    className="animate-ping"
                  />
                )}

                {/* Rectángulo del Bus */}
                <rect
                  x="-16"
                  y="-10"
                  width="32"
                  height="20"
                  rx="4"
                  fill={busColor}
                  stroke="#1e293b"
                  strokeWidth="1.5"
                  filter={isBoarding ? 'url(#glow)' : ''}
                />

                {/* Parabrisas del Bus indicando dirección */}
                {isNorthToSouth ? (
                  <rect x="10" y="-8" width="4" height="16" fill="#e2e8f0" rx="1" />
                ) : (
                  <rect x="-14" y="-8" width="4" height="16" fill="#e2e8f0" rx="1" />
                )}

                {/* ID del Bus */}
                <text
                  x="0"
                  y="-14"
                  textAnchor="middle"
                  className="text-[9px] font-black fill-slate-800 dark:fill-slate-200"
                >
                  {bus.id}
                </text>

                {/* Pasajeros a bordo */}
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  className="text-[8px] font-extrabold fill-slate-900"
                >
                  {bus.passengersOnBoard}
                </text>

                {/* Pequeños íconos de estado */}
                <g transform="translate(0, 16)">
                  {isBoarding && (
                    <g transform="translate(-5, -5)">
                      <DoorOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    </g>
                  )}
                  {isWaiting && (
                    <g transform="translate(-5, -5)">
                      <Hourglass className="w-3.5 h-3.5 text-amber-500" />
                    </g>
                  )}
                  {bus.status === 'MOVING' && (
                    <g transform="translate(-5, -5)">
                      {isNorthToSouth ? (
                        <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
                      ) : (
                        <ArrowLeft className="w-3.5 h-3.5 text-purple-500" />
                      )}
                    </g>
                  )}
                </g>

                {/* Tooltip Hover */}
                <title>
                  Bus: {bus.id}&#10;
                  Sentido: {isNorthToSouth ? 'Norte a Sur' : 'Sur a Norte'}&#10;
                  Pasajeros: {bus.passengersOnBoard} / {bus.capacityMax} ({Math.round(fillRatio * 100)}%)&#10;
                  Estado: {bus.status}&#10;
                  Velocidad: {bus.speed.toFixed(1)} km/h
                </title>
              </g>
            );
          })}
        </svg>

        {/* Leyenda del Mapa */}
        <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="w-4 h-2.5 bg-emerald-500 rounded border border-slate-700" />
            <span>Bus Óptimo / Vacío</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <span className="w-4 h-2.5 bg-yellow-500 rounded border border-slate-700" />
            <span>Bus al 50%+ de capacidad</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <span className="w-4 h-2.5 bg-red-500 rounded border border-slate-700" />
            <span>Bus Saturado (85%+)</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium ml-auto">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
            <span>Andén Disponible (Semáforo Verde)</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 bg-red-500 rounded-full" />
            <span>Andén Ocupado (Semáforo Rojo)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

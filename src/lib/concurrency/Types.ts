// Tipos para el Simulador de Concurrencia - Expreso 1 (Proyecto UCSUR)

export type TravelDirection = 'NORTH_TO_SOUTH' | 'SOUTH_TO_NORTH';

export type BusStatus = 'MOVING' | 'WAITING_PLATFORM' | 'BOARDING' | 'TERMINAL';

export interface Passenger {
  id: string;
  arrivalTime: number; // Marca de tiempo en ms de la simulación
  type: 'REGULAR' | 'PRIORITY';
}

export interface BusState {
  id: string;
  currentPosition: number; // Posición en kilómetros (0.0 a 15.0)
  speed: number;           // Velocidad actual en km/h
  capacityMax: number;     // Capacidad máxima (160 pasajeros)
  passengersOnBoard: number; // Pasajeros actualmente en el bus
  direction: TravelDirection;
  status: BusStatus;
  targetStationId: string | null;
  lastUpdated: number;
}

export interface StationState {
  id: string;
  name: string;
  position: number;        // Posición en kilómetros (0.0 a 15.0)
  regularQueue: Passenger[];  // Cola Regular (FIFO)
  priorityQueue: Passenger[]; // Cola Preferencial (Prioridad)
  totalPlatforms: number;     // Número total de andenes (por defecto 2)
  availablePlatforms: number; // Andenes disponibles en tiempo real (según Semáforo)
}

export interface SimulationConfig {
  activeBusesCount: number;      // Número de buses en operación
  departureInterval: number;     // Intervalo de salida de buses (segundos)
  passengerDensityMultiplier: number; // Multiplicador de densidad de llegada
  weatherTrafficModifier: number;    // Multiplicador por clima/tráfico (0.5x - 2.0x)
  simulationSpeed: number;       // Multiplicador de velocidad de simulación (1x, 2x, 5x, 10x)
  isRealtimeSyncEnabled: boolean; // Sincronización con Supabase Realtime
}

export interface ConsolidatedMetrics {
  totalBuses: number;
  totalPassengersTransported: number;
  averageWaitTimeSeconds: number;
  maxQueueLength: number;
  weather: 'DESPEJADO' | 'LLUVIA' | 'NEBLINA';
  traffic: 'FLUIDO' | 'CONGESTIONADO' | 'SATURADO';
}

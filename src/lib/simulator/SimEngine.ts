// Motor de Simulación - Expreso 1 (Proyecto UCSUR)
// Lógica de Concurrencia de Sistemas Operativos

import {
  BusState,
  StationState,
  SimulationConfig,
  Passenger,
  BusStatus,
  TravelDirection,
  ConsolidatedMetrics,
} from '../concurrency/Types';
import { Semaphore } from '../concurrency/Semaphore';
import { Mutex } from '../concurrency/Mutex';
import {
  STATIONS_NORTH_TO_SOUTH_DEFS,
  STATIONS_SOUTH_TO_NORTH_DEFS,
  initializeStations,
  TOTAL_ROUTE_DISTANCE,
} from './RouteConfig';

export class SimEngine {
  public buses: BusState[] = [];
  public stationsNS: StationState[] = [];
  public stationsSN: StationState[] = [];

  // Primitivas de Concurrencia (Sistemas Operativos)
  private semaphores: Map<string, Semaphore> = new Map(); // Semáforos de andenes por Estación
  private mutexes: Map<string, Mutex> = new Map();       // Mutex de colas de pasajeros

  private config: SimulationConfig;
  private isRunning: boolean = false;
  private timerId: NodeJS.Timeout | null = null;
  private currentRunId: number = 0; // ID único de ejecución para ciclos concurrentes

  // Tiempo de la Simulación (Comienza a las 06:00:00)
  public simTimeMs: number = 6 * 60 * 60 * 1000; 
  private lastRealTime: number = 0;

  // Métricas Consolidadas
  public totalPassengersTransported: number = 0;
  public totalWaitTimeMs: number = 0;
  public maxQueueLength: number = 0;
  public totalBusesSpawned: number = 0;

  // Supabase Realtime y Callback de UI
  private onUpdateCallback: () => void;
  private broadcastChannel: any = null;

  constructor(config: SimulationConfig, onUpdate: () => void, broadcastChannel?: any) {
    this.config = config;
    this.onUpdateCallback = onUpdate;
    this.broadcastChannel = broadcastChannel;
    this.resetSimulation();
  }

  /**
   * Inicializa o reinicia el estado de la simulación
   */
  public resetSimulation() {
    this.stop();
    this.simTimeMs = 6 * 60 * 60 * 1000; // Reset a las 6:00 AM
    this.totalPassengersTransported = 0;
    this.totalWaitTimeMs = 0;
    this.maxQueueLength = 0;
    this.totalBusesSpawned = 0;
    this.buses = [];

    // Inicializar estaciones
    const { northToSouth, southToNorth } = initializeStations(2); // 2 andenes por estación por defecto
    this.stationsNS = northToSouth;
    this.stationsSN = southToNorth;

    // Inicializar Semáforos (2 andenes disponibles) y Mutexes
    this.semaphores.clear();
    this.mutexes.clear();

    const initSyncPrimitives = (stations: StationState[]) => {
      stations.forEach((st) => {
        // Semáforo con N=2 andenes
        this.semaphores.set(st.id, new Semaphore(st.totalPlatforms));
        // Mutex para exclusión mutua en las colas
        this.mutexes.set(st.id, new Mutex());
      });
    };

    initSyncPrimitives(this.stationsNS);
    initSyncPrimitives(this.stationsSN);

    // Precargar pasajeros iniciales en horas punta de mañana
    this.generateInitialPassengers();

    // Spawn de buses iniciales
    this.adjustBusesCount();

    this.onUpdateCallback();
  }

  /**
   * Genera pasajeros iniciales para simular actividad al arrancar
   */
  private generateInitialPassengers() {
    // Agregar de 5 a 15 pasajeros aleatorios por estación
    const addPassengers = (stations: StationState[]) => {
      stations.forEach((st) => {
        const count = Math.floor(Math.random() * 10) + 5;
        for (let i = 0; i < count; i++) {
          const type = Math.random() < 0.20 ? 'PRIORITY' : 'REGULAR';
          st.regularQueue.push({
            id: `p-init-${st.id}-${i}-${Math.random().toString(36).substr(2, 5)}`,
            arrivalTime: this.simTimeMs,
            type,
          });
        }
      });
    };
    addPassengers(this.stationsNS);
    addPassengers(this.stationsSN);
  }

  /**
   * Actualiza la configuración en caliente
   */
  public updateConfig(newConfig: Partial<SimulationConfig>) {
    this.config = { ...this.config, ...newConfig };
    this.adjustBusesCount();
  }

  /**
   * Inicia la simulación
   */
  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.currentRunId = Date.now(); // Genera nuevo ID de ejecución de hilos
    this.lastRealTime = Date.now();

    // Lanzar los hilos independientes de los buses
    this.buses.forEach((bus) => {
      this.runBusThread(bus.id);
    });

    // Hilo de control del tiempo y movimiento
    const tick = () => {
      if (!this.isRunning) return;

      const now = Date.now();
      const deltaRealTimeMs = now - this.lastRealTime;
      this.lastRealTime = now;

      // Calcular tiempo simulado transcurrido (afectado por simulationSpeed)
      const deltaSimTimeMs = deltaRealTimeMs * this.config.simulationSpeed;
      this.simTimeMs += deltaSimTimeMs;

      // Hilo del Generador Asíncrono de pasajeros
      this.passengerGeneratorStep(deltaSimTimeMs);

      // Hilo de movimiento físico de buses
      this.moveBusesStep(deltaSimTimeMs);

      // Actualizar UI y Supabase
      this.onUpdateCallback();
      this.broadcastTelemetry();

      this.timerId = setTimeout(tick, 100); // 10 ticks por segundo para rendimiento fluido
    };

    this.timerId = setTimeout(tick, 100);
  }

  /**
   * Detiene la simulación
   */
  public stop() {
    this.isRunning = false;
    this.currentRunId = Date.now(); // Invalida los hilos activos
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Obtiene la hora formateada de la simulación (HH:MM:SS)
   */
  public getSimTimeStr(): string {
    const totalSeconds = Math.floor(this.simTimeMs / 1000);
    const hours = Math.floor(totalSeconds / 3600) % 24;
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  /**
   * Determina si estamos en Hora Punta (congestión alta)
   */
  public isPeakHour(): boolean {
    const totalHours = (this.simTimeMs / (1000 * 60 * 60)) % 24;
    // Horarios punta en Lima: 07:00 a 09:30 y 17:00 a 20:00
    return (totalHours >= 7 && totalHours <= 9.5) || (totalHours >= 17 && totalHours <= 20);
  }

  /**
   * HILO GENERADOR ASÍNCRONO DE PASAJEROS
   * Distribución matemática basada en la hora de la simulación y multiplicadores.
   */
  private passengerGeneratorAccumulator: number = 0;
  private passengerGeneratorStep(deltaSimTimeMs: number) {
    // Tasa base: 1 pasajero cada 4000 ms por estación
    const baseIntervalMs = 4000;
    
    // Modificadores de la tasa
    let peakMultiplier = this.isPeakHour() ? 3.0 : 1.0;
    
    // Modificador de clima
    // Lluvia genera más prisa/pasajeros intentando resguardarse en estaciones (+20%)
    let weatherMultiplier = 1.0;
    
    // Usar la densidad configurada por el usuario
    const rate = (deltaSimTimeMs / baseIntervalMs) * 
                 peakMultiplier * 
                 this.config.passengerDensityMultiplier;

    this.passengerGeneratorAccumulator += rate;

    // Cuando se acumula 1 unidad de generación, se distribuye en las estaciones
    if (this.passengerGeneratorAccumulator >= 1) {
      const passengersToGenerate = Math.floor(this.passengerGeneratorAccumulator);
      this.passengerGeneratorAccumulator -= passengersToGenerate;

      const queueMutexStep = async (st: StationState) => {
        // [SO] EXCLUSIÓN MUTUA: Adquirir el Mutex antes de modificar la cola crítica
        const mutex = this.mutexes.get(st.id);
        if (mutex) {
          await mutex.acquire();
          try {
            for (let i = 0; i < passengersToGenerate; i++) {
              // 20% Preferencial (Embarazadas, Adultos mayores, etc.), 80% Regular
              const isPriority = Math.random() < 0.20;
              const newPassenger: Passenger = {
                id: `p-${st.id}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                arrivalTime: this.simTimeMs,
                type: isPriority ? 'PRIORITY' : 'REGULAR',
              };

              if (isPriority) {
                st.priorityQueue.push(newPassenger);
              } else {
                st.regularQueue.push(newPassenger);
              }

              // Registrar longitud de cola máxima para métricas
              const totalQ = st.regularQueue.length + st.priorityQueue.length;
              if (totalQ > this.maxQueueLength) {
                this.maxQueueLength = totalQ;
              }
            }
          } finally {
            // [SO] EXCLUSIÓN MUTUA: Liberar el Mutex para que otros hilos puedan acceder
            mutex.release();
          }
        }
      };

      // Generar en estaciones aleatorias para simular distribución realista
      this.stationsNS.forEach((st) => {
        // No generar pasajeros en la estación terminal de llegada
        if (st.id !== 'NS_9' && Math.random() < 0.4) {
          queueMutexStep(st);
        }
      });

      this.stationsSN.forEach((st) => {
        // No generar pasajeros en la estación terminal de llegada
        if (st.id !== 'SN_9' && Math.random() < 0.4) {
          queueMutexStep(st);
        }
      });
    }
  }

  /**
   * Spawnea o remueve buses en caliente para igualar la configuración
   */
  private adjustBusesCount() {
    const targetCount = this.config.activeBusesCount;
    if (this.buses.length < targetCount) {
      // Agregar buses
      const toAdd = targetCount - this.buses.length;
      for (let i = 0; i < toAdd; i++) {
        this.totalBusesSpawned++;
        const id = `BUS-${this.totalBusesSpawned.toString().padStart(3, '0')}`;
        
        // Alternar sentido de viaje inicial
        const direction: TravelDirection = i % 2 === 0 ? 'NORTH_TO_SOUTH' : 'SOUTH_TO_NORTH';
        const stationsList = direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
        
        // Distribuir los buses de forma equitativa por las estaciones
        const stationIndex = (Math.floor(i / 2) * 2) % 10;
        const targetStation = stationsList[stationIndex];
        const initialPosition = targetStation.position;

        const newBus: BusState = {
          id,
          currentPosition: initialPosition,
          speed: 40,
          capacityMax: 160,
          passengersOnBoard: 0, // Iniciar con 0 pasajeros
          direction,
          status: 'WAITING_PLATFORM', // Iniciar parando en la estación asignada
          targetStationId: targetStation.id,
          lastUpdated: Date.now(),
        };
        this.buses.push(newBus);
        
        // Lanzar el hilo del bus si la simulación está activa
        if (this.isRunning) {
          this.runBusThread(newBus.id);
        }
      }
    } else if (this.buses.length > targetCount) {
      // Remover buses excedentes (los removemos al final de su viaje o directamente)
      const toRemove = this.buses.length - targetCount;
      // Remover directamente los últimos añadidos para respuesta inmediata
      this.buses.splice(this.buses.length - toRemove, toRemove);
    }
  }

  /**
   * HILO DE BUS (Thread simulado mediante Promise Loops asíncronos independientes)
   * Cada bus corre de forma concurrente compitiendo por andenes (Semáforos)
   * y accediendo a las colas (Mutex).
   */
  private async runBusThread(busId: string) {
    const threadRunId = this.currentRunId;

    while (this.isRunning && this.currentRunId === threadRunId) {
      // Buscar si el bus aún existe en la configuración activa
      const busIndex = this.buses.findIndex((b) => b.id === busId);
      if (busIndex === -1) break; // Finalizar hilo si el bus fue removido

      const bus = this.buses[busIndex];

      if (bus.status === 'MOVING') {
        const stationsList = bus.direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
        
        // Si no tiene targetStationId asignado, se le asigna la siguiente estación en base a su posición
        if (!bus.targetStationId) {
          const nextSt = this.getNextStationForBus(bus);
          if (nextSt) {
            bus.targetStationId = nextSt.id;
          }
        }

        if (bus.targetStationId) {
          const targetSt = stationsList.find((s) => s.id === bus.targetStationId);
          if (targetSt) {
            // El bus llega al paradero si su posición alcanza o supera la de la estación objetivo (con margen de 20 metros)
            if (bus.currentPosition >= targetSt.position - 0.02) {
              bus.currentPosition = targetSt.position;
              bus.status = 'WAITING_PLATFORM';
            }
          }
        }
      }

      if (bus.status === 'WAITING_PLATFORM' && bus.targetStationId) {
        const stationId = bus.targetStationId;
        const sem = this.semaphores.get(stationId);
        
        if (sem) {
          // Actualizar semáforo visual en el estado de la estación
          this.updateStationPlatformState(stationId);

          // [SO] SEMÁFORO: El bus realiza un .wait() para entrar al andén libre
          // Esto bloqueará esta promesa hasta que un andén esté libre y se haga .signal()
          await sem.acquire();

          // Verificar que el bus no haya sido destruido o la simulación detenida mientras esperaba
          if (!this.isRunning || this.currentRunId !== threadRunId || !this.buses.some((b) => b.id === busId)) {
            sem.release();
            this.updateStationPlatformState(stationId);
            break;
          }

          bus.status = 'BOARDING';
          this.updateStationPlatformState(stationId);

          // Simular tiempo de abordaje (e.g. abordaje de pasajeros)
          await this.boardPassengersAtStation(bus, stationId);

          // Tiempo mínimo de parada técnica en estación (simulado)
          const boardingDelay = 2000; // 2 segundos reales
          await new Promise((resolve) => setTimeout(resolve, boardingDelay / this.config.simulationSpeed));

          // Verificar nuevamente tras el delay técnico
          if (!this.isRunning || this.currentRunId !== threadRunId || !this.buses.some((b) => b.id === busId)) {
            sem.release();
            this.updateStationPlatformState(stationId);
            break;
          }

          // Desembarcar pasajeros que llegaron a terminal
          const stationsList = bus.direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
          const currentStation = stationsList.find((s) => s.id === stationId);
          const isTerminal = currentStation?.id === stationsList[9].id;
          
          if (isTerminal) {
            this.totalPassengersTransported += bus.passengersOnBoard;
            bus.passengersOnBoard = 0;
            
            // Simular giro de retorno en terminal
            await new Promise((resolve) => setTimeout(resolve, 3000 / this.config.simulationSpeed));

            // Verificar tras el delay de giro de retorno
            if (!this.isRunning || this.currentRunId !== threadRunId || !this.buses.some((b) => b.id === busId)) {
              sem.release();
              this.updateStationPlatformState(stationId);
              break;
            }

            bus.direction = bus.direction === 'NORTH_TO_SOUTH' ? 'SOUTH_TO_NORTH' : 'NORTH_TO_SOUTH';
            bus.currentPosition = 0; // Se reinicia al inicio del nuevo sentido
            
            // Parar en la estación de inicio del nuevo sentido para abordar pasajeros
            const newStationsList = bus.direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
            bus.status = 'WAITING_PLATFORM';
            bus.targetStationId = newStationsList[0].id;
          } else {
            const currentIdx = stationsList.findIndex((s) => s.id === stationId);
            const nextIdx = currentIdx !== -1 ? currentIdx + 1 : 1;
            bus.status = 'MOVING';
            bus.targetStationId = stationsList[nextIdx].id;
          }

          // [SO] SEMÁFORO: Liberar el andén (.signal() / V) al salir
          sem.release();
          this.updateStationPlatformState(stationId);
        }
      }

      // Pequeña espera para evitar un bucle CPU infinito en JS (similar al Time Slice de un Scheduler)
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  /**
   * Actualiza el estado visual de los andenes disponibles en base al semáforo contador
   */
  private updateStationPlatformState(stationId: string) {
    const sem = this.semaphores.get(stationId);
    if (!sem) return;

    const update = (stations: StationState[]) => {
      const idx = stations.findIndex((s) => s.id === stationId);
      if (idx !== -1) {
        stations[idx].availablePlatforms = sem.getAvailablePermits();
      }
    };
    update(this.stationsNS);
    update(this.stationsSN);
  }

  /**
   * [SO] CRITICAL SECTION: Abordaje de Pasajeros en Exclusión Mutua
   * Garantiza que dos buses en la misma estación no intenten retirar los mismos pasajeros de las colas.
   */
  private async boardPassengersAtStation(bus: BusState, stationId: string) {
    const mutex = this.mutexes.get(stationId);
    if (!mutex) return;

    // [SO] MUTEX LOCK: Adquiere el bloqueo exclusivo de la cola de la estación
    await mutex.acquire();

    try {
      const stationsList = bus.direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
      const station = stationsList.find((s) => s.id === stationId);

      if (station) {
        const isEndTerminal = stationId === stationsList[9].id;
        const isStartTerminal = stationId === stationsList[0].id;

        // 1. Desembarcar pasajeros
        if (isEndTerminal) {
          // En la terminal de llegada bajan TODOS los pasajeros
          this.totalPassengersTransported += bus.passengersOnBoard;
          bus.passengersOnBoard = 0;
        } else if (!isStartTerminal && bus.passengersOnBoard > 0) {
          // En estaciones intermedias baja un porcentaje aleatorio (15% a 35%)
          const deboardPercent = Math.random() * 0.20 + 0.15;
          // Asegurar que baje al menos 1 pasajero si hay pasajeros a bordo
          const deboarded = Math.min(bus.passengersOnBoard, Math.max(1, Math.floor(bus.passengersOnBoard * deboardPercent)));
          bus.passengersOnBoard -= deboarded;
          this.totalPassengersTransported += deboarded;
        }

        // Si es el paradero final, no debe subir nadie más
        if (isEndTerminal) {
          return;
        }

        // 2. Abordar nuevos pasajeros
        const freshAvailableSeats = bus.capacityMax - bus.passengersOnBoard;
        const toBoard: Passenger[] = [];
        
        // Prioridad primero
        while (station.priorityQueue.length > 0 && toBoard.length < freshAvailableSeats) {
          const p = station.priorityQueue.shift();
          if (p) toBoard.push(p);
        }

        // Regular (FIFO) después
        while (station.regularQueue.length > 0 && toBoard.length < freshAvailableSeats) {
          const p = station.regularQueue.shift();
          if (p) toBoard.push(p);
        }

        // Calcular tiempos de espera
        toBoard.forEach((p) => {
          const waitTime = this.simTimeMs - p.arrivalTime;
          this.totalWaitTimeMs += waitTime;
        });

        bus.passengersOnBoard += toBoard.length;
      }
    } finally {
      // [SO] MUTEX UNLOCK: Libera el bloqueo de la zona crítica
      mutex.release();
    }
  }

  /**
   * Retorna la siguiente estación en la ruta según la posición actual del bus
   */
  private getNextStationForBus(bus: BusState): StationState | null {
    const stations = bus.direction === 'NORTH_TO_SOUTH' ? this.stationsNS : this.stationsSN;
    // Buscar la estación con posición mayor a la actual.
    // Si no hay ninguna, significa que el bus está en el extremo terminal (estación de índice 9).
    return stations.find((st) => st.position > bus.currentPosition) || stations[9];
  }

  /**
   * Mueve físicamente los buses según la velocidad y delta de tiempo
   */
  private moveBusesStep(deltaSimTimeMs: number) {
    const deltaHours = deltaSimTimeMs / (1000 * 60 * 60); // Convertir ms simulados a horas

    this.buses.forEach((bus) => {
      if (bus.status === 'MOVING') {
        // Velocidad base del bus: 42 km/h
        const baseSpeed = 42;

        // Factores que afectan la velocidad del hilo
        // Clima: LLUVIA = 0.7x, NEBLINA = 0.5x, DESPEJADO = 1x
        // Tráfico: SATURADO = 0.3x, CONGESTIONADO = 0.6x, FLUIDO = 1x
        // Usamos el modificador del slider que resume estas condiciones
        const speedModifier = this.config.weatherTrafficModifier;

        bus.speed = Math.max(15, baseSpeed * speedModifier);

        // Avanzar la distancia en el hilo
        bus.currentPosition += bus.speed * deltaHours;

        // Limitar la posición al máximo de la ruta
        if (bus.currentPosition > TOTAL_ROUTE_DISTANCE) {
          bus.currentPosition = TOTAL_ROUTE_DISTANCE;
        }

        bus.lastUpdated = Date.now();
      }
    });
  }

  /**
   * Retorna el promedio estimado de espera en minutos
   */
  public getAverageWaitTimeMin(): number {
    if (this.totalPassengersTransported === 0) return 0;
    const avgMs = this.totalWaitTimeMs / this.totalPassengersTransported;
    return avgMs / (1000 * 60);
  }

  /**
   * Transmite el estado actual por Supabase Realtime (Broadcast)
   */
  private broadcastTelemetry() {
    if (this.config.isRealtimeSyncEnabled && this.broadcastChannel) {
      const payload = {
        type: 'telemetry-update',
        timestamp: Date.now(),
        simTime: this.getSimTimeStr(),
        buses: this.buses.map(b => ({
          id: b.id,
          pos: b.currentPosition,
          speed: b.speed,
          passengers: b.passengersOnBoard,
          dir: b.direction,
          status: b.status,
        })),
        stationsNS: this.stationsNS.map(s => ({
          id: s.id,
          qLen: s.regularQueue.length + s.priorityQueue.length,
          platforms: s.availablePlatforms,
        })),
        stationsSN: this.stationsSN.map(s => ({
          id: s.id,
          qLen: s.regularQueue.length + s.priorityQueue.length,
          platforms: s.availablePlatforms,
        })),
        metrics: {
          transported: this.totalPassengersTransported,
          avgWaitMin: this.getAverageWaitTimeMin(),
          maxQ: this.maxQueueLength,
        }
      };

      this.broadcastChannel.send({
        type: 'broadcast',
        event: 'telemetry',
        payload,
      });
    }
  }

  /**
   * Recopila el reporte consolidado de métricas al final de una sesión
   */
  public getConsolidatedMetrics(): ConsolidatedMetrics {
    return {
      totalBuses: this.buses.length,
      totalPassengersTransported: this.totalPassengersTransported,
      averageWaitTimeSeconds: Math.floor(this.getAverageWaitTimeMin() * 60),
      maxQueueLength: this.maxQueueLength,
      weather: this.config.weatherTrafficModifier < 0.7 ? 'NEBLINA' : this.config.weatherTrafficModifier < 0.9 ? 'LLUVIA' : 'DESPEJADO',
      traffic: this.config.weatherTrafficModifier < 0.5 ? 'SATURADO' : this.config.weatherTrafficModifier < 0.85 ? 'CONGESTIONADO' : 'FLUIDO',
    };
  }
}

// Configuración de la Ruta Expreso 1 - 2026 (Proyecto UCSUR)
import { StationState } from '../concurrency/Types';

export interface RouteStationDef {
  id: string;
  name: string;
  distanceFromStart: number; // Distancia acumulada desde el origen (0 km a 15 km)
}

// Sentido Norte a Sur (De Estación Central a Terminal Matellini)
export const STATIONS_NORTH_TO_SOUTH_DEFS: RouteStationDef[] = [
  { id: 'NS_0', name: 'Estación Central', distanceFromStart: 0.0 },
  { id: 'NS_1', name: 'Estadio Nacional', distanceFromStart: 1.8 },
  { id: 'NS_2', name: 'Javier Prado', distanceFromStart: 4.2 },
  { id: 'NS_3', name: 'Canaval y Moreyra', distanceFromStart: 5.4 },
  { id: 'NS_4', name: 'Angamos', distanceFromStart: 7.0 },
  { id: 'NS_5', name: '28 de Julio', distanceFromStart: 8.8 },
  { id: 'NS_6', name: 'Balta', distanceFromStart: 10.0 },
  { id: 'NS_7', name: 'Unión', distanceFromStart: 11.2 },
  { id: 'NS_8', name: 'Terán', distanceFromStart: 13.0 },
  { id: 'NS_9', name: 'Terminal Matellini', distanceFromStart: 15.0 },
];

// Sentido Sur a Norte (De Terminal Matellini a Estación Central)
export const STATIONS_SOUTH_TO_NORTH_DEFS: RouteStationDef[] = [
  { id: 'SN_0', name: 'Terminal Matellini', distanceFromStart: 0.0 },
  { id: 'SN_1', name: 'Terán', distanceFromStart: 2.0 },
  { id: 'SN_2', name: 'Unión', distanceFromStart: 3.8 },
  { id: 'SN_3', name: 'Balta', distanceFromStart: 5.0 },
  { id: 'SN_4', name: '28 de Julio', distanceFromStart: 6.2 },
  { id: 'SN_5', name: 'Angamos', distanceFromStart: 8.0 },
  { id: 'SN_6', name: 'Canaval y Moreyra', distanceFromStart: 9.6 },
  { id: 'SN_7', name: 'Javier Prado', distanceFromStart: 10.8 },
  { id: 'SN_8', name: 'Estadio Nacional', distanceFromStart: 13.2 },
  { id: 'SN_9', name: 'Estación Central', distanceFromStart: 15.0 },
];

export const TOTAL_ROUTE_DISTANCE = 15.0; // km

/**
 * Inicializa las estructuras de estado de las estaciones con colas vacías.
 */
export function initializeStations(totalPlatforms: number = 2): {
  northToSouth: StationState[];
  southToNorth: StationState[];
} {
  const init = (defs: RouteStationDef[]): StationState[] =>
    defs.map((def) => ({
      id: def.id,
      name: def.name,
      position: def.distanceFromStart,
      regularQueue: [],
      priorityQueue: [],
      totalPlatforms,
      availablePlatforms: totalPlatforms,
    }));

  return {
    northToSouth: init(STATIONS_NORTH_TO_SOUTH_DEFS),
    southToNorth: init(STATIONS_SOUTH_TO_NORTH_DEFS),
  };
}

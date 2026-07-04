// Clase Semáforo Contador - Sistemas Operativos (Concurrencia)
// Proyecto UCSUR - Expreso 1

export class Semaphore {
  private permits: number;
  private queue: (() => void)[] = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  /**
   * Adquiere un permiso (wait/P). Si no hay permisos disponibles,
   * el hilo (bucle de bus) se bloquea hasta que otro lo libere.
   */
  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return Promise.resolve();
    }
    // Bloquear el hilo insertándolo en la cola de espera de resolución de la Promesa
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }

  /**
   * Libera un permiso (signal/V). Si hay hilos en espera en la cola,
   * despierta al primero en la cola (FIFO) para que proceda.
   */
  release(): void {
    if (this.queue.length > 0) {
      // Despertar al primer hilo en cola
      const nextInQueue = this.queue.shift();
      if (nextInQueue) {
        nextInQueue();
      }
    } else {
      this.permits++;
    }
  }

  /**
   * Retorna la cantidad de permisos disponibles en tiempo real (andenes libres).
   */
  getAvailablePermits(): number {
    return this.permits;
  }
}

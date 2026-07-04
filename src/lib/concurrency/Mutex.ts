// Clase Mutex (Exclusión Mutua) - Sistemas Operativos (Concurrencia)
// Proyecto UCSUR - Expreso 1

export class Mutex {
  private locked: boolean = false;
  private queue: (() => void)[] = [];

  /**
   * Adquiere el bloqueo (lock). Si el Mutex está ocupado,
   * el hilo se encola y espera hasta que se libere.
   */
  async acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }
    // Encolar la resolución para bloquear el hilo de ejecución
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }

  /**
   * Libera el bloqueo (unlock). Si hay hilos en espera,
   * cede el control al siguiente hilo en la cola.
   */
  release(): void {
    if (this.queue.length > 0) {
      const nextInQueue = this.queue.shift();
      if (nextInQueue) {
        nextInQueue();
      }
    } else {
      this.locked = false;
    }
  }

  /**
   * Retorna el estado actual del Mutex.
   */
  isLocked(): boolean {
    return this.locked;
  }
}

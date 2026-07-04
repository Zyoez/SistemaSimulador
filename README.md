# Sistema Inteligente de Gestión de Filas Expreso 1 - Proyecto UCSUR 🚄

Este proyecto es un simulador completo de alta fidelidad diseñado para modelar la operación, telemetría y congestión en tiempo real de la ruta oficial del **Expreso 1** del Metropolitano (actualizado al 2026). Integra conceptos avanzados de **Sistemas Operativos** y **Arquitectura de Sistemas Concurrentes** aplicados sobre un entorno web interactivo moderno.

El sistema se compone de un motor de simulación concurrente multihilo en el cliente, una interfaz responsiva con soporte de temas (Modo Día / Modo Noche), y sincronización de telemetría en tiempo real a través de canales de transmisión (Broadcast) de **Supabase Realtime**, persistiendo históricos para auditorías.

---

## 🛠️ Stack Tecnológico

- **Frontend**: Next.js 15+ (React 19, App Router, TypeScript)
- **Estilos**: Tailwind CSS
- **Iconografía**: Lucide React
- **Tiempo Real y Persistencia**: Supabase JS SDK (Canales de Broadcast y Base de Datos PostgreSQL)
- **Despliegue**: Optimizado para Vercel

---

## 🔬 Arquitectura de Concurrencia (Conceptos de Sistemas Operativos)

Para modelar la naturaleza concurrente del tránsito de buses de manera precisa y evitar condiciones de carrera, el motor implementa primitivas de sincronización clásicas sobre bucles asíncronos programados:

### 1. Hilos de Buses (Threads)
Cada bus en operación es instanciado como un **hilo lógico independiente** (bucle asíncrono con control de ticks). El hilo gestiona sus propias variables locales de estado:
- `ID_Bus`: Identificador único.
- `currentPosition`: Kilometraje recorrido (0 km a 15 km).
- `speed`: Velocidad dinámica (afectada por tráfico y clima).
- `capacityMax`: Capacidad del vehículo (160 pasajeros).
- `passengersOnBoard`: Ocupación en tiempo real.
- `direction`: Sentido del viaje (`NORTH_TO_SOUTH` o `SOUTH_TO_NORTH`).
- `status`: Estado actual (`MOVING`, `WAITING_PLATFORM`, `BOARDING`, `TERMINAL`).

### 2. Semáforos Contadores (Control de Andenes)
Cada una de las 10 estaciones por sentido cuenta con un **Semáforo Contador** inicializado en $N$ (donde $N$ es el número de andenes de parada disponibles, por defecto $2$).
- Al aproximarse a una estación, el hilo del bus ejecuta un `.acquire()` (equivalente a la operación de espera `wait` o `P`). Si los andenes están llenos, el hilo del bus se bloquea y espera en cola.
- Al terminar el embarque, el hilo del bus sale y ejecuta `.release()` (equivalente a la señal `signal` o `V`), permitiendo que el siguiente bus en cola adquiera el andén y proceda.

### 3. Exclusión Mutua (Mutex)
Las colas de pasajeros de cada estación son tratadas como **zonas críticas**. El simulador implementa un bloqueo de **Exclusión Mutua (Mutex)**:
- Evita condiciones de carrera (**Race Conditions**) cuando múltiples buses intentan abordar pasajeros simultáneamente del mismo andén.
- Garantiza que solo un hilo a la vez acceda y modifique el estado de las colas de pasajeros de la estación, protegiendo la integridad de los datos.

### 4. Generador Asíncrono de Pasajeros
Un hilo generador independiente corre en segundo plano simulando la afluencia constante de usuarios. Utiliza una distribución matemática basada en:
- **Hora Simulada del Sistema**: Multiplicador de $3.0x$ en Horas Punta (07:00-09:30, 17:00-20:00).
- **Densidad Ajustable**: Multiplicador controlado por el usuario.
- **Tipos de Colas**: Administra una **Cola Preferencial (Priority Queue)** con alta prioridad y una **Cola Regular (FIFO)** para el resto de pasajeros.

---

## 🗺️ Mapeo de Ruta Oficial (10 Estaciones por Sentido)

El simulador valida y ejecuta las 10 estaciones oficiales del Expreso 1:

1. **Sentido Norte a Sur**: Estación Central ➔ Estadio Nacional ➔ Javier Prado ➔ Canaval y Moreyra ➔ Angamos ➔ 28 de Julio ➔ Balta ➔ Unión ➔ Terán ➔ Terminal Matellini.
2. **Sentido Sur a Norte**: Terminal Matellini ➔ Terán ➔ Unión ➔ Balta ➔ 28 de Julio ➔ Angamos ➔ Canaval y Moreyra ➔ Javier Prado ➔ Estadio Nacional ➔ Estación Central.

Las coordenadas geográficas están alineadas en paralelo de modo que las estaciones correspondientes en ambos sentidos se ubican en los mismos puntos verticales del mapa.

---

## ⚡ Configuración de Supabase Realtime & Base de Datos

El sistema transmite la telemetría en tiempo real por el canal de **Realtime Broadcast** `expreso-1-telemetry` con el evento `telemetry`, lo que permite una visualización remota interactiva sin saturar el almacenamiento de base de datos.

### Esqueleto de Base de Datos para Auditoría Histórica
Para registrar el rendimiento consolidado del sistema al final de cada simulación, cree la siguiente tabla en su consola de Supabase (o PostgreSQL local):

```sql
CREATE TABLE sim_history_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  buses_activos INTEGER NOT NULL,
  total_pasajeros_transportados INTEGER NOT NULL,
  tiempo_espera_promedio FLOAT NOT NULL, -- en minutos
  congestión_maxima INTEGER NOT NULL,    -- Cola más larga registrada
  clima VARCHAR(50) NOT NULL,            -- DESPEJADO, LLUVIA, NEBLINA
  trafico VARCHAR(50) NOT NULL           -- FLUIDO, CONGESTIONADO, SATURADO
);

-- Habilitar RLS y políticas
ALTER TABLE sim_history_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Permitir inserciones públicas" ON sim_history_metrics FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir lectura pública" ON sim_history_metrics FOR SELECT USING (true);
```

---

## 🚀 Guía de Instalación y Ejecución Local

Siga estos pasos para ejecutar el proyecto en su máquina:

### 1. Clonar el repositorio y entrar al directorio
```bash
git clone <url-del-repositorio>
cd Sistema_Proyecto_USCUR
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Configurar variables de entorno (Opcional)
Si desea habilitar la persistencia remota y la sincronización con Supabase Cloud, cree un archivo `.env.local` en la raíz del proyecto:
```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-de-supabase
```
*Nota: Si no se configuran estas variables, el sistema entrará en modo **"Fallback Local Autónomo"**, guardando todo en el LocalStorage del navegador para un funcionamiento autónomo sin configuraciones complejas.*

### 4. Ejecutar el servidor de desarrollo
```bash
npm run dev
```
Abra [http://localhost:3000](http://localhost:3000) en su navegador para ver el simulador en funcionamiento.

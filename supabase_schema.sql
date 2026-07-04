-- =========================================================================
-- Esquema de Base de Datos para Auditoría Histórica
-- Sistema Inteligente de Gestión de Filas Expreso 1 (Proyecto UCSUR)
-- =========================================================================

-- Tabla para almacenar el historial de métricas consolidadas
CREATE TABLE IF NOT EXISTS sim_history_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  buses_activos INTEGER NOT NULL,
  total_pasajeros_transportados INTEGER NOT NULL,
  tiempo_espera_promedio FLOAT NOT NULL, -- en minutos
  congestión_maxima INTEGER NOT NULL,    -- Longitud máxima de cola registrada
  clima VARCHAR(50) NOT NULL,            -- DESPEJADO, LLUVIA, NEBLINA
  trafico VARCHAR(50) NOT NULL           -- FLUIDO, CONGESTIONADO, SATURADO
);

-- Índices para optimizar búsquedas por fecha y carga de buses
CREATE INDEX IF NOT EXISTS idx_sim_history_metrics_created_at 
  ON sim_history_metrics (created_at DESC);

-- Habilitar Row Level Security (RLS)
ALTER TABLE sim_history_metrics ENABLE ROW LEVEL SECURITY;

-- Crear política que permite a cualquiera insertar registros (para telemetría de simulación)
CREATE POLICY "Permitir inserciones públicas de telemetría" 
  ON sim_history_metrics 
  FOR INSERT 
  WITH CHECK (true);

-- Crear política que permite a cualquiera leer el historial para el dashboard
CREATE POLICY "Permitir lectura pública del historial" 
  ON sim_history_metrics 
  FOR SELECT 
  USING (true);

-- Comentario explicativo de la tabla
COMMENT ON TABLE sim_history_metrics IS 'Almacena el historial consolidado de las simulaciones del Expreso 1 - UCSUR para auditorías.';

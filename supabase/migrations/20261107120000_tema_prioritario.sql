-- =============================================================================
-- Primera medición: tema prioritario de la sección
-- =============================================================================
-- Las necesidades se preguntaban solo con texto libre. Sirven para escuchar con
-- las palabras de la gente, pero no para medir: "falta agua", "no hay agua" y
-- "el agua no llega" son la misma necesidad escrita de tres formas, y agruparlas
-- a ojo no da un porcentaje defendible.
--
-- Esta pregunta es cerrada a propósito. Con ocho opciones fijas, cada sección
-- arroja un reparto comparable contra las demás y contra sí misma en el tiempo.
-- Las preguntas abiertas se conservan: una dice cuánto, la otra dice por qué.
--
-- NULL significa que no se preguntó o que la persona no eligió, que no es lo
-- mismo que elegir una opción: los porcentajes se calculan solo sobre quienes
-- respondieron.
-- =============================================================================

ALTER TABLE public.survey_responses
  ADD COLUMN IF NOT EXISTS tema_prioritario text;

ALTER TABLE public.survey_responses
  DROP CONSTRAINT IF EXISTS survey_responses_tema_valido;

ALTER TABLE public.survey_responses
  ADD CONSTRAINT survey_responses_tema_valido CHECK (
    tema_prioritario IS NULL
    OR tema_prioritario IN (
      'alumbrado',
      'basura',
      'seguridad',
      'agua',
      'apoyos',
      'atencion',
      'honestidad',
      'infraestructura'
    )
  );

COMMENT ON COLUMN public.survey_responses.tema_prioritario IS
  'Tema que la persona eligio como prioritario en la primera medicion. '
  'Cerrado a ocho opciones para que el reparto sea comparable entre secciones.';

-- Las consultas del panorama filtran por sección y etapa y leen esta columna;
-- incluirla en el índice evita volver a la tabla por cada fila.
CREATE INDEX IF NOT EXISTS idx_survey_responses_tema
  ON public.survey_responses (org_id, section_code, etapa)
  INCLUDE (tema_prioritario);

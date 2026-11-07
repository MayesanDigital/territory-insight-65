import { supabase } from "@/integrations/supabase/client";

/**
 * Mediciones de campaña por sección.
 *
 * El método tiene dos levantamientos y un orden que les da sentido: primero se
 * mide la sección sin que el candidato haya pasado por ahí, se construye el
 * discurso con lo que la gente dijo que necesita, y dos días después de la
 * visita se vuelve a medir. La comparación entre ambos es el dato; cada uno por
 * separado solo describe un momento.
 *
 * Lo que cada etapa PUEDE responder es distinto, y conviene no confundirlo:
 *
 *   * La primera medición no pregunta por el candidato. Su cifra comparable es
 *     la intención de voto, y su aporte real son las necesidades en palabras de
 *     la gente.
 *   * La segunda sí pregunta por él: conocimiento, si creen que puede cambiar
 *     algo y si votarían por él. El conocimiento y la aceptación solo existen
 *     aquí, así que no tienen "antes" contra el que compararse: lo que se
 *     compara entre las dos es la intención de voto.
 */

export type SurveyEtapa = "medicion" | "resultados";

/** Respuestas que no son un partido del catálogo. */
export const VOTO_OTRO = {
  NO_SABE: "No sabe / no contestó",
  NINGUNO: "Por ninguno",
  OTRO: "Otro",
} as const;

/**
 * Temas de la pregunta cerrada de la primera medición.
 *
 * Ocho opciones fijas, sin "otro": la gracia de esta pregunta es que el reparto
 * sea comparable entre secciones y en el tiempo, y una opción abierta se
 * convierte en un cajón de sastre que no se puede medir. Lo que no cabe aquí se
 * recoge en las preguntas abiertas, que siguen existiendo.
 */
export const TEMAS_PRIORITARIOS = [
  { clave: "alumbrado", etiqueta: "Alumbrado público", color: "#C79E5E" },
  { clave: "basura", etiqueta: "Basura", color: "#8B6B3E" },
  { clave: "seguridad", etiqueta: "Seguridad", color: "#7A2E2E" },
  { clave: "agua", etiqueta: "Agua potable", color: "#4A5D6B" },
  { clave: "apoyos", etiqueta: "Apoyos sociales", color: "#2F6B4F" },
  { clave: "atencion", etiqueta: "Atención ciudadana", color: "#A8763E" },
  { clave: "honestidad", etiqueta: "Honestidad", color: "#6B3FA0" },
  { clave: "infraestructura", etiqueta: "Infraestructura", color: "#B4553A" },
] as const;

export type TemaPrioritario = (typeof TEMAS_PRIORITARIOS)[number]["clave"];

export const temaEtiqueta = (clave: string) =>
  TEMAS_PRIORITARIOS.find((t) => t.clave === clave)?.etiqueta ?? clave;

export const temaColor = (clave: string) =>
  TEMAS_PRIORITARIOS.find((t) => t.clave === clave)?.color ?? "#9A9A9A";

export interface SurveyResponse {
  id: string;
  section_code: string;
  etapa: SurveyEtapa;
  nombre: string | null;
  voto_partido: string | null;
  voto_detalle: string | null;
  tema_prioritario: string | null;
  promesas_incumplidas: string | null;
  necesidad_entidad: string | null;
  necesidad_municipio: string | null;
  conoce_candidato: boolean | null;
  cree_cambio: boolean | null;
  votaria_por_el: boolean | null;
  notas: string | null;
  created_at: string;
}

export interface NuevaRespuesta {
  org_id: string;
  section_code: string;
  etapa: SurveyEtapa;
  nombre?: string | null;
  voto_partido?: string | null;
  voto_detalle?: string | null;
  tema_prioritario?: string | null;
  promesas_incumplidas?: string | null;
  necesidad_entidad?: string | null;
  necesidad_municipio?: string | null;
  conoce_candidato?: boolean | null;
  cree_cambio?: boolean | null;
  votaria_por_el?: boolean | null;
  notas?: string | null;
  created_by?: string | null;
}

export type AgendaEstado = "planeada" | "midiendo" | "visitada" | "cerrada";

export interface AgendaCiclo {
  id: string;
  section_code: string;
  fecha_medicion: string;
  fecha_visita: string;
  fecha_resultados: string;
  estado: AgendaEstado;
  notas: string | null;
}

export const AGENDA_ESTADO: Record<AgendaEstado, string> = {
  planeada: "Planeada",
  midiendo: "Midiendo",
  visitada: "Visitada",
  cerrada: "Cerrada",
};

/** Días que el método deja entre cada hito. */
export const DIAS_ENTRE_HITOS = 2;

/** Suma días a una fecha ISO (YYYY-MM-DD) sin pasar por zonas horarias. */
export function sumaDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

/** Los tres hitos a partir de la fecha de la primera medición. */
export function hitosDesde(fechaMedicion: string) {
  const fechaVisita = sumaDias(fechaMedicion, DIAS_ENTRE_HITOS);
  return {
    fecha_medicion: fechaMedicion,
    fecha_visita: fechaVisita,
    fecha_resultados: sumaDias(fechaVisita, DIAS_ENTRE_HITOS),
  };
}

// -----------------------------------------------------------------------------
// Agregación
// -----------------------------------------------------------------------------

/** Una respuesta de texto libre y cuántas personas la dieron. */
export interface Mencion {
  texto: string;
  veces: number;
}

export interface ResumenEtapa {
  muestras: number;
  /** Intención de voto por clave (siglas o NO_SABE/NINGUNO/OTRO). */
  voto: Record<string, number>;
  /** Muestras que contestaron la intención de voto. */
  votoRespondido: number;
}

export interface ResumenSegunda extends ResumenEtapa {
  /** Respuestas afirmativas y total de quienes contestaron, por pregunta. */
  conoce: { si: number; de: number };
  creeCambio: { si: number; de: number };
  votariaPorEl: { si: number; de: number };
}

/** Una opción de la pregunta cerrada, con lo que pesa en la sección. */
export interface RepartoTema {
  clave: string;
  etiqueta: string;
  color: string;
  veces: number;
  /** Sobre quienes respondieron la pregunta, no sobre todas las muestras. */
  porcentaje: number;
}

export interface PanoramaSeccion {
  primera: ResumenEtapa;
  segunda: ResumenSegunda;
  /** Reparto del tema prioritario, de la opción más elegida a la menos. */
  temas: RepartoTema[];
  /** Muestras de la primera medición que eligieron un tema. */
  temasRespondidos: number;
  /** Lo que la gente dijo en la primera medición, agrupado por repetición. */
  necesidadesEntidad: Mencion[];
  necesidadesMunicipio: Mencion[];
  promesas: Mencion[];
}

const porcentaje = (parte: number, total: number) =>
  total > 0 ? Math.round((parte / total) * 1000) / 10 : null;

export { porcentaje as pctMuestra };

/** Normaliza para agrupar: sin acentos, sin signos, en minúsculas. */
function normaliza(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Agrupa respuestas de texto libre por repetición exacta.
 *
 * Se agrupa por el texto normalizado y se conserva la primera redacción tal
 * como la escribió quien capturó: resumir o reescribir las respuestas sería
 * poner palabras en boca de la gente, y estas respuestas son la materia prima
 * del discurso.
 */
export function agrupaMenciones(textos: Array<string | null>): Mencion[] {
  const grupos = new Map<string, Mencion>();
  for (const t of textos) {
    const limpio = (t ?? "").trim();
    if (!limpio) continue;
    const clave = normaliza(limpio);
    if (!clave) continue;
    const previo = grupos.get(clave);
    if (previo) previo.veces += 1;
    else grupos.set(clave, { texto: limpio, veces: 1 });
  }
  return [...grupos.values()].sort(
    (a, b) => b.veces - a.veces || a.texto.localeCompare(b.texto, "es"),
  );
}

function resumeEtapa(filas: SurveyResponse[]): ResumenEtapa {
  const voto: Record<string, number> = {};
  let votoRespondido = 0;
  for (const f of filas) {
    if (!f.voto_partido) continue;
    voto[f.voto_partido] = (voto[f.voto_partido] ?? 0) + 1;
    votoRespondido += 1;
  }
  return { muestras: filas.length, voto, votoRespondido };
}

/** Cuenta los sí sobre quienes contestaron; un nulo no es un no. */
function cuentaSi(filas: SurveyResponse[], campo: keyof SurveyResponse) {
  let si = 0;
  let de = 0;
  for (const f of filas) {
    const v = f[campo];
    if (v === null || v === undefined) continue;
    de += 1;
    if (v === true) si += 1;
  }
  return { si, de };
}

/**
 * Cuenta el tema prioritario de las muestras que lo respondieron.
 *
 * Se listan las ocho opciones aunque alguna quede en cero: ver que nadie
 * mencionó la seguridad es un dato, y ocultarla haría parecer que no se
 * preguntó. El porcentaje sale sobre quienes contestaron, no sobre el total
 * de muestras, porque no contestar no es elegir.
 */
function repartoTemas(primeras: SurveyResponse[]): {
  temas: RepartoTema[];
  temasRespondidos: number;
} {
  const cuenta = new Map<string, number>();
  let respondidos = 0;
  for (const f of primeras) {
    const t = f.tema_prioritario;
    if (!t) continue;
    respondidos += 1;
    cuenta.set(t, (cuenta.get(t) ?? 0) + 1);
  }

  const temas = TEMAS_PRIORITARIOS.map((t) => {
    const veces = cuenta.get(t.clave) ?? 0;
    return {
      clave: t.clave,
      etiqueta: t.etiqueta,
      color: t.color,
      veces,
      porcentaje: respondidos > 0 ? Math.round((veces / respondidos) * 1000) / 10 : 0,
    };
  }).sort((a, b) => b.veces - a.veces || a.etiqueta.localeCompare(b.etiqueta, "es"));

  return { temas, temasRespondidos: respondidos };
}

export function panoramaDe(filas: SurveyResponse[]): PanoramaSeccion {
  const primeras = filas.filter((f) => f.etapa === "medicion");
  const segundas = filas.filter((f) => f.etapa === "resultados");

  return {
    primera: resumeEtapa(primeras),
    segunda: {
      ...resumeEtapa(segundas),
      conoce: cuentaSi(segundas, "conoce_candidato"),
      creeCambio: cuentaSi(segundas, "cree_cambio"),
      votariaPorEl: cuentaSi(segundas, "votaria_por_el"),
    },
    ...repartoTemas(primeras),
    necesidadesEntidad: agrupaMenciones(primeras.map((f) => f.necesidad_entidad)),
    necesidadesMunicipio: agrupaMenciones(primeras.map((f) => f.necesidad_municipio)),
    promesas: agrupaMenciones(primeras.map((f) => f.promesas_incumplidas)),
  };
}

/**
 * Muestras mínimas para publicar un porcentaje.
 *
 * Por debajo de esto el porcentaje se mueve demasiado con cada respuesta —con
 * cuatro muestras, una sola vale 25 puntos— y presentarlo como medición
 * invitaría a decidir sobre ruido. La cifra se sigue mostrando, pero avisada.
 */
export const MUESTRA_MINIMA = 10;

// -----------------------------------------------------------------------------
// Acceso a datos
// -----------------------------------------------------------------------------

const PAGINA = 1000;

const CAMPOS =
  "id, section_code, etapa, nombre, voto_partido, voto_detalle, tema_prioritario, " +
  "promesas_incumplidas, necesidad_entidad, necesidad_municipio, conoce_candidato, " +
  "cree_cambio, votaria_por_el, notas, created_at";

export const surveyService = {
  /**
   * Respuestas de la organización, o de una sola sección.
   *
   * Pagina a mano por el mismo motivo que el resto: PostgREST corta en 1,000
   * filas y un corte silencioso aquí desplazaría todos los porcentajes.
   */
  async list(sectionCode?: string | null): Promise<SurveyResponse[]> {
    const filas: SurveyResponse[] = [];
    for (let desde = 0; ; desde += PAGINA) {
      let q = supabase
        .from("survey_responses")
        .select(CAMPOS)
        .order("created_at", { ascending: false })
        .range(desde, desde + PAGINA - 1);
      if (sectionCode) q = q.eq("section_code", sectionCode);

      const { data, error } = await q;
      if (error) throw error;
      if (!data?.length) break;
      filas.push(...(data as unknown as SurveyResponse[]));
      if (data.length < PAGINA) break;
    }
    return filas;
  },

  async add(payload: NuevaRespuesta): Promise<void> {
    const { error } = await supabase.from("survey_responses").insert(payload);
    if (error) throw error;
  },

  async listAgenda(): Promise<AgendaCiclo[]> {
    const { data, error } = await supabase
      .from("campaign_agenda")
      .select("id, section_code, fecha_medicion, fecha_visita, fecha_resultados, estado, notas")
      .order("fecha_medicion", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as AgendaCiclo[];
  },

  /** Programa o reprograma el ciclo de una sección. */
  async saveAgenda(entrada: {
    org_id: string;
    section_code: string;
    fecha_medicion: string;
    fecha_visita: string;
    fecha_resultados: string;
    estado: AgendaEstado;
    notas?: string | null;
    updated_by?: string | null;
  }): Promise<void> {
    const { error } = await supabase
      .from("campaign_agenda")
      .upsert(
        { ...entrada, updated_at: new Date().toISOString() },
        { onConflict: "org_id,section_code" },
      );
    if (error) throw error;
  },

  async deleteAgenda(id: string): Promise<void> {
    const { error } = await supabase.from("campaign_agenda").delete().eq("id", id);
    if (error) throw error;
  },
};

// Las menciones de un prompt de un bot generativo (Treeflow Generativo), calcadas de
// backend/core/savia/menciones.py: `@Nodo` pasa la conversación a otro nodo, `#herramienta` usa una
// herramienta y `#transferir.Nombre` pasa a una persona por esa transferencia. El MCP las valida aquí, con la
// MISMA normalización que el motor, para avisar de lo que quedaría en rojo antes de que lo vea nadie.
//
// Si cambia menciones.py hay que cambiar esto: test/generativo.test.mjs fija los casos que importan.

export const PALABRA_TRANSFERIR: Record<string, string> = {
  es: 'transferir', pt: 'transferir', en: 'transfer', fr: 'transferer', it: 'trasferire', de: 'weiterleiten',
};

// Herramientas de sistema: nombre fijo, sin enlace.
export const SISTEMA: Record<string, string> = {
  transferir: 'transferir', transferir_a_humano: 'transferir', humano: 'transferir', transfer: 'transferir',
  transferer: 'transferir', trasferire: 'transferir', weiterleiten: 'transferir',
  terminar: 'terminar', terminar_conversacion: 'terminar', end: 'terminar',
  guardar: 'guardar', guardar_dato: 'guardar', save: 'guardar',
  opciones: 'opciones', ofrecer_opciones: 'opciones', options: 'opciones',
};

const MENCION_NODO = /@([\p{L}\p{N}_-]+)/gu;
const MENCION_HERRAMIENTA = /#([\p{L}\p{N}_-]+)(?:\.([\p{L}\p{N}_-]+))?/gu;

/** Para comparar nombres: sin acentos (y sin lo que no sea ASCII), en minúsculas, y espacios, guiones y _ como uno. */
export function normalizar(nombre: unknown): string {
  const texto = String(nombre ?? '').normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase();
  return texto.replace(/[\s_-]+/g, '_').replace(/^_+|_+$/g, '');
}

/** Cómo se escribe un nombre tras @ o #: los espacios pasan a _. */
export const enMencion = (nombre: unknown): string => String(nombre ?? '').trim().replace(/\s+/g, '_');

export const palabraTransferir = (idioma?: string): string => PALABRA_TRANSFERIR[String(idioma || 'es').slice(0, 2).toLowerCase()] ?? 'transferir';

export const mencionDeTransferencia = (nombre: string, idioma?: string): string => `#${palabraTransferir(idioma)}.${enMencion(nombre)}`;

const esPalabraTransferir = (nombre: string) => SISTEMA[normalizar(nombre)] === 'transferir';

export interface Pieza { id: string; name: string; [k: string]: any }
export interface Transferencia { id: string; name: string; activa?: boolean; [k: string]: any }
export interface Enlace { tipo: 'nodo' | 'herramienta'; nombre: string; id: string }

export interface Resolucion {
  nodos: Pieza[];                       // los @Nodo que existen
  herramientas: Pieza[];                // las #herramienta que existen y el nodo ofrece
  noActivadas: Pieza[];                 // existen pero no están en la Funcionalidad del nodo (en rojo)
  sistema: string[];                    // transferir | terminar | guardar | opciones
  faltantes: string[];                  // «@Reservass», «#foo», «#transferir.X (no hay…)»
  transferencias: Transferencia[];      // las nombradas + la de la Funcionalidad
  instruccion: string;
}

/**
 * Qué menciona el texto de un prompt. `activadas` son los ids de la Funcionalidad del nodo (`toolIds` +
 * `scriptIds`); `null` = un nodo de antes de la Funcionalidad, donde basta con mencionarla.
 */
export function resolver(
  config: { instruccion?: string; enlaces?: Enlace[] },
  nodos: Pieza[],
  herramientas: Pieza[],
  opts: { propioId?: string; activadas?: Set<string> | null; transferencias?: Transferencia[]; transferenciaDelNodo?: string } = {}
): Resolucion {
  const texto = String(config?.instruccion ?? '');
  const enlaces = (config?.enlaces ?? []).filter((e) => e && typeof e === 'object');
  const nodoPorId = new Map(nodos.map((n) => [String(n.id), n]));
  const nodoPorNombre = new Map(nodos.map((n) => [normalizar(n.name), n]));
  const herrVivas = herramientas.filter((h) => h?.id && h.enabled !== false);
  const herrPorId = new Map(herrVivas.map((h) => [String(h.id), h]));
  const herrPorNombre = new Map(herrVivas.filter((h) => h.name).map((h) => [normalizar(h.name), h]));
  const enlace = new Map(enlaces.map((e) => [`${e.tipo}|${normalizar(e.nombre)}`, String(e.id ?? '')]));
  const transf = (opts.transferencias ?? []).filter((t) => t && t.id);
  const transfPorNombre = new Map(transf.map((t) => [normalizar(t.name), t]));

  const r: Resolucion = { nodos: [], herramientas: [], noActivadas: [], sistema: [], faltantes: [], transferencias: [], instruccion: '' };
  const vistos = new Set<string>();
  const agregarTransf = (t: Transferencia) => {
    if (!r.transferencias.some((x) => String(x.id) === String(t.id))) r.transferencias.push(t);
  };

  const nodo = (m: string, nombreMencion: string) => {
    const nombre = normalizar(nombreMencion);
    const destino = nodoPorId.get(enlace.get(`nodo|${nombre}`) ?? '') ?? nodoPorNombre.get(nombre);
    if (!destino || String(destino.id) === String(opts.propioId ?? '')) {
      if (!destino) r.faltantes.push(`@${nombreMencion}`);
      return m;
    }
    if (!vistos.has(`n${destino.id}`)) {
      vistos.add(`n${destino.id}`);
      r.nodos.push(destino);
    }
    return '@' + enMencion(destino.name);
  };

  const herramienta = (m: string, palabra: string, nombreT?: string): string => {
    if (nombreT !== undefined) {
      if (esPalabraTransferir(palabra)) {
        const t = transfPorNombre.get(normalizar(nombreT));
        if (!t || t.activa === false) {
          r.faltantes.push(`#${palabra}.${nombreT}` + (!t ? ' (no hay una transferencia con ese nombre)' : ' (la transferencia está desactivada)'));
          return m;
        }
        agregarTransf(t);
        if (!r.sistema.includes('transferir')) r.sistema.push('transferir');
        return `#${palabra}.${enMencion(t.name)}`;
      }
      // Un punto tras otra mención (`#consultar_menu.`) no es parte de ella.
      return herramienta(`#${palabra}`, palabra) + '.' + nombreT;
    }
    const nombre = normalizar(palabra);
    const destino = herrPorId.get(enlace.get(`herramienta|${nombre}`) ?? '') ?? herrPorNombre.get(nombre);
    if (!destino) {
      const sis = SISTEMA[nombre];
      if (sis) {
        if (!r.sistema.includes(sis)) r.sistema.push(sis);
      } else {
        r.faltantes.push(`#${palabra}`);
      }
      return m;
    }
    if (opts.activadas && !opts.activadas.has(String(destino.id))) {
      r.faltantes.push(`#${palabra} (no está en la Funcionalidad del nodo)`);
      if (!r.noActivadas.some((x) => x.id === destino.id)) r.noActivadas.push(destino);
      return m;
    }
    if (!vistos.has(`h${destino.id}`)) {
      vistos.add(`h${destino.id}`);
      r.herramientas.push(destino);
    }
    return '#' + enMencion(destino.name);
  };

  r.instruccion = texto
    .replace(MENCION_NODO, (m, n) => nodo(m, n))
    .replace(MENCION_HERRAMIENTA, (m, p, n) => herramienta(m, p, n));
  const propia = transf.find((t) => String(t.id) === String(opts.transferenciaDelNodo ?? ''));
  if (propia && propia.activa !== false) agregarTransf(propia);
  return r;
}

/**
 * Los `enlaces` que el editor guarda junto al texto: a qué id apunta cada @ y # que existe. Las de sistema y las
 * transferencias van sin enlace (se casan por nombre). Sin enlace el motor igual las casa por nombre; con él
 * sobreviven a que se renombre la pieza.
 */
export function construirEnlaces(texto: string, nodos: Pieza[], herramientas: Pieza[]): Enlace[] {
  const out: Enlace[] = [];
  const ya = new Set<string>();
  const poner = (tipo: Enlace['tipo'], pieza: Pieza) => {
    const clave = `${tipo}|${normalizar(pieza.name)}`;
    if (ya.has(clave)) return;
    ya.add(clave);
    out.push({ tipo, nombre: String(pieza.name).slice(0, 100), id: String(pieza.id) });
  };
  const porNombreN = new Map(nodos.map((n) => [normalizar(n.name), n]));
  const herr = herramientas.filter((h) => h?.id && h.enabled !== false && h.name);
  const porNombreH = new Map(herr.map((h) => [normalizar(h.name), h]));
  for (const [, n] of texto.matchAll(MENCION_NODO)) {
    const d = porNombreN.get(normalizar(n));
    if (d) poner('nodo', d);
  }
  for (const [, p, t] of texto.matchAll(MENCION_HERRAMIENTA)) {
    if (t !== undefined && esPalabraTransferir(p)) continue;
    const d = porNombreH.get(normalizar(p));
    if (d) poner('herramienta', d);
  }
  return out;
}

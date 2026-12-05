export declare const PALABRA_TRANSFERIR: Record<string, string>;
export declare const SISTEMA: Record<string, string>;
/** Para comparar nombres: sin acentos (y sin lo que no sea ASCII), en minúsculas, y espacios, guiones y _ como uno. */
export declare function normalizar(nombre: unknown): string;
/** Cómo se escribe un nombre tras @ o #: los espacios pasan a _. */
export declare const enMencion: (nombre: unknown) => string;
export declare const palabraTransferir: (idioma?: string) => string;
export declare const mencionDeTransferencia: (nombre: string, idioma?: string) => string;
export interface Pieza {
    id: string;
    name: string;
    [k: string]: any;
}
export interface Transferencia {
    id: string;
    name: string;
    activa?: boolean;
    [k: string]: any;
}
export interface Enlace {
    tipo: 'nodo' | 'herramienta';
    nombre: string;
    id: string;
}
export interface Resolucion {
    nodos: Pieza[];
    herramientas: Pieza[];
    noActivadas: Pieza[];
    sistema: string[];
    faltantes: string[];
    transferencias: Transferencia[];
    instruccion: string;
}
/**
 * Qué menciona el texto de un prompt. `activadas` son los ids de la Funcionalidad del nodo (`toolIds` +
 * `scriptIds`); `null` = un nodo de antes de la Funcionalidad, donde basta con mencionarla.
 */
export declare function resolver(config: {
    instruccion?: string;
    enlaces?: Enlace[];
}, nodos: Pieza[], herramientas: Pieza[], opts?: {
    propioId?: string;
    activadas?: Set<string> | null;
    transferencias?: Transferencia[];
    transferenciaDelNodo?: string;
}): Resolucion;
/**
 * Los `enlaces` que el editor guarda junto al texto: a qué id apunta cada @ y # que existe. Las de sistema y las
 * transferencias van sin enlace (se casan por nombre). Sin enlace el motor igual las casa por nombre; con él
 * sobreviven a que se renombre la pieza.
 */
export declare function construirEnlaces(texto: string, nodos: Pieza[], herramientas: Pieza[]): Enlace[];

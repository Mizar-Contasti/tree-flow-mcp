export declare const DETAIL_HINT = "Detalle completo de una pieza: treeflow_get_detail(tree_id, tipo, ref).";
/** Texto en una sola línea, recortado a `max` caracteres. */
export declare function clip(value: unknown, max?: number): string;
export interface CanvasNames {
    leaves: Map<string, string>;
    templates: Map<string, string>;
}
export declare function canvasNames(branches: any[], templates?: any[]): CanvasNames;
/** Una hoja en una línea: qué es, qué dice, qué escucha y a dónde va. */
export declare function leafLine(leaf: any, names: CanvasNames): string;
export declare function branchLine(branch: any, names?: CanvasNames): string;
export declare function branchOutline(branch: any, names: CanvasNames): string;
/** Lista de ramas sin sus hojas (las hojas sólo se cuentan). */
export declare function branchesSummary(branches: any[]): string;
export declare function intentLine(intent: any): string;
export declare function intentsSummary(intents: any[]): string;
export declare function entityLine(entity: any): string;
export declare function entitiesSummary(entities: any[]): string;
export declare function templateLine(template: any): string;
export declare function templatesSummary(templates: any[]): string;
export declare function treeHeader(tree: any, showEnvironment?: boolean): string;
export declare const SECTIONS: readonly ["canvas", "ramas", "intenciones", "entidades", "plantillas"];
export type Section = (typeof SECTIONS)[number];
export declare const DEFAULT_SECTIONS: Section[];
/**
 * El bot por secciones. canvas = ramas con una línea por hoja; ramas = sólo las ramas. Lo que
 * no se pide se cuenta al final, para que el modelo sepa que existe y cómo pedirlo.
 */
export declare function treeOutline(data: {
    tree: any;
    branches: any[];
    intents: any[];
    entities: any[];
    templates: any[];
}, sections?: Section[], branchFilter?: string): string;
export declare const toolLine: (t: any) => string;
export declare const scriptLine: (s: any) => string;
/** Línea del script y, si el backend lo guardó apagado por un error de sintaxis, el aviso con línea y mensaje. */
export declare function scriptGuardado(s: any): string;
export declare function fertilizersSummary(config: any): string;
/** `match_detail` de Treeflow (backend/core/detector/detalle_coincidencia.py): por qué casó la intención y, si empató,
 * por qué ganó. Un Treeflow que no lo manda no añade nada. */
export declare function matchWhy(d: any): string[];
/** Un turno simulado: qué contestó el bot, por qué, dónde quedó y cómo seguir. */
export declare function simulationSummary(r: any, leafNames?: Map<string, string>): string;
/** Una prueba en una línea: lo que se mandó, qué intención ganó, dónde quedó y qué dijo. */
export declare function testLine(message: string, r: any): string;
export declare function conversationsList(convs: any[]): string;
export declare function conversationSummary(conv: any): string;
export declare function suiteLine(suite: any): string;
/** Totales y sólo lo que falló: lo que pasó no hace falta leerlo. */
export declare function testRunSummary(run: any): string;
/** Campos de primer nivel que cambiaron entre `before` y `after`. */
export declare function changedFields(changes: any): string[];
export declare function changeLine(entry: any): string;
export declare function changeHistorySummary(entries: any[]): string;
export declare function trainingLine(item: any): string;
export declare function trainingHistorySummary(page: any): string;
export declare function toolLogLine(log: any): string;
export declare function toolLogsSummary(page: any): string;
/** Quita lo que no sirve para entender ni para editar: fechas, IDs de contexto y nulos. */
export declare function withoutNoise<T extends Record<string, any>>(obj: T): Partial<T>;

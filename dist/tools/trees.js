import { maskSecrets } from '../client/treeflowClient.js';
import { DEFAULT_SECTIONS, SECTIONS, treeHeader, treeOutline, withoutNoise } from './resumen.js';
import { asignarIa } from './generative.js';
import { ok } from './util.js';
export function registerTreeTools(client) {
    return [
        {
            name: 'treeflow_list_trees',
            description: 'Lista los bots (árboles) del espacio de trabajo: nombre, ID, propósito, idioma y modo NLP.',
            inputSchema: {
                type: 'object',
                properties: {},
            },
            handler: async () => {
                const trees = await client.listTrees();
                // Con ambientes, cada bot sale tres veces (Dev, QA y Prod): se dice cuál es cuál.
                const agents = trees.map((t) => t.agente_id).filter(Boolean);
                const withEnvs = new Set(agents).size < agents.length;
                return ok([`Bots (${trees.length}):`, ...trees.map((t) => `- ${treeHeader(t, withEnvs)}`)].join('\n'));
            },
        },
        {
            name: 'treeflow_get_tree',
            description: 'Configuración de un bot: propósito, idiomas, modo NLP, umbrales y orden de detección. Los canales sólo se ' +
                'nombran; su configuración está en treeflow_list_integrations.',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string', description: 'ID único del bot/árbol (UUID)' },
                },
                required: ['tree_id'],
            },
            handler: async (args) => {
                const { injertos, ...tree } = await client.getTree(args.tree_id);
                const canales = Object.entries(injertos ?? {}).map(([k, v]) => `${k}${v === true || v?.enabled ? '' : ' (inactivo)'}`);
                return ok({ ...maskSecrets(withoutNoise(tree)), canales });
            },
        },
        {
            name: 'treeflow_get_tree_data',
            description: 'Lee el bot por secciones, en resumen (una línea por pieza, con su ID). canvas: cada rama con sus hojas ' +
                '(qué dicen, qué escuchan, a dónde van); ramas: sólo las ramas; intenciones, entidades, plantillas. ' +
                'Por defecto canvas e intenciones. rama limita el canvas a una. El detalle de una pieza: treeflow_get_detail.',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string', description: 'ID o nombre del bot' },
                    secciones: { type: 'array', items: { type: 'string', enum: [...SECTIONS] } },
                    rama: { type: 'string', description: 'ID o nombre de una rama' },
                },
                required: ['tree_id'],
            },
            handler: async (args) => ok(treeOutline(await client.getTreeData(args.tree_id), args.secciones?.length ? args.secciones : DEFAULT_SECTIONS, args.rama)),
        },
        {
            name: 'treeflow_create_tree',
            description: 'Crea un nuevo bot (árbol) en el espacio de trabajo de Treeflow. En una instancia nace en sus tres ambientes (Dev, QA, Prod) y devuelve el Dev. Si el plan llegó a su tope de bots, responde 400/403 con el motivo. ' +
                'engine "savia" crea un bot GENERATIVO (no cambia después): nace con el flujo, los prompts y los ejemplos del rubro; ponle credential de IA para que converse. Guía: treeflow_guide("generativo").',
            inputSchema: {
                type: 'object',
                properties: {
                    name: { type: 'string', description: 'Nombre descriptivo del bot' },
                    description: { type: 'string', description: 'Descripción de las funciones del bot' },
                    purpose: { type: 'string', description: 'Giro o propósito (hotel, restaurante, inmobiliaria, clinica_spa, rrhh, general)' },
                    primary_language: { type: 'string', description: 'Idioma principal (es, en, pt, fr, it, de). Por defecto: es' },
                    engine: { type: 'string', enum: ['clasico', 'savia'], description: 'clasico (por defecto, determinista) o savia (generativo)' },
                    credential: { type: 'string', description: 'Sólo savia: credencial de IA del workspace (ID o nombre)' },
                    model: { type: 'string', description: 'Sólo savia: modelo de la credencial (treeflow_list_models)' },
                },
                required: ['name'],
            },
            handler: async (args) => {
                const { credential, model, ...data } = args;
                if ((credential || model) && data.engine !== 'savia')
                    throw new Error('credential y model sólo valen con engine "savia".');
                let tree = await client.createTree(data);
                if (credential || model) {
                    try {
                        tree = await asignarIa(client, tree.tree_id, credential, model);
                    }
                    catch (e) {
                        const detail = e?.response?.data?.detail ?? e?.message ?? e;
                        return ok(`Bot creado: ${treeHeader(tree)}\nPero no se asignó la IA (${typeof detail === 'object' ? JSON.stringify(detail) : detail}): treeflow_set_generative_ai.`);
                    }
                }
                return ok(`Bot creado: ${treeHeader(tree)}`);
            },
        },
        {
            name: 'treeflow_update_tree',
            description: 'Actualiza la configuración, modos de NLP, umbrales de confianza (ML/difuso), análisis de sentimiento o propósito de un bot.',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string', description: 'ID del bot/árbol' },
                    name: { type: 'string', description: 'Nuevo nombre' },
                    description: { type: 'string', description: 'Nueva descripción' },
                    purpose: { type: 'string', description: 'Nuevo propósito' },
                    webhook_url: { type: 'string', description: 'URL de webhook principal' },
                    nlp_mode: { type: 'string', enum: ['basic', 'pro'], description: 'basic, o pro (entidades con spaCy: sólo plan Enterprise; en otro plan responde 403)' },
                    sentiment_analysis_enabled: { type: 'boolean', description: 'Activar análisis de sentimiento en mensajes' },
                    ml_confidence_threshold: { type: 'number', description: 'Umbral de confianza para ML (0.0 a 1.0)' },
                    fuzzy_confidence_threshold: { type: 'number', description: 'Umbral de coincidencia difusa (0.0 a 1.0)' },
                    mode: { type: 'string', description: 'Modo de operación: expert, beginner, test' },
                    condicionales: { type: 'boolean', description: '«Agregar condicionales»: el editor ofrece las condiciones en Respuesta y Transición. Las reglas ya guardadas funcionan igual apagado' },
                },
                required: ['tree_id'],
            },
            handler: async (args) => {
                const { tree_id, ...data } = args;
                const result = await client.updateTree(tree_id, data);
                return ok(`Bot actualizado (${Object.keys(data).join(', ') || 'sin cambios'}): ${treeHeader(result)}`);
            },
        },
    ];
}
//# sourceMappingURL=trees.js.map
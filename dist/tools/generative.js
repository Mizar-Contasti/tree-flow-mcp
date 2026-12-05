import { construirEnlaces, enMencion, resolver } from '../menciones.js';
import { clip } from './resumen.js';
import { ok } from './util.js';
// Treeflow Generativo (Tree.engine = "savia"): bots cuyos nodos son `playbook` con un prompt (sección «Prompts»)
// que menciona @Nodo, #herramienta y #transferir.Nombre. Backend: api/savia.py, core/savia/. Las descripciones son
// escuetas a propósito (docs/plan-eficiencia-tokens.md): la sintaxis completa está en treeflow_guide("generativo").
const MAX_PROMPT = 8000; // services/design/leaf_service.MAX_INSTRUCCION
/** Lee de una vez todo lo que hace falta para razonar sobre un bot generativo. */
export async function leerBot(client, treeId) {
    const [tree, branches, prompts, fert, transfers, sql] = await Promise.all([
        client.getTree(treeId),
        client.listBranches(treeId),
        client.listPrompts(treeId).catch(() => []),
        client.listFertilizers(treeId).catch(() => ({})),
        client.listTransfers(treeId).catch(() => []),
        client.getSql(treeId).catch(() => ({ conexiones: [], consultas: [] })),
    ]);
    return {
        tree,
        branches: branches ?? [],
        prompts: prompts ?? [],
        http: fert?.additionalFertilizers ?? fert?.additional_tools ?? [],
        scripts: fert?.scripts ?? fert?.custom_scripts ?? [],
        sql: sql?.consultas ?? [],
        transfers: transfers ?? [],
    };
}
const soloGenerativo = (tree) => {
    if (tree?.engine !== 'savia')
        throw new Error(`"${tree?.name}" no es un bot generativo (engine ${tree?.engine ?? 'clasico'}): el motor se elige al crearlo y no cambia.`);
};
/** Los nodos generativos del bot, con su rama. */
const nodosDe = (bot) => bot.branches.flatMap((b) => (b.leaves ?? []).filter((l) => l.type === 'playbook').map((l) => ({ ...l, _rama: b })));
const piezas = (bot) => [...bot.http, ...bot.scripts, ...bot.sql].filter((p) => p?.id);
const comoTransferencias = (bot) => bot.transfers.map((t) => ({ id: t.config_id ?? t.id, name: t.name, activa: t.is_active !== false, description: t.description }));
/** Por ID o por nombre (sin distinguir mayúsculas). Un nombre repetido es un error: hay que usar el ID. */
function buscar(items, ref, que, idKey = 'id', nameKey = 'name') {
    const wanted = String(ref).trim().toLowerCase();
    const byId = items.find((x) => String(x[idKey]) === String(ref));
    if (byId)
        return byId;
    const byName = items.filter((x) => String(x[nameKey] ?? '').trim().toLowerCase() === wanted);
    if (byName.length === 1)
        return byName[0];
    if (byName.length > 1)
        throw new Error(`"${ref}" es el nombre de ${byName.length} ${que}: usa el ID.`);
    throw new Error(`No existe ${que} "${ref}". Hay: ${items.map((x) => x[nameKey]).join(', ') || 'ninguno'}.`);
}
/** Id y tipo de funcionalidad de una pieza: scripts van en scriptIds; APIs y consultas SQL, en toolIds. */
const campoDe = (bot, id) => (bot.scripts.some((s) => s.id === id) ? 'scriptIds' : 'toolIds');
// ── Informe de un nodo ───────────────────────────────────────────────────────
const esRequerida = (v) => ('required' in v ? Boolean(v.required) : v.fallbackValue === undefined || v.fallbackValue === null || v.fallbackValue === '');
const tipoDe = (v) => (['texto', 'numero', 'fecha', 'email', 'telefono', 'codigo', 'lista'].includes(String(v.tipo ?? '').toLowerCase()) ? String(v.tipo).toLowerCase() : v.type === 'number' ? 'numero' : 'texto');
const firma = (h) => `${h.name}(${(h.inputVariables ?? []).map((v) => `${v.name}${esRequerida(v) ? '*' : ''}${tipoDe(v) !== 'texto' ? `:${tipoDe(v)}` : ''}`).join(', ')})`;
/** El texto y los enlaces que usa el nodo: los de su prompt o, si no tiene, los suyos (nodos de antes). */
function textoDelNodo(bot, config) {
    const prompt = config?.promptId ? bot.prompts.find((p) => String(p.id) === String(config.promptId)) : undefined;
    if (prompt)
        return { texto: prompt.texto ?? '', enlaces: prompt.enlaces ?? [], prompt };
    return { texto: config?.instruccion ?? '', enlaces: config?.enlaces ?? [], huerfano: Boolean(config?.promptId) };
}
const activadasDe = (config) => 'toolIds' in (config ?? {}) || 'scriptIds' in (config ?? {})
    ? new Set([...(config.toolIds ?? []), ...(config.scriptIds ?? [])].map(String))
    : null;
/** Lo que un nodo ofrece al modelo y lo que le sale en rojo, calculado con las mismas reglas que el motor. */
export function informeDeNodo(bot, leaf) {
    const config = leaf.config ?? {};
    const { texto, enlaces, prompt, huerfano } = textoDelNodo(bot, config);
    const todos = piezas(bot);
    const nodos = nodosDe(bot).map((n) => ({ id: n.id, name: n.name }));
    const transferencias = comoTransferencias(bot);
    const activadas = activadasDe(config);
    const r = resolver({ instruccion: texto, enlaces }, nodos, todos, {
        propioId: leaf.id, activadas, transferencias, transferenciaDelNodo: config.transferConfigId,
    });
    const nombradas = resolver({ instruccion: texto, enlaces }, nodos, todos, { propioId: leaf.id, activadas, transferencias });
    const problemas = [];
    const lineas = [];
    const etiqueta = prompt ? `prompt "${prompt.nombre}" [${prompt.id}]` : config.instruccion ? 'instrucción propia (sin prompt)' : 'SIN PROMPT';
    lineas.push(`Nodo "${leaf.name}" [${leaf.id}]${leaf.is_start ? ' (inicio)' : ''} · ${etiqueta} · ${texto.length} caracteres`);
    if (huerfano)
        problemas.push(`${leaf.name}: su promptId ${config.promptId} no existe (¿se borró?): asígnale otro.`);
    else if (!prompt && !config.instruccion)
        problemas.push(`${leaf.name}: no tiene prompt; el modelo atiende «con amabilidad» sin más.`);
    if (r.nodos.length)
        lineas.push(`  pasa a: ${r.nodos.map((n) => `@${enMencion(n.name)}`).join(', ')}`);
    if (r.herramientas.length)
        lineas.push(`  herramientas: ${r.herramientas.map(firma).join(', ')}`);
    if (r.sistema.length)
        lineas.push(`  de sistema: ${r.sistema.map((s) => `#${s}`).join(', ')}`);
    const transf = r.transferencias.map((t) => `${t.name} (${nombradas.transferencias.some((x) => x.id === t.id) ? 'en el prompt' : 'Funcionalidad'})`);
    if (transf.length)
        lineas.push(`  transferencias activas: ${transf.join(', ')}`);
    // En rojo, tal cual lo pinta la interfaz; si la pieza existe pero está apagada se dice (el backend sólo dice «no existe»).
    const apagadas = new Set(todos.filter((p) => p.enabled === false).map((p) => p.name));
    const rojo = r.faltantes.map((f) => (apagadas.has(f.replace(/^#/, '').split(' ')[0]) ? `${f} (existe pero está desactivada: enabled false)` : f));
    if (rojo.length) {
        lineas.push(`  EN ROJO (no se ofrecen): ${rojo.join('; ')}`);
        problemas.push(`${leaf.name}: en rojo ${rojo.join('; ')}`);
    }
    // Activadas en la Funcionalidad que el prompt no menciona: el modelo no las ve.
    if (activadas) {
        const usadas = new Set(r.herramientas.map((h) => String(h.id)));
        const sinMencionar = [...activadas].filter((id) => !usadas.has(id));
        if (sinMencionar.length) {
            const nombres = sinMencionar.map((id) => todos.find((p) => String(p.id) === id)?.name ?? `${id} (ya no existe)`);
            lineas.push(`  activadas sin mencionar (el modelo no las ve): ${nombres.join(', ')}`);
            problemas.push(`${leaf.name}: activadas sin mencionar en el prompt: ${nombres.join(', ')}`);
        }
    }
    const propia = config.transferConfigId ? transferencias.find((t) => String(t.id) === String(config.transferConfigId)) : undefined;
    if (config.transferConfigId && (!propia || propia.activa === false)) {
        problemas.push(`${leaf.name}: la transferencia de su Funcionalidad ${propia ? 'está desactivada' : 'ya no existe'}.`);
        lineas.push(`  transferencia de la Funcionalidad: ${propia ? `${propia.name} (desactivada)` : 'no existe'}`);
    }
    return { linea: lineas, problemas, nodosMencionados: r.nodos.map((n) => String(n.id)) };
}
export function diagnosticoTexto(bot, credencial) {
    const { tree } = bot;
    const nodos = nodosDe(bot);
    const problemas = [];
    const cab = [`Bot generativo "${tree.name}" [${tree.tree_id}]`];
    if (!tree.savia_credential_id) {
        cab.push('SIN credencial de IA');
        problemas.push('el bot no tiene credencial de IA: contesta siempre «sin credencial». treeflow_set_generative_ai.');
    }
    else if (credencial === null) {
        cab.push('credencial inexistente');
        problemas.push('la credencial asignada ya no existe en el workspace.');
    }
    else {
        cab.push(`credencial ${credencial?.name ?? tree.savia_credential_id}${credencial ? ` (${credencial.provider_type})` : ''}`);
    }
    cab.push(`modelo ${tree.savia_model || 'por defecto del proveedor'}`);
    const salida = [cab.join(' · '), `${nodos.length} nodos · ${bot.prompts.length} prompts · ${bot.http.length} APIs · ${bot.scripts.length} scripts · ${bot.sql.length} consultas SQL · ${bot.transfers.length} transferencias`];
    const mencionados = new Set();
    const informes = nodos.map((n) => ({ n, i: informeDeNodo(bot, n) }));
    for (const { i } of informes)
        i.nodosMencionados.forEach((id) => mencionados.add(id));
    for (const { n, i } of informes) {
        salida.push(...i.linea);
        problemas.push(...i.problemas);
        const inicio = n.is_start || n._rama.start_leaf_id === n.id;
        if (!inicio && !mencionados.has(String(n.id))) {
            salida.push(`  nadie pasa a este nodo (ningún prompt lo menciona con @${enMencion(n.name)})`);
            problemas.push(`${n.name}: inalcanzable, ningún otro nodo lo menciona.`);
        }
    }
    if (!nodos.length)
        problemas.push('el bot no tiene nodos generativos (type playbook).');
    const usados = new Set(nodos.map((n) => String(n.config?.promptId)));
    const sueltos = bot.prompts.filter((p) => !usados.has(String(p.id)));
    if (sueltos.length)
        salida.push(`Prompts que ningún nodo usa: ${sueltos.map((p) => p.nombre).join(', ')}`);
    salida.push(problemas.length ? `Problemas (${problemas.length}):\n${problemas.map((p) => `- ${p}`).join('\n')}` : 'Sin problemas: todo lo mencionado existe y está activado.');
    return salida.join('\n');
}
// ── La depuración de un turno (también la usa treeflow_simulate_message) ─────
/** Lo que el motor generativo dejó en `debug_llm`: camino, herramientas con argumentos y resultados, tokens y motivo. */
export function depuracionGenerativa(d, opts = {}) {
    if (!d || typeof d !== 'object')
        return [];
    const out = [];
    const t = d.tokens ?? opts.consumo ?? {};
    const tokens = t.entrada !== undefined || t.salida !== undefined ? ` · tokens ${t.entrada ?? 0} entrada / ${t.salida ?? 0} salida${t.cache ? ` / ${t.cache} caché` : ''}` : '';
    out.push(`IA: ${d.proveedor ?? '-'} ${d.modelo ?? ''} · ${d.llamadas_llm ?? d.pasos?.length ?? 0} llamadas${tokens}${d.ms_total ? ` · ${d.ms_total} ms` : ''} · fin: ${d.motivo_fin ?? '?'}`.replace(/\s+/g, ' '));
    if (d.nodo_inicial || d.nodo_final) {
        const camino = (d.camino ?? []).map((c) => c.name).join(' › ');
        out.push(`nodo: ${d.nodo_inicial?.name ?? '?'} → ${d.nodo_final?.name ?? '?'}${camino && (d.camino?.length ?? 0) > 1 ? ` (camino: ${camino})` : ''}`);
    }
    if (d.herramientas_ofrecidas?.length)
        out.push(`ofrecidas al modelo: ${d.herramientas_ofrecidas.join(', ')}`);
    if (d.faltantes?.length)
        out.push(`EN ROJO (no se ofrecieron): ${d.faltantes.join('; ')}`);
    for (const p of d.pasos ?? []) {
        for (const l of p.llamadas ?? []) {
            out.push(`herramienta (paso ${p.n}, ${p.nodo}): ${l.nombre}(${clip(JSON.stringify(l.argumentos ?? {}), 160)}) → ${clip(l.resultado, 220)}`);
        }
    }
    if (d.error)
        out.push(`error del proveedor: ${clip(JSON.stringify(d.error), 240)}`);
    if (d.motivo_fin === 'sin_credencial')
        out.push('el bot no tiene credencial de IA válida: treeflow_set_generative_ai.');
    if (opts.verPrompt && d.prompt_sistema)
        out.push(`prompt de sistema del nodo final:\n${d.prompt_sistema}`);
    return out;
}
// ── Credenciales ─────────────────────────────────────────────────────────────
export async function credencialPorRef(client, ref) {
    const lista = await client.listCredentials();
    return buscar(lista, ref, 'credenciales', 'credential_id');
}
/** Para treeflow_create_tree: la credencial y el modelo de un bot recién creado. */
export async function asignarIa(client, treeId, credential, model) {
    const data = {};
    if (credential !== undefined)
        data.savia_credential_id = credential === '' ? '' : (await credencialPorRef(client, credential)).credential_id;
    if (model !== undefined)
        data.savia_model = model;
    return client.updateTree(treeId, data);
}
// ── Herramientas ─────────────────────────────────────────────────────────────
const REF = 'ID o nombre';
export function registerGenerativeTools(client) {
    return [
        {
            name: 'treeflow_save_credential',
            description: 'Crea (sin credential_id) o modifica una credencial de IA del workspace (anthropic, openai, gemini, groq, ' +
                'openrouter, cerebras, xai, mistral, ollama). Sólo el admin escribe. La clave no vuelve (***). Luego asígnala al ' +
                'bot con treeflow_set_generative_ai.',
            inputSchema: {
                type: 'object',
                properties: {
                    credential_id: { type: 'string', description: `Para modificar (${REF})` },
                    name: { type: 'string', description: 'Obligatorio al crear' },
                    provider_type: { type: 'string', description: 'Obligatorio al crear: anthropic, openai, gemini, groq…' },
                    api_key: { type: 'string' },
                    base_url: { type: 'string', description: 'Sólo proveedores propios o locales; cambiarla exige mandar api_key' },
                },
            },
            handler: async (a) => {
                const config = {};
                if (a.api_key !== undefined)
                    config.apiKey = a.api_key;
                if (a.base_url !== undefined)
                    config.baseUrl = a.base_url;
                const body = {};
                if (a.name)
                    body.name = a.name;
                if (a.provider_type)
                    body.provider_type = a.provider_type;
                if (Object.keys(config).length)
                    body.config = config;
                if (!a.credential_id) {
                    if (!a.name || !a.provider_type || !a.api_key)
                        throw new Error('Para crear una credencial hacen falta name, provider_type y api_key (para modificar una, manda credential_id).');
                    const c = await client.saveCredential(undefined, body);
                    return ok(`Credencial creada: ${c.name} (${c.provider_type}) [${c.credential_id}]`);
                }
                const actual = await credencialPorRef(client, a.credential_id);
                const c = await client.saveCredential(actual.credential_id, body);
                return ok(`Credencial actualizada: ${c.name} (${c.provider_type}) [${c.credential_id}]`);
            },
        },
        {
            name: 'treeflow_list_models',
            description: 'Los modelos de chat que una credencial de IA guardada ve en su proveedor (los recomendados primero). Para ' +
                'elegir model en treeflow_set_generative_ai. Con una credencial de prueba (fake_key) no hay lista real.',
            inputSchema: {
                type: 'object',
                properties: {
                    credential: { type: 'string', description: `${REF}. Sin ella, la del bot de tree_id` },
                    tree_id: { type: 'string' },
                },
            },
            handler: async (a) => {
                let ref = a.credential;
                if (!ref && a.tree_id)
                    ref = (await client.getTree(a.tree_id)).savia_credential_id;
                if (!ref)
                    throw new Error('Indica credential, o un tree_id cuyo bot ya tenga credencial.');
                const cred = await credencialPorRef(client, ref);
                const r = await client.listModels(cred.credential_id, cred.provider_type);
                if (r.error)
                    return ok(`${cred.name} (${cred.provider_type}): el proveedor no dio la lista (${r.codigo_http ?? '?'}): ${r.error}`);
                const ids = (r.modelos ?? []).map((m) => m.id ?? m);
                return ok(`${cred.name} (${cred.provider_type}) · por defecto ${r.por_defecto ?? '?'} · ${ids.length} modelos:\n${ids.slice(0, 60).join(', ')}${ids.length > 60 ? ` y ${ids.length - 60} más` : ''}`);
            },
        },
        {
            name: 'treeflow_set_generative_ai',
            description: 'Asigna o cambia la credencial de IA y el modelo de un bot generativo (credential "" la quita; model "" vuelve ' +
                'al del proveedor). Sin credencial el bot sólo contesta «sin credencial». Modelos: treeflow_list_models.',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string' },
                    credential: { type: 'string', description: REF },
                    model: { type: 'string' },
                },
                required: ['tree_id'],
            },
            handler: async (a) => {
                if (a.credential === undefined && a.model === undefined)
                    throw new Error('Manda credential, model o los dos.');
                const t = await asignarIa(client, a.tree_id, a.credential, a.model);
                return ok(`IA del bot "${t.name}": credencial ${t.savia_credential_id ?? 'ninguna'} · modelo ${t.savia_model || 'por defecto'}`);
            },
        },
        {
            name: 'treeflow_list_prompts',
            description: 'Los prompts del bot generativo, uno por línea: qué nodos lo usan y, si algo se menciona y no existe, lo que ' +
                'saldría en rojo. Con prompt devuelve el texto completo de ese. Para editar: treeflow_save_prompt.',
            inputSchema: {
                type: 'object',
                properties: { tree_id: { type: 'string' }, prompt: { type: 'string', description: `Un prompt completo (${REF})` } },
                required: ['tree_id'],
            },
            handler: async (a) => {
                const bot = await leerBot(client, a.tree_id);
                const nodos = nodosDe(bot).map((n) => ({ id: n.id, name: n.name }));
                const revisar = (p) => resolver({ instruccion: p.texto, enlaces: p.enlaces }, nodos, piezas(bot), { transferencias: comoTransferencias(bot) }).faltantes;
                if (a.prompt) {
                    const p = buscar(bot.prompts, a.prompt, 'prompts', 'id', 'nombre');
                    const rojo = revisar(p);
                    return ok([
                        `Prompt "${p.nombre}" [${p.id}] · usado por: ${(p.usado_por ?? []).map((u) => u.name).join(', ') || 'nadie'}`,
                        rojo.length ? `EN ROJO: ${rojo.join('; ')}` : 'Todo lo que menciona existe.',
                        p.texto,
                    ].join('\n'));
                }
                return ok([
                    `Prompts (${bot.prompts.length}):`,
                    ...bot.prompts.map((p) => {
                        const rojo = revisar(p);
                        return `- "${p.nombre}" [${p.id}] · usado por: ${(p.usado_por ?? []).map((u) => u.name).join(', ') || 'nadie'} · ${(p.texto ?? '').length} car.${rojo.length ? ` · EN ROJO: ${rojo.join('; ')}` : ''} · "${clip(p.texto, 90)}"`;
                    }),
                ].join('\n'));
            },
        },
        {
            name: 'treeflow_save_prompt',
            description: 'Crea (sin prompt_id) o modifica un prompt de un bot generativo: lo que dice un nodo. Menciona con @Nodo (pasar a ' +
                'otro nodo), #herramienta (una API, script o consulta SQL), #transferir.Nombre, #terminar, #guardar y #opciones; los ' +
                'espacios van como _. Guarda los enlaces solo y avisa de lo que no existe o no está activado en un nodo que lo ' +
                'usa. Al modificar manda sólo lo que cambia; reemplazar edita el texto sin reenviarlo. Máx. 8000 caracteres. ' +
                'Sintaxis y flujo: treeflow_guide("generativo").',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string' },
                    prompt_id: { type: 'string', description: `Para modificar (${REF}). Sin él se crea uno` },
                    nombre: { type: 'string', description: 'Obligatorio al crear (máx. 100)' },
                    texto: { type: 'string', description: 'El prompt completo; sustituye al anterior' },
                    reemplazar: {
                        type: 'array',
                        description: 'Cambios sobre el texto guardado, en orden',
                        items: { type: 'object', properties: { de: { type: 'string' }, a: { type: 'string' } }, required: ['de', 'a'] },
                    },
                },
                required: ['tree_id'],
            },
            handler: async (a) => {
                const bot = await leerBot(client, a.tree_id);
                const actual = a.prompt_id ? buscar(bot.prompts, a.prompt_id, 'prompts', 'id', 'nombre') : undefined;
                if (!actual && !a.nombre)
                    throw new Error('Para crear un prompt hace falta nombre (para modificar uno, manda prompt_id).');
                let texto = a.texto;
                if (a.reemplazar?.length) {
                    let cur = texto ?? actual?.texto ?? '';
                    for (const { de, a: por } of a.reemplazar) {
                        if (!cur.includes(de))
                            throw new Error(`No encuentro «${clip(de, 60)}» en el texto del prompt.`);
                        cur = cur.split(de).join(por);
                    }
                    texto = cur;
                }
                if (texto !== undefined && texto.length > MAX_PROMPT)
                    throw new Error(`El prompt pasa de ${MAX_PROMPT} caracteres (${texto.length}): divídelo en dos nodos.`);
                const todos = piezas(bot);
                const nodos = nodosDe(bot).map((n) => ({ id: n.id, name: n.name }));
                const body = {};
                if (a.nombre)
                    body.nombre = a.nombre;
                if (texto !== undefined) {
                    body.texto = texto;
                    body.enlaces = construirEnlaces(texto, nodos, todos);
                }
                const p = actual ? await client.updatePrompt(actual.id, body) : await client.createPrompt(a.tree_id, { texto: '', ...body });
                const lineas = [`Prompt ${actual ? 'actualizado' : 'creado'}: "${p.nombre}" [${p.id}] · ${(p.texto ?? '').length} caracteres · usado por: ${(p.usado_por ?? []).map((u) => u.name).join(', ') || 'nadie todavía'}`];
                // Avisos: lo que no existe, y lo que existe pero un nodo que usa este prompt no tiene activado.
                const r = resolver({ instruccion: p.texto, enlaces: p.enlaces }, nodos, todos, { transferencias: comoTransferencias(bot) });
                if (r.faltantes.length)
                    lineas.push(`AVISO, saldría en rojo: ${r.faltantes.join('; ')}`);
                for (const u of p.usado_por ?? []) {
                    const leaf = nodosDe(bot).find((n) => n.id === u.id);
                    const act = activadasDe(leaf?.config);
                    const sin = act ? r.herramientas.filter((h) => !act.has(String(h.id))).map((h) => h.name) : [];
                    if (sin.length)
                        lineas.push(`AVISO, el nodo "${u.name}" no tiene activado ${sin.map((s) => `#${s}`).join(', ')}: treeflow_save_generative_node(activar_mencionadas).`);
                }
                if (!r.faltantes.length && lineas.length === 1)
                    lineas.push('Todo lo que menciona existe.');
                return ok(lineas.join('\n'));
            },
        },
        {
            name: 'treeflow_save_generative_node',
            description: 'Crea (sin node_id) o modifica un nodo generativo (playbook) y su Funcionalidad: qué prompt dice, qué APIs, ' +
                'scripts y consultas SQL tiene activados (sólo esas ve el modelo, además de mencionarlas en el prompt) y su ' +
                'transferencia. activar_mencionadas activa de golpe lo que el prompt menciona. Al modificar manda sólo lo que ' +
                'cambia. Borrar: treeflow_delete tipo leaf.',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string' },
                    node_id: { type: 'string', description: `Para modificar (${REF})` },
                    rama: { type: 'string', description: `Al crear: ${REF} de la rama (default: la del bot)` },
                    name: { type: 'string', description: 'Obligatorio al crear' },
                    prompt: { type: 'string', description: `El prompt que dice este nodo (${REF}); "" lo quita` },
                    activar: { type: 'array', items: { type: 'string' }, description: 'APIs, scripts o consultas SQL a activar (ID o nombre)' },
                    desactivar: { type: 'array', items: { type: 'string' } },
                    activar_mencionadas: { type: 'boolean', description: 'Activa todo lo que el prompt menciona con #' },
                    transferencia: { type: 'string', description: `La transferencia de la Funcionalidad (${REF}); "" la quita. Las que el prompt nombra con #transferir.X se activan solas` },
                    tool_mappings: { type: 'object', description: '{herramienta: {inputs: {entrada: variable_de_sesion}, outputs: {salida: variable_de_sesion}}}' },
                    is_start: { type: 'boolean' },
                    position_x: { type: 'number' },
                    position_y: { type: 'number' },
                },
                required: ['tree_id'],
            },
            handler: async (a) => {
                const bot = await leerBot(client, a.tree_id);
                soloGenerativo(bot.tree);
                const nodos = nodosDe(bot);
                const leaf = a.node_id ? buscar(nodos, a.node_id, 'nodos generativos') : undefined;
                if (!leaf && !a.name)
                    throw new Error('Para crear un nodo hace falta name (para modificar uno, manda node_id).');
                const todos = piezas(bot);
                const config = {};
                let prompt = leaf ? bot.prompts.find((p) => String(p.id) === String(leaf.config?.promptId)) : undefined;
                if (a.prompt !== undefined) {
                    prompt = a.prompt === '' ? undefined : buscar(bot.prompts, a.prompt, 'prompts', 'id', 'nombre');
                    config.promptId = prompt ? prompt.id : null;
                }
                const base = leaf?.config ?? {};
                const ids = new Set([...(base.toolIds ?? []), ...(base.scriptIds ?? [])].map(String));
                const resolverIds = (refs) => refs.map((ref) => String(buscar(todos, ref, 'APIs, scripts o consultas').id));
                if (a.activar_mencionadas) {
                    const r = resolver({ instruccion: prompt?.texto ?? base.instruccion ?? '', enlaces: prompt?.enlaces ?? [] }, [], todos, { propioId: leaf?.id });
                    r.herramientas.forEach((h) => ids.add(String(h.id)));
                }
                for (const id of resolverIds(a.activar ?? []))
                    ids.add(id);
                for (const id of resolverIds(a.desactivar ?? []))
                    ids.delete(id);
                // Toda creación y todo cambio de activación deja las dos listas escritas: sin ellas el motor trata al nodo como uno de antes de la Funcionalidad.
                if (!leaf || a.activar_mencionadas || a.activar || a.desactivar) {
                    config.toolIds = [...ids].filter((id) => campoDe(bot, id) === 'toolIds');
                    config.scriptIds = [...ids].filter((id) => campoDe(bot, id) === 'scriptIds');
                }
                if (a.transferencia !== undefined) {
                    config.transferConfigId = a.transferencia === '' ? null : buscar(comoTransferencias(bot), a.transferencia, 'transferencias').id;
                }
                if (a.tool_mappings) {
                    config.toolMappings = Object.fromEntries(Object.entries(a.tool_mappings).map(([ref, v]) => [String(buscar(todos, ref, 'APIs o scripts').id), v]));
                }
                let guardado;
                if (leaf) {
                    guardado = await client.updateLeaf(leaf.id, { name: a.name, config, is_start: a.is_start, position_x: a.position_x, position_y: a.position_y }, { branchId: leaf.branch_id });
                }
                else {
                    const rama = a.rama ? buscar(bot.branches, a.rama, 'ramas') : bot.branches.find((b) => b.is_default) ?? bot.branches[0];
                    if (!rama)
                        throw new Error('El bot no tiene ramas.');
                    const n = (rama.leaves ?? []).length;
                    for (const k of Object.keys(config))
                        if (config[k] === null)
                            delete config[k];
                    guardado = await client.createLeaf(rama.id, {
                        name: a.name, type: 'playbook', config, is_start: a.is_start,
                        position_x: a.position_x ?? 40 + n * 320, position_y: a.position_y ?? 40,
                    });
                }
                // El informe sale del estado nuevo: se vuelve a leer, no se supone.
                const nuevo = await leerBot(client, a.tree_id);
                const hoja = nodosDe(nuevo).find((n) => n.id === guardado.id) ?? guardado;
                return ok(`Nodo ${leaf ? 'actualizado' : 'creado'}:\n${informeDeNodo(nuevo, hoja).linea.join('\n')}`);
            },
        },
        {
            name: 'treeflow_diagnose_generative',
            description: 'Diagnóstico de un bot generativo, leído con las mismas reglas que el motor. Por nodo: prompt, a qué nodos pasa, ' +
                'herramientas que ofrece (entradas* requeridas), transferencias activas (las del prompt más la de su ' +
                'Funcionalidad), lo EN ROJO (mencionado que no existe o no está activado), lo activado sin mencionar y los ' +
                'nodos inalcanzables. Corre esto antes de conversar.',
            inputSchema: { type: 'object', properties: { tree_id: { type: 'string' } }, required: ['tree_id'] },
            handler: async (a) => {
                const bot = await leerBot(client, a.tree_id);
                soloGenerativo(bot.tree);
                let cred;
                if (bot.tree.savia_credential_id) {
                    cred = await client.listCredentials().then((l) => l.find((c) => String(c.credential_id) === String(bot.tree.savia_credential_id)) ?? null).catch(() => undefined);
                }
                return ok(diagnosticoTexto(bot, cred));
            },
        },
        {
            name: 'treeflow_get_generative_usage',
            description: 'Tokens que gastó un bot generativo en los últimos días: total, por día y las conversaciones que más gastaron (lo que el cliente paga a su proveedor de IA).',
            inputSchema: {
                type: 'object',
                properties: { tree_id: { type: 'string' }, dias: { type: 'integer', description: 'Default 30 (1 a 366)' } },
                required: ['tree_id'],
            },
            handler: async (a) => {
                const u = await client.getGenerativeUsage(a.tree_id, a.dias ?? 30);
                const f = (x) => `${x.turnos} turnos · ${x.llamadas} llamadas · ${x.entrada} entrada / ${x.salida} salida / ${x.cache} caché`;
                return ok([
                    `Consumo de los últimos ${u.dias} días: ${f(u.total)}${u.turnos_con_error ? ` · ${u.turnos_con_error} turnos con error` : ''}`,
                    ...(u.por_dia ?? []).slice(-14).map((d) => `- ${d.dia}: ${f(d)}`),
                    ...((u.por_conversacion ?? []).length ? ['Las que más gastaron:'] : []),
                    ...(u.por_conversacion ?? []).slice(0, 10).map((c) => `- ${c.session_id}: ${f(c)}`),
                ].join('\n'));
            },
        },
    ];
}
//# sourceMappingURL=generative.js.map
import { credencialPorRef } from './generative.js';
import { ok } from './util.js';
// Convertir un bot entre motores: determinista (engine "clasico") ⇄ generativo ("savia"). Siempre crea un bot NUEVO
// con una IA (la credencial que se elija); el original no se toca. Backend: POST /bots/{id}/convertir y
// services/conversion_bot/. El trabajo corre en el servidor; aquí se espera y se resume lo que hay que revisar.
// `cancelando`: se pidió cancelar con el bot ya creado y el servidor aún no detuvo el trabajo (sigue contando como activa).
const ACTIVAS = new Set(['pendiente', 'en_curso', 'cancelando']);
const ESPERA_POR_DEFECTO_S = 240;
const ESPERA_MAXIMA_S = 600;
const tipo = (engine) => (engine === 'savia' ? 'generativo' : 'determinista');
const GRUPOS = {
    secretos: 'Secretos por volver a escribir',
    canales: 'Canales sin conectar',
    menciones: 'Menciones que no resolvieron y se quitaron',
    sin_equivalente: 'Sin equivalente en el otro motor',
    ia: 'Lo que la IA dijo que no pudo convertir',
    limites: 'Recortado por los límites del plan',
    comportamiento: 'Casos que no se comportan igual que el original',
};
/** El estado de una conversión en texto, con lo que falta revisar si ya terminó. */
export function resumenConversion(c) {
    const destino = c.direccion === 'a_savia' ? 'generativo' : 'determinista';
    const lineas = [
        `Conversión ${c.conversion_id} → bot ${destino} «${c.nombre}»: ${c.estado} (${c.progreso ?? 0} %)${c.paso ? ` · ${c.paso}` : ''}`,
    ];
    if (c.llamadas_llm) {
        lineas.push(`IA: ${c.modelo ?? 'modelo por defecto'} · ${c.llamadas_llm} llamadas · tokens ${c.tokens_entrada ?? 0} de entrada, ${c.tokens_salida ?? 0} de salida`);
    }
    if (c.error)
        lineas.push(`Error: ${c.error}`);
    if (c.destino_tree_id)
        lineas.push(`Bot nuevo: ${c.destino_tree_id}`);
    if (c.estado === 'cancelado' && c.destino_tree_id)
        lineas.push('Se canceló con el bot nuevo ya creado: se conserva; revísalo o bórralo.');
    if (c.entrenamiento)
        lineas.push(`Entrenamiento: ${c.entrenamiento.estado}`);
    const v = c.verificacion;
    if (v) {
        if (v.estado === 'hecha') {
            const antes = v.iguales_antes_de_corregir != null && v.iguales_antes_de_corregir !== v.iguales ? ` (antes de corregir: ${v.iguales_antes_de_corregir})` : '';
            lineas.push(`Comportamiento: ${v.iguales} de ${v.casos} casos se comportan igual que el original${antes}`);
            for (const d of (v.diferencias ?? []).slice(0, 10))
                lineas.push(`  - ${d.caso}: esperado ${d.esperado} · obtenido ${d.obtenido}`);
            if ((v.diferencias ?? []).length > 10)
                lineas.push(`  … y ${v.diferencias.length - 10} diferencias más`);
        }
        else if (v.estado === 'sin_verificar' || v.estado === 'omitida') {
            lineas.push(`Comportamiento: ${v.estado === 'omitida' ? 'no se mapeó' : 'sin verificar'}${v.motivo ? ` (${v.motivo})` : ''}`);
        }
        else {
            lineas.push(`Comportamiento: ${v.estado}`);
        }
        if (v.suite_id)
            lineas.push(`Suite con los casos: ${v.suite_id} (treeflow_run_test_suite para volver a correrla tras editar el bot)`);
    }
    const advertencias = c.advertencias ?? [];
    if (advertencias.length) {
        const porTipo = new Map();
        for (const a of advertencias)
            porTipo.set(a.tipo, [...(porTipo.get(a.tipo) ?? []), a.texto]);
        lineas.push('Advertencias:');
        for (const [t, textos] of porTipo)
            lineas.push(`  ${GRUPOS[t] ?? t}:\n${textos.map((x) => `    - ${x}`).join('\n')}`);
    }
    if (c.estado === 'hecho' && c.destino_tree_id) {
        const id = c.destino_tree_id;
        lineas.push('Siguiente (el bot nuevo es un borrador y nace con los canales apagados):');
        if (c.direccion === 'a_savia') {
            lineas.push(`  1. treeflow_diagnose_generative(tree_id "${id}"): nada en rojo ni sin mencionar; si no tiene credencial, treeflow_set_generative_ai.`, `  2. treeflow_simulate_message con los casos principales del bot original y compara las respuestas.`);
        }
        else {
            lineas.push(`  1. treeflow_get_training_status(tree_id "${id}") hasta que termine (o treeflow_trigger_training si no se encoló).`, `  2. treeflow_simulate_message con frases reales: que gane la intención correcta y los flujos pasen de uno a otro.`);
        }
        lineas.push('  3. Vuelve a escribir los secretos de las advertencias (cabeceras, tokens, contraseñas SQL).', '  4. Ambientes y canales: treeflow_publish / treeflow_configure_integration SÓLO si el usuario lo pide.');
    }
    return lineas.join('\n');
}
async function esperar(client, c, segundos) {
    const hasta = Date.now() + segundos * 1000;
    let actual = c;
    while (ACTIVAS.has(actual.estado) && Date.now() < hasta) {
        await new Promise((r) => setTimeout(r, 3000));
        actual = await client.getConversion(actual.conversion_id);
    }
    return actual;
}
export function registerConversionTools(client) {
    return [
        {
            name: 'treeflow_convert_bot',
            description: 'Crea un bot NUEVO convirtiendo uno existente al otro motor: determinista → generativo (la IA escribe los nodos y ' +
                'sus prompts con @Nodo/#herramienta) o generativo → determinista (la IA escribe intenciones, frases, respuestas y ' +
                'flujos; se encola el entrenamiento). El original no se toca; integraciones, scripts, SQL y transferencias se ' +
                'copian sin secretos; el nuevo nace con los canales apagados. Gasta tokens de la credencial elegida: con ' +
                'solo_estimar mira antes cuántas llamadas hará. Mapea el comportamiento del original con conversaciones de prueba generadas (en ensayo: no ejecuta ' +
                'sus APIs), lo reproduce, verifica el bot nuevo con los mismos casos y corrige una vez. Tarda varios minutos: espera ' +
                'hasta esperar_segundos y si no, sigue en el servidor (treeflow_get_conversion).',
            inputSchema: {
                type: 'object',
                properties: {
                    tree_id: { type: 'string', description: 'El bot de origen (ID o nombre)' },
                    credential: { type: 'string', description: 'Credencial de IA del workspace (ID o nombre)' },
                    nombre: { type: 'string', description: 'Nombre del bot nuevo. Default: «<origen> (generativo|determinista)»' },
                    modelo: { type: 'string', description: 'Default: el de la credencial (treeflow_list_models)' },
                    idioma: { type: 'string', description: 'Default: el principal del origen' },
                    asignar_credencial: { type: 'boolean', description: 'Hacia generativo: usar la credencial en el bot nuevo (default true)' },
                    entrenar: { type: 'boolean', description: 'Hacia determinista: encolar el entrenamiento al terminar (default true)' },
                    solo_estimar: { type: 'boolean', description: 'Sólo decir cuántas llamadas a la IA haría, sin convertir' },
                    esperar_segundos: { type: 'integer', description: `Máximo a esperar (default ${ESPERA_POR_DEFECTO_S}, tope ${ESPERA_MAXIMA_S}; 0 no espera)` },
                },
                required: ['tree_id', 'credential'],
            },
            handler: async (a) => {
                const origen = await client.getTree(a.tree_id);
                const cred = await credencialPorRef(client, a.credential);
                const hacia = origen.engine === 'savia' ? 'determinista' : 'generativo';
                if (a.solo_estimar) {
                    const e = await client.estimateConversion(origen.tree_id, cred.credential_id);
                    const original = e.gasta_credencial_del_original ? `\nConversar con el bot original para mapearlo gasta ≈ ${e.llamadas_del_original ?? '?'} llamadas de SU propia credencial de IA.` : '';
                    return ok(`Convertir «${origen.name}» (${tipo(origen.engine)}) a ${hacia}: ≈ ${e.llamadas_estimadas} llamadas a la IA con ${cred.name} (máximo ${e.llamadas_maximas ?? '?'})${e.casos ? `, con ${e.casos} conversaciones de prueba para mapear y verificar el comportamiento` : ''}.${original}\n${JSON.stringify(e)}`);
                }
                const body = {
                    nombre: (a.nombre || `${origen.name} (${hacia})`).slice(0, 100),
                    credential_id: cred.credential_id,
                };
                for (const k of ['modelo', 'idioma', 'asignar_credencial', 'entrenar'])
                    if (a[k] !== undefined)
                        body[k] = a[k];
                let c;
                try {
                    c = await client.startConversion(origen.tree_id, body);
                }
                catch (e) {
                    if (e?.response?.status === 409) {
                        const activa = await client.getActiveConversion(origen.tree_id).catch(() => null);
                        throw new Error(`Ya hay una conversión en curso en el workspace${activa ? ` (${activa.conversion_id}, ${activa.paso ?? activa.estado})` : ''}: síguela con treeflow_get_conversion.`);
                    }
                    throw e;
                }
                const segundos = Math.min(Math.max(a.esperar_segundos ?? ESPERA_POR_DEFECTO_S, 0), ESPERA_MAXIMA_S);
                c = await esperar(client, c, segundos);
                const sigue = ACTIVAS.has(c.estado) ? `\nSigue en el servidor: treeflow_get_conversion(conversion_id "${c.conversion_id}").` : '';
                return ok(resumenConversion(c) + sigue);
            },
        },
        {
            name: 'treeflow_get_conversion',
            description: 'El estado de una conversión entre motores (treeflow_convert_bot): avance, tokens, advertencias y qué revisar del ' +
                'bot nuevo. Con tree_id, la que esté en curso para ese bot. cancelar la detiene: antes de crear el bot no deja nada; si ya ' +
                'estaba creado (verificando o corrigiendo) el bot se conserva y hay que revisarlo o borrarlo.',
            inputSchema: {
                type: 'object',
                properties: {
                    conversion_id: { type: 'string' },
                    tree_id: { type: 'string', description: 'En vez de conversion_id: la conversión activa de este bot de origen' },
                    esperar_segundos: { type: 'integer', description: `Esperar a que termine hasta este tiempo (default 0, tope ${ESPERA_MAXIMA_S})` },
                    cancelar: { type: 'boolean' },
                },
            },
            handler: async (a) => {
                let c;
                if (a.conversion_id)
                    c = await client.getConversion(a.conversion_id);
                else if (a.tree_id) {
                    c = await client.getActiveConversion(a.tree_id);
                    if (!c)
                        return ok('Ese bot no tiene ninguna conversión en curso.');
                }
                else
                    throw new Error('Indica conversion_id o tree_id.');
                if (a.cancelar) {
                    if (!ACTIVAS.has(c.estado) || c.estado === 'cancelando')
                        return ok(`No se cancela: ya está ${c.estado}.\n${resumenConversion(c)}`);
                    c = await client.cancelConversion(c.conversion_id);
                }
                else if (a.esperar_segundos) {
                    c = await esperar(client, c, Math.min(a.esperar_segundos, ESPERA_MAXIMA_S));
                }
                return ok(resumenConversion(c));
            },
        },
    ];
}
//# sourceMappingURL=conversion.js.map
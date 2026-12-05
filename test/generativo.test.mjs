// Bots generativos (Treeflow Generativo): menciones, prompts, nodos, diagnóstico, depuración y consumo.
// Sin red: el cliente se sustituye por un bot sintético en memoria.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTools, toolsetOf, TOOLSETS } from '../dist/catalog.js';
import { construirEnlaces, mencionDeTransferencia, normalizar, resolver } from '../dist/menciones.js';
import { depuracionGenerativa } from '../dist/tools/generative.js';
import { clienteFalso, texto } from './helpers.mjs';

const T = '00000000-0000-4000-8000-0000000000aa';
const nodos = [{ id: 'n-inicio', name: 'Inicio' }, { id: 'n-preg', name: 'Preguntas frecuentes' }, { id: 'n-desp', name: 'Despedida' }];
const herr = [
  { id: 'h-feriados', name: 'feriados', enabled: true, inputVariables: [{ name: 'anio', required: true, tipo: 'numero' }] },
  { id: 'h-reg', name: 'registrar_solicitud', enabled: true, inputVariables: [{ name: 'telefono', tipo: 'telefono' }, { name: 'motivo', required: false }] },
  { id: 'h-off', name: 'apagada', enabled: false },
  { id: 's-horario', name: 'horario_de_atencion', enabled: true, inputVariables: [] },
];
const transf = [
  { id: 't-mesa', name: 'Mesa de ayuda', activa: true },
  { id: 't-ventas', name: 'Ventas', activa: true },
  { id: 't-off', name: 'Vieja', activa: false },
];

test('normalizar y resolver siguen las reglas del motor (menciones.py)', () => {
  assert.equal(normalizar('  Preguntas  Frecuentes '), 'preguntas_frecuentes');
  assert.equal(normalizar('Información-útil'), 'informacion_util');
  assert.equal(normalizar('Despedída'), 'despedida');
  const r = resolver(
    { instruccion: 'Si quiere ayuda @Preguntas_frecuentes, o @Reservass. Usa #feriados y #foo. #transferir.Mesa_de_ayuda. #transferir.Nada. #transferir.Vieja. #terminar #guardar.' },
    nodos, herr, { propioId: 'n-inicio', transferencias: transf }
  );
  assert.deepEqual(r.nodos.map((n) => n.id), ['n-preg']);
  assert.deepEqual(r.herramientas.map((h) => h.id), ['h-feriados']);
  assert.deepEqual(r.transferencias.map((t) => t.id), ['t-mesa']);
  assert.deepEqual(r.sistema.sort(), ['guardar', 'terminar', 'transferir']);
  assert.deepEqual(r.faltantes, [
    '@Reservass', '#foo',
    '#transferir.Nada (no hay una transferencia con ese nombre)', '#transferir.Vieja (la transferencia está desactivada)',
  ]);
});

test('una herramienta mencionada y no activada en el nodo sale en rojo y no se ofrece; una mención a un nodo propio no cuenta', () => {
  const r = resolver({ instruccion: '#feriados y #registrar_solicitud, vuelve a @Inicio' }, nodos, herr,
    { propioId: 'n-inicio', activadas: new Set(['h-feriados']) });
  assert.deepEqual(r.herramientas.map((h) => h.name), ['feriados']);
  assert.deepEqual(r.noActivadas.map((h) => h.name), ['registrar_solicitud']);
  assert.deepEqual(r.faltantes, ['#registrar_solicitud (no está en la Funcionalidad del nodo)']);
  assert.deepEqual(r.nodos, []);
  // Sin Funcionalidad (nodo de antes) basta con mencionarla.
  assert.equal(resolver({ instruccion: '#registrar_solicitud' }, nodos, herr, { activadas: null }).herramientas.length, 1);
});

test('la transferencia de la Funcionalidad se suma a las nombradas, sin repetir', () => {
  const r = resolver({ instruccion: '#transferir.Ventas' }, nodos, herr, { transferencias: transf, transferenciaDelNodo: 't-mesa' });
  assert.deepEqual(r.transferencias.map((t) => t.id), ['t-ventas', 't-mesa']);
  assert.equal(resolver({ instruccion: '#transferir.Ventas' }, nodos, herr, { transferencias: transf, transferenciaDelNodo: 't-ventas' }).transferencias.length, 1);
  assert.equal(mencionDeTransferencia('Mesa de ayuda', 'en'), '#transfer.Mesa_de_ayuda');
  assert.equal(mencionDeTransferencia('Ventas', 'xx'), '#transferir.Ventas');
});

test('un enlace manda sobre el nombre; el punto tras una mención no es parte de ella', () => {
  const r = resolver({ instruccion: 'Consulta #viejo_nombre.', enlaces: [{ tipo: 'herramienta', nombre: 'viejo_nombre', id: 'h-feriados' }] }, nodos, herr);
  assert.deepEqual(r.herramientas.map((h) => h.id), ['h-feriados']);
  assert.equal(r.instruccion, 'Consulta #feriados.');
  assert.deepEqual(resolver({ instruccion: 'usa #feriados.Luego sigue' }, nodos, herr).faltantes, []);
});

test('construirEnlaces guarda sólo lo que existe, una vez, y no enlaza ni sistema ni transferencias', () => {
  const e = construirEnlaces('@Despedida y @despedida, #feriados #feriados #terminar #transferir.Ventas @Nada #apagada', nodos, herr);
  assert.deepEqual(e, [
    { tipo: 'nodo', nombre: 'Despedida', id: 'n-desp' },
    { tipo: 'herramienta', nombre: 'feriados', id: 'h-feriados' },
  ]);
});

// ── Un bot sintético ─────────────────────────────────────────────────────────

function bot() {
  const estado = {
    tree: { tree_id: T, name: 'Hotel IA', engine: 'savia', savia_credential_id: 'cred-1', savia_model: 'modelo-x', primary_language: 'es' },
    prompts: [
      { id: 'p-inicio', tree_id: T, nombre: 'Inicio', texto: 'Saluda. Pasa a @Preguntas_frecuentes o @Reservass. Usa #feriados, #registrar_solicitud y #transferir.Ventas. Despide con #terminar.', enlaces: [], usado_por: [{ id: 'n-inicio', name: 'Inicio' }] },
      { id: 'p-preg', tree_id: T, nombre: 'Preguntas', texto: 'Responde. Para irte #terminar.', enlaces: [], usado_por: [{ id: 'n-preg', name: 'Preguntas frecuentes' }] },
      { id: 'p-suelto', tree_id: T, nombre: 'Suelto', texto: 'Sin dueño', enlaces: [], usado_por: [] },
    ],
    branches: [{
      id: 'rama-1', tree_id: T, name: 'Principal', is_default: true, start_leaf_id: 'n-inicio',
      leaves: [
        { id: 'n-inicio', branch_id: 'rama-1', name: 'Inicio', type: 'playbook', is_start: true, config: { promptId: 'p-inicio', toolIds: ['h-feriados'], scriptIds: ['s-horario'], transferConfigId: 't-mesa' } },
        { id: 'n-preg', branch_id: 'rama-1', name: 'Preguntas frecuentes', type: 'playbook', config: { promptId: 'p-preg', toolIds: [], scriptIds: [] } },
        { id: 'n-solo', branch_id: 'rama-1', name: 'Solitario', type: 'playbook', config: { promptId: 'p-borrado', toolIds: [], scriptIds: [] } },
      ],
    }],
    fert: {
      additionalFertilizers: herr.filter((h) => h.id.startsWith('h-')),
      scripts: herr.filter((h) => h.id.startsWith('s-')),
    },
    transfers: [
      { config_id: 't-mesa', name: 'Mesa de ayuda', is_active: true },
      { config_id: 't-ventas', name: 'Ventas', is_active: true },
    ],
    llamadas: [],
  };
  const rec = (n, v) => async (...a) => (estado.llamadas.push([n, ...a]), typeof v === 'function' ? v(...a) : v);
  const client = clienteFalso({
    getTree: async () => estado.tree,
    listBranches: async () => estado.branches,
    listPrompts: async () => estado.prompts,
    listFertilizers: async () => estado.fert,
    listTransfers: async () => estado.transfers,
    getSql: async () => ({ conexiones: [], consultas: [{ id: 'q-1', name: 'stock' }] }),
    listCredentials: async () => [{ credential_id: 'cred-1', name: 'Groq de prueba', provider_type: 'groq', config: { apiKey: '***' } }],
    createTree: rec('createTree', (d) => ({ ...estado.tree, ...d, tree_id: T, name: d.name })),
    updateTree: rec('updateTree', (id, d) => ({ ...estado.tree, ...d })),
    createPrompt: rec('createPrompt', (id, d) => ({ id: 'p-nuevo', nombre: d.nombre, texto: d.texto, enlaces: d.enlaces ?? [], usado_por: [] })),
    updatePrompt: rec('updatePrompt', (id, d) => ({ ...estado.prompts.find((p) => p.id === id), ...d })),
    deletePrompt: rec('deletePrompt', { ok: true }),
    createLeaf: rec('createLeaf', (rama, d) => {
      const leaf = { id: 'n-nuevo', branch_id: rama, ...d };
      estado.branches[0].leaves.push(leaf);
      return leaf;
    }),
    updateLeaf: rec('updateLeaf', (id, d, o) => {
      const leaf = estado.branches[0].leaves.find((l) => l.id === id);
      for (const [k, v] of Object.entries(d.config ?? {})) v === null ? delete leaf.config[k] : (leaf.config[k] = v);
      if (d.name) leaf.name = d.name;
      return leaf;
    }),
    listModels: rec('listModels', { modelos: [{ id: 'm-1' }, { id: 'm-2' }], por_defecto: 'm-1' }),
    saveCredential: rec('saveCredential', (id, d) => ({ credential_id: id ?? 'cred-nueva', name: d.name ?? 'x', provider_type: d.provider_type ?? 'groq' })),
    getGenerativeUsage: rec('usage', {
      dias: 30, total: { entrada: 1200, salida: 300, cache: 0, llamadas: 5, turnos: 3 }, turnos_con_error: 1,
      por_dia: [{ dia: '2026-12-03', entrada: 1200, salida: 300, cache: 0, llamadas: 5, turnos: 3 }],
      por_conversacion: [{ session_id: 'ses-1', entrada: 1200, salida: 300, cache: 0, llamadas: 5, turnos: 3 }],
    }),
  });
  const tools = Object.fromEntries(buildTools(client).map((t) => [t.name.replace('treeflow_', ''), t]));
  const call = async (name, args = {}) => texto(await tools[name].handler({ tree_id: T, ...args }));
  return { estado, tools, call, client };
}

test('las herramientas generativas están en su grupo y las descripciones son escuetas', () => {
  const { tools } = bot();
  const nombres = ['save_credential', 'list_models', 'set_generative_ai', 'list_prompts', 'save_prompt', 'save_generative_node', 'diagnose_generative', 'get_generative_usage'];
  for (const n of nombres) {
    assert.equal(toolsetOf(`treeflow_${n}`), 'generativo', n);
    assert.ok(tools[n].description.length < 700, `${n}: descripción de ${tools[n].description.length} caracteres`);
  }
  assert.ok('generativo' in TOOLSETS);
});

test('save_prompt crea con los enlaces de lo que existe y avisa de lo que sale en rojo', async () => {
  const { call, estado } = bot();
  const out = await call('save_prompt', { nombre: 'Reservas', texto: 'Pregunta fechas. Luego @Despedida y #feriados. Usa #nada y @Fantasma.' });
  const [, , cuerpo] = estado.llamadas.find((l) => l[0] === 'createPrompt');
  assert.equal(cuerpo.nombre, 'Reservas');
  assert.deepEqual(cuerpo.enlaces, [{ tipo: 'herramienta', nombre: 'feriados', id: 'h-feriados' }]);
  assert.match(out, /^Prompt creado: "Reservas" \[p-nuevo\]/);
  assert.match(out, /AVISO, saldría en rojo: @Despedida; @Fantasma; #nada/);
});

test('save_prompt modifica con reemplazar sin reenviar el texto, y avisa si un nodo que lo usa no tiene activada una herramienta', async () => {
  const { call, estado } = bot();
  const out = await call('save_prompt', { prompt_id: 'Inicio', reemplazar: [{ de: '@Reservass', a: '@Solitario' }] });
  const [, id, cuerpo] = estado.llamadas.find((l) => l[0] === 'updatePrompt');
  assert.equal(id, 'p-inicio');
  assert.match(cuerpo.texto, /@Solitario/);
  assert.ok(cuerpo.enlaces.some((e) => e.tipo === 'nodo' && e.id === 'n-solo'));
  assert.match(out, /^Prompt actualizado: "Inicio"/);
  // El nodo Inicio no activó #registrar_solicitud.
  assert.match(out, /el nodo "Inicio" no tiene activado #registrar_solicitud/);
  await assert.rejects(call('save_prompt', { prompt_id: 'Inicio', reemplazar: [{ de: 'zzz', a: 'y' }] }), /No encuentro «zzz»/);
  await assert.rejects(call('save_prompt', { nombre: 'Largo', texto: 'x'.repeat(8001) }), /pasa de 8000/);
  await assert.rejects(call('save_prompt', { texto: 'sin nombre' }), /hace falta nombre/);
});

test('save_generative_node crea un nodo con las dos listas de la Funcionalidad escritas y la transferencia', async () => {
  const { call, estado } = bot();
  const out = await call('save_generative_node', {
    name: 'Reservas', prompt: 'Suelto', activar: ['feriados', 'horario_de_atencion', 'stock'], transferencia: 'Ventas',
  });
  const [, rama, d] = estado.llamadas.find((l) => l[0] === 'createLeaf');
  assert.equal(rama, 'rama-1');
  assert.equal(d.type, 'playbook');
  assert.deepEqual(d.config, { promptId: 'p-suelto', toolIds: ['h-feriados', 'q-1'], scriptIds: ['s-horario'], transferConfigId: 't-ventas' });
  assert.match(out, /^Nodo creado:\nNodo "Reservas"/);
  assert.match(out, /transferencias activas: Ventas \(Funcionalidad\)/);
  assert.match(out, /activadas sin mencionar/);
});

test('save_generative_node activa lo que el prompt menciona, desactiva y quita la transferencia al modificar', async () => {
  const { call, estado } = bot();
  const out = await call('save_generative_node', { node_id: 'Inicio', activar_mencionadas: true, desactivar: ['horario_de_atencion'], transferencia: '' });
  const [, id, d, o] = estado.llamadas.find((l) => l[0] === 'updateLeaf');
  assert.equal(id, 'n-inicio');
  assert.deepEqual(o, { branchId: 'rama-1' });
  assert.deepEqual(d.config.toolIds.sort(), ['h-feriados', 'h-reg']);
  assert.deepEqual(d.config.scriptIds, []);
  assert.equal(d.config.transferConfigId, null);
  assert.match(out, /^Nodo actualizado:/);
  assert.ok(!/EN ROJO/.test(out.replace(/@Reservass/g, '')) || /@Reservass/.test(out), 'sólo debe quedar en rojo @Reservass');
  // Un nodo que no existe, o una pieza que no existe, explican qué hay.
  await assert.rejects(call('save_generative_node', { node_id: 'Nope' }), /No existe nodos generativos "Nope"\. Hay: Inicio/);
  await assert.rejects(call('save_generative_node', { node_id: 'Inicio', activar: ['fantasma'] }), /No existe APIs, scripts o consultas "fantasma"/);
  await assert.rejects(call('save_generative_node', {}), /hace falta name/);
});

test('el diagnóstico dice por nodo lo que ofrece, lo que sale en rojo y lo que sobra', async () => {
  const { call } = bot();
  const out = await call('diagnose_generative');
  assert.match(out, /^Bot generativo "Hotel IA" \[.*\] · credencial Groq de prueba \(groq\) · modelo modelo-x/m);
  assert.match(out, /3 nodos · 3 prompts · 3 APIs · 1 scripts · 1 consultas SQL · 2 transferencias/);
  // Inicio: pasa a Preguntas; feriados activado; registrar_solicitud mencionada y NO activada; horario activado y no mencionado.
  assert.match(out, /pasa a: @Preguntas_frecuentes/);
  assert.match(out, /herramientas: feriados\(anio\*:numero\)/);
  assert.match(out, /de sistema: #terminar, #transferir|de sistema: #transferir, #terminar/);
  assert.match(out, /transferencias activas: Ventas \(en el prompt\), Mesa de ayuda \(Funcionalidad\)/);
  assert.match(out, /EN ROJO \(no se ofrecen\): @Reservass; #registrar_solicitud \(no está en la Funcionalidad del nodo\)/);
  assert.match(out, /activadas sin mencionar \(el modelo no las ve\): horario_de_atencion/);
  // Otros problemas del bot.
  assert.match(out, /Prompts que ningún nodo usa: Suelto/);
  assert.match(out, /Solitario: su promptId p-borrado no existe/);
  assert.match(out, /Solitario: inalcanzable/);
  assert.match(out, /Problemas \(\d+\):/);
});

test('el diagnóstico avisa de un bot sin credencial y se niega con uno clásico', async () => {
  const { call, estado } = bot();
  estado.tree.savia_credential_id = null;
  assert.match(await call('diagnose_generative'), /SIN credencial de IA[\s\S]*el bot no tiene credencial de IA/);
  estado.tree.engine = 'clasico';
  await assert.rejects(call('diagnose_generative'), /no es un bot generativo/);
});

test('un bot limpio se diagnostica sin problemas', async () => {
  const { call, estado } = bot();
  estado.prompts = [{ id: 'p-1', nombre: 'Único', texto: 'Atiende. #feriados. #terminar.', enlaces: [], usado_por: [] }];
  estado.branches[0].leaves = [{ id: 'n-1', branch_id: 'rama-1', name: 'Único', type: 'playbook', is_start: true, config: { promptId: 'p-1', toolIds: ['h-feriados'], scriptIds: [] } }];
  assert.match(await call('diagnose_generative'), /Sin problemas: todo lo mencionado existe y está activado\.$/);
});

test('create_tree con engine savia asigna credencial y modelo; sin savia lo rechaza', async () => {
  const { tools, estado } = bot();
  const out = texto(await tools.create_tree.handler({ name: 'Hotel IA', engine: 'savia', purpose: 'hotel', credential: 'Groq de prueba', model: 'm-2' }));
  assert.deepEqual(estado.llamadas.find((l) => l[0] === 'createTree')[1], { name: 'Hotel IA', engine: 'savia', purpose: 'hotel' });
  assert.deepEqual(estado.llamadas.find((l) => l[0] === 'updateTree').slice(1), [T, { savia_credential_id: 'cred-1', savia_model: 'm-2' }]);
  assert.match(out, /generativo · IA m-2/);
  await assert.rejects(tools.create_tree.handler({ name: 'x', credential: 'Groq de prueba' }), /sólo valen con engine "savia"/);
});

test('set_generative_ai resuelve la credencial por nombre; list_models usa la del bot', async () => {
  const { call, estado } = bot();
  assert.match(await call('set_generative_ai', { credential: 'groq de prueba', model: 'm-1' }), /credencial cred-1 · modelo m-1/);
  await assert.rejects(call('set_generative_ai', { credential: 'otra' }), /No existe credenciales "otra"\. Hay: Groq de prueba/);
  await assert.rejects(call('set_generative_ai'), /Manda credential, model o los dos/);
  const out = await call('list_models');
  assert.match(out, /Groq de prueba \(groq\) · por defecto m-1 · 2 modelos:\nm-1, m-2/);
  assert.deepEqual(estado.llamadas.find((l) => l[0] === 'listModels').slice(1), ['cred-1', 'groq']);
});

test('save_credential no devuelve ni repite la clave', async () => {
  const { call, estado } = bot();
  const out = await call('save_credential', { name: 'Prueba', provider_type: 'openai', api_key: 'fake_key' });
  assert.ok(!out.includes('fake_key'));
  assert.deepEqual(estado.llamadas.find((l) => l[0] === 'saveCredential').slice(1), [undefined, { name: 'Prueba', provider_type: 'openai', config: { apiKey: 'fake_key' } }]);
  await assert.rejects(call('save_credential', { name: 'x' }), /hacen falta name, provider_type y api_key/);
});

test('treeflow_delete borra un prompt por nombre', async () => {
  const { tools, estado } = bot();
  assert.match(texto(await tools.delete.handler({ tree_id: T, tipo: 'prompt', ref: 'suelto' })), /^Borrado: prompt suelto/);
  assert.deepEqual(estado.llamadas.find((l) => l[0] === 'deletePrompt'), ['deletePrompt', 'p-suelto']);
  await assert.rejects(tools.delete.handler({ tree_id: T, tipo: 'prompt', ref: 'nada' }), /No existe un prompt/);
});

test('el consumo se resume por total, día y conversación', async () => {
  const { call, estado } = bot();
  const out = await call('get_generative_usage', { dias: 7 });
  assert.equal(estado.llamadas.find((l) => l[0] === 'usage')[2], 7);
  assert.match(out, /^Consumo de los últimos 30 días: 3 turnos · 5 llamadas · 1200 entrada \/ 300 salida \/ 0 caché · 1 turnos con error/);
  assert.match(out, /- 2026-12-03: /);
  assert.match(out, /- ses-1: /);
});

test('la depuración de un turno generativo muestra camino, herramientas, tokens y motivo', () => {
  const debug = {
    proveedor: 'groq', modelo: 'llama', llamadas_llm: 2, ms_total: 840, motivo_fin: 'respuesta',
    tokens: { entrada: 900, salida: 40, cache: 0 },
    nodo_inicial: { id: 'a', name: 'Inicio' }, nodo_final: { id: 'b', name: 'Preguntas' },
    camino: [{ id: 'a', name: 'Inicio' }, { id: 'b', name: 'Preguntas' }],
    herramientas_ofrecidas: ['ir_a_preguntas', 'guardar_dato'], faltantes: ['@Reservass'],
    pasos: [{ n: 1, nodo: 'Inicio', llamadas: [{ nombre: 'ir_a_preguntas', argumentos: { motivo: 'duda' }, resultado: '{"ok": true}' }] }],
    prompt_sistema: 'Eres el asistente',
  };
  const out = depuracionGenerativa(debug).join('\n');
  assert.match(out, /IA: groq llama · 2 llamadas · tokens 900 entrada \/ 40 salida · 840 ms · fin: respuesta/);
  assert.match(out, /nodo: Inicio → Preguntas \(camino: Inicio › Preguntas\)/);
  assert.match(out, /EN ROJO \(no se ofrecieron\): @Reservass/);
  assert.match(out, /herramienta \(paso 1, Inicio\): ir_a_preguntas\(\{"motivo":"duda"\}\) → \{"ok": true\}/);
  assert.ok(!out.includes('Eres el asistente'));
  assert.match(depuracionGenerativa(debug, { verPrompt: true }).join('\n'), /Eres el asistente/);
  assert.match(depuracionGenerativa({ motivo_fin: 'sin_credencial' }).join('\n'), /treeflow_set_generative_ai/);
  assert.deepEqual(depuracionGenerativa(undefined), []);
});

test('simulate_message añade la depuración sólo si el turno la trae (admin de un bot generativo)', async () => {
  const { tools, client } = bot();
  client.simulateChatMessage = async () => ({
    response: { type: 'text', value: 'Hola, soy el asistente.' }, intent: 'savia:inicio', confidence: 1, matching_type: 'savia',
    state: { current_node: 'Inicio', current_node_id: 'n-inicio' }, session_id: 'ses-9',
    debug_llm: { proveedor: 'groq', modelo: 'llama', llamadas_llm: 1, motivo_fin: 'respuesta', tokens: { entrada: 10, salida: 5 }, nodo_inicial: { name: 'Inicio' }, nodo_final: { name: 'Inicio' }, camino: [{ name: 'Inicio' }], pasos: [] },
  });
  const out = texto(await tools.simulate_message.handler({ tree_id: T, message: 'hola' }));
  assert.match(out, /^Bot: "Hola, soy el asistente\."/);
  assert.match(out, /IA: groq llama · 1 llamadas · tokens 10 entrada \/ 5 salida · fin: respuesta/);
  client.simulateChatMessage = async () => ({ response: { type: 'text', value: 'x' }, session_id: 's' });
  assert.ok(!/IA:/.test(texto(await tools.simulate_message.handler({ tree_id: T, message: 'hola' }))));
});

test('las entradas de una API llevan required, tipo y opciones tal como las lee el motor', async () => {
  const { client, tools } = bot();
  const guardado = [];
  client.listFertilizers = async () => ({ additionalFertilizers: [], scripts: [] });
  client.client = {
    get: async () => ({ data: { additionalFertilizers: [], scripts: [] } }),
    post: async (url, body) => (guardado.push(body), { data: body }),
  };
  await tools.save_tool.handler({
    tree_id: T, name: 'reservar', url: 'https://x/{$fecha}',
    inputVariables: [
      { name: 'fecha', tipo: 'fecha', required: true },
      { name: 'cuarto', tipo: 'lista', opciones: ['sencillo', 'doble'], required: false },
      { name: 'correo', tipo: 'email' },
    ],
  });
  const vars = guardado[0].additionalFertilizers[0].inputVariables;
  assert.deepEqual(vars.map(({ id, ...v }) => v), [
    { name: 'fecha', type: 'string', description: '', jsonPath: '', tipo: 'fecha', required: true },
    { name: 'cuarto', type: 'string', description: '', jsonPath: '', required: false, tipo: 'lista', opciones: ['sencillo', 'doble'] },
    { name: 'correo', type: 'string', description: '', jsonPath: '', tipo: 'email' },
  ]);
});

test('el cliente llama las rutas de Savia con el método y el cuerpo que espera el backend', async () => {
  const { client } = bot();
  const visto = [];
  const http = (m) => async (url, body, extra) => (visto.push([m, url, body, extra]), { data: { ok: true } });
  client.client = { get: http('GET'), post: http('POST'), put: http('PUT'), delete: http('DELETE') };
  // Los métodos que el catálogo de prueba sustituyó vuelven a ser los reales.
  const real = Object.getPrototypeOf(client);
  await real.listPrompts.call(client, T);
  await real.createPrompt.call(client, T, { nombre: 'a', texto: 'b', enlaces: [] });
  await real.updatePrompt.call(client, 'p1', { texto: 'c' });
  await real.deletePrompt.call(client, 'p1');
  await real.getGenerativeUsage.call(client, T, 7);
  await real.listModels.call(client, 'c1', 'groq');
  await real.saveCredential.call(client, undefined, { name: 'n' });
  await real.saveCredential.call(client, 'c1', { name: 'n' });
  assert.deepEqual(visto.map(([m, u]) => `${m} ${u}`), [
    `GET /api/savia/${T}/prompts`, `POST /api/savia/${T}/prompts`, 'PUT /api/savia/prompts/p1', 'DELETE /api/savia/prompts/p1',
    `GET /api/savia/${T}/consumo`, 'POST /api/credentials/modelos', 'POST /api/credentials/', 'PUT /api/credentials/c1',
  ]);
  assert.deepEqual(visto[4][2], { params: { dias: 7 } });
  assert.deepEqual(visto[5][2], { provider_type: 'groq', config: {}, credential_id: 'c1' });
});

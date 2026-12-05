#!/usr/bin/env node
/**
 * Prueba de punta a punta de las herramientas de bots generativos, contra un backend de DESARROLLO,
 * sobre su propio bot "MCP generativo (Claude)": lo crea si no existe y nunca toca otros.
 *
 * La IA es una credencial con apiKey "fake_key": en dev el motor responde con un simulador sin red
 * (backend/core/savia/simulador.py), así que no gasta tokens.
 *
 * Uso (después de npm run build), con un usuario ADMIN propio del workspace de pruebas:
 *   TREEFLOW_URL=http://localhost:8000 TREEFLOW_API_KEY=<clave o JWT> TREEFLOW_WORKSPACE_ID=<workspace> \
 *     node scripts/e2e-generativo.mjs
 * Se niega a correr contra un servidor que no sea local.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import './sin-fugas.mjs';

const url = process.env.TREEFLOW_URL || 'http://localhost:8000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(url)) {
  console.error(`Me niego: ${url} no es un servidor local. Esta prueba crea credenciales, prompts y herramientas.`);
  process.exit(2);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
const dist = (p) => import(pathToFileURL(path.join(ROOT, 'dist', p)).href);
const { TreeflowClient } = await dist('client/treeflowClient.js');
const { buildTools } = await dist('catalog.js');

const BOT = 'MCP generativo (Claude)';
const client = new TreeflowClient();
const tools = Object.fromEntries(buildTools(client).map((t) => [t.name.replace('treeflow_', ''), t]));
const call = async (name, args) => (await tools[name].handler(args)).content.map((c) => c.text).join('');
const step = (msg) => console.log(`✔ ${msg}`);
const show = (title, text) => console.log(`\n--- ${title}\n${text}\n`);

// ── El bot generativo y su IA ──
let tree = (await client.listTrees()).find((t) => t.name === BOT);
if (!tree) {
  const out = await call('create_tree', { name: BOT, description: 'Bot desechable para probar el MCP', engine: 'savia', primary_language: 'es' });
  assert.match(out, /^Bot creado: .*generativo · SIN credencial de IA/);
  tree = (await client.listTrees()).find((t) => t.name === BOT);
  step('create_tree engine savia: nace generativo y sin credencial');
}
assert.equal(tree.engine, 'savia');
const T = tree.tree_id;

const CRED = 'e2e credencial simulada';
let credencial = (await client.listCredentials()).find((c) => c.name === CRED);
if (!credencial) {
  const out = await call('save_credential', { name: CRED, provider_type: 'openai', api_key: 'fake_key' });
  assert.ok(!out.includes('fake_key'));
  step(`save_credential: ${out}`);
}
const ia = await call('set_generative_ai', { tree_id: T, credential: CRED, model: 'gpt-fake' });
assert.match(ia, /modelo gpt-fake/);
step('set_generative_ai');
show('list_models (con fake_key no hay lista real)', await call('list_models', { tree_id: T }));

// ── Estado de partida ──
for (const p of await client.listPrompts(T)) if (p.nombre.startsWith('e2e_') && !p.usado_por.length) await client.deletePrompt(p.id);
const base = await call('diagnose_generative', { tree_id: T });
show('diagnóstico de partida', base);
assert.match(base, /^Bot generativo "MCP generativo \(Claude\)"/);
assert.match(base, /credencial e2e credencial simulada \(openai\) · modelo gpt-fake/);

// ── Una herramienta con entradas tipadas ──
const NOMBRE_HERR = 'e2e_buscar_cuarto';
for (const t of (await client.listFertilizers(T)).additionalFertilizers ?? []) if (t.name === NOMBRE_HERR) await client.deleteTool(T, t.id);
await call('save_tool', {
  tree_id: T, name: NOMBRE_HERR, method: 'GET', url: 'https://jsonplaceholder.typicode.com/todos?tipo={$tipo}&desde={$fecha}',
  description: 'Busca un cuarto libre',
  inputVariables: [
    { name: 'tipo', tipo: 'lista', opciones: ['sencillo', 'doble'], required: true, description: 'Tipo de cuarto' },
    { name: 'fecha', tipo: 'fecha', required: true, description: 'Día de llegada' },
    { name: 'correo', tipo: 'email', required: false },
  ],
  outputVariables: [{ name: 'disponible', jsonPath: 'data.disponible' }],
});
const guardada = (await client.listFertilizers(T)).additionalFertilizers.find((t) => t.name === NOMBRE_HERR);
const entradas = Object.fromEntries(guardada.inputVariables.map((v) => [v.name, v]));
assert.equal(entradas.tipo.tipo, 'lista');
assert.deepEqual(entradas.tipo.opciones, ['sencillo', 'doble']);
assert.equal(entradas.tipo.required, true);
assert.equal(entradas.correo.required, false);
step('save_tool: required, tipo y opciones quedan guardados en la herramienta');

// ── Un prompt que la menciona, un nodo que la activa ──
const nodos = (await client.listBranches(T)).flatMap((b) => b.leaves).filter((l) => l.type === 'playbook');
const inicio = nodos.find((n) => n.is_start) ?? nodos[0];
assert.ok(inicio, 'el bot generativo nuevo debería traer nodos');
const NODO = 'e2e_Reservas';
for (const n of nodos) if (n.name === NODO) await client.deleteLeaf(n.id);

const creado = await call('save_prompt', {
  tree_id: T, nombre: 'e2e_reservas',
  texto: `Ayuda a reservar un cuarto. Usa #${NOMBRE_HERR} cuando tengas tipo y fecha. Si pide una persona, #transferir.Mesa_de_ayuda. Si no hay lugar, vuelve a @${inicio.name.replace(/\s+/g, '_')}. Al terminar #terminar. Si falla #fantasma.`,
});
show('save_prompt', creado);
assert.match(creado, /AVISO, saldría en rojo: #fantasma/);

const nodo = await call('save_generative_node', { tree_id: T, name: NODO, prompt: 'e2e_reservas', activar_mencionadas: true });
show('save_generative_node (crea y activa lo mencionado)', nodo);
assert.match(nodo, new RegExp(`herramientas: ${NOMBRE_HERR}\\(tipo\\*:lista, fecha\\*:fecha, correo:email\\)`));
assert.match(nodo, /transferencias activas: Mesa de ayuda \(en el prompt\)/);
assert.match(nodo, /EN ROJO \(no se ofrecen\): #fantasma/);

// Se corrige el prompt sin reenviarlo entero y el rojo desaparece.
const editado = await call('save_prompt', { tree_id: T, prompt_id: 'e2e_reservas', reemplazar: [{ de: ' Si falla #fantasma.', a: '' }] });
assert.doesNotMatch(editado, /AVISO/);
step('save_prompt con reemplazar');

// El prompt se reescribe entero (sin la mención a @Inicio).
await call('save_prompt', {
  tree_id: T, prompt_id: 'e2e_reservas',
  texto: `Ayuda a reservar un cuarto. Usa #${NOMBRE_HERR} cuando tengas tipo y fecha. Si pide una persona, #transferir.Mesa_de_ayuda. Al terminar #terminar.`,
});
const diag = await call('diagnose_generative', { tree_id: T });
show('diagnóstico con el nodo nuevo', diag);
assert.match(diag, new RegExp(`Nodo "${NODO}"`));
assert.match(diag, /nadie pasa a este nodo/); // todavía nadie lo menciona

// ── Conversar ──
const turno1 = await call('simulate_message', { tree_id: T, message: 'Hola, buenas' });
show('simulate_message: hola', turno1);
assert.match(turno1, /IA: openai gpt-fake/);
assert.match(turno1, /nodo: /);
const sesion = /session_id: (\S+)/.exec(turno1)?.[1];
assert.ok(sesion, 'debe devolver session_id');
const turno2 = await call('simulate_message', { tree_id: T, message: 'Quiero hablar con una persona', session_id: sesion });
show('simulate_message: una persona', turno2);
step('simulate_message trae la depuración generativa');

const uso = await call('get_generative_usage', { tree_id: T, dias: 1 });
show('get_generative_usage', uso);
assert.match(uso, /^Consumo de los últimos 1 días: \d+ turnos/);

// ── Limpieza de lo que esta prueba creó ──
const final = (await client.listBranches(T)).flatMap((b) => b.leaves).find((l) => l.name === NODO);
if (final) await client.deleteLeaf(final.id);
await call('delete', { tree_id: T, tipo: 'prompt', ref: 'e2e_reservas' });
await call('delete', { tree_id: T, tipo: 'tool', ref: NOMBRE_HERR });
step('limpieza: nodo, prompt y herramienta de la prueba borrados');
console.log('\nOK');

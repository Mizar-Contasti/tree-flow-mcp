// Convertir un bot entre motores (treeflow_convert_bot / treeflow_get_conversion), sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTools, toolsetOf } from '../dist/catalog.js';
import { resumenConversion } from '../dist/tools/conversion.js';
import { clienteFalso, texto } from './helpers.mjs';

const ORIGEN = '00000000-0000-4000-8000-0000000000c1';
const NUEVO = '00000000-0000-4000-8000-0000000000c2';
const CRED = { credential_id: 'cred-1', name: 'OpenRouter', provider_type: 'openrouter' };

const herramienta = (client, nombre) => Object.values(buildTools(client)).flat().find((t) => t.name === nombre);

const hecha = (extra = {}) => ({
  conversion_id: 'conv-1', origen_tree_id: ORIGEN, destino_tree_id: NUEVO, direccion: 'a_savia', estado: 'hecho',
  progreso: 100, paso: 'Listo', nombre: 'Pizzería (generativo)', modelo: 'm', llamadas_llm: 4, tokens_entrada: 900,
  tokens_salida: 120, advertencias: [{ tipo: 'secretos', texto: 'La API reservas: vuelve a escribir la cabecera Authorization' }],
  error: null, entrenamiento: null, ...extra,
});

test('las dos herramientas van en el grupo generativo', () => {
  assert.equal(toolsetOf('treeflow_convert_bot'), 'generativo');
  assert.equal(toolsetOf('treeflow_get_conversion'), 'generativo');
});

test('convert_bot manda el destino contrario, el nombre por defecto y la credencial por nombre, y resume el resultado', async () => {
  const enviados = [];
  const client = clienteFalso({
    listTrees: async () => [{ tree_id: ORIGEN, name: 'Pizzería', engine: 'clasico' }],
    getTree: async () => ({ tree_id: ORIGEN, name: 'Pizzería', engine: 'clasico' }),
    listCredentials: async () => [CRED],
    startConversion: async (id, body) => { enviados.push({ id, body }); return hecha({ estado: 'en_curso', progreso: 10 }); },
    getConversion: async () => hecha(),
  });
  const r = texto(await herramienta(client, 'treeflow_convert_bot').handler({ tree_id: 'Pizzería', credential: 'openrouter', esperar_segundos: 5 }));
  assert.deepEqual(enviados, [{ id: ORIGEN, body: { nombre: 'Pizzería (generativo)', credential_id: 'cred-1' } }]);
  assert.match(r, /hecho \(100 %\)/);
  assert.match(r, /Secretos por volver a escribir/);
  assert.match(r, /treeflow_diagnose_generative/);
  assert.match(r, /canales apagados/);
});

test('convert_bot con 409 dice cuál es la conversión en curso', async () => {
  const client = clienteFalso({
    getTree: async () => ({ tree_id: ORIGEN, name: 'Pizzería', engine: 'savia' }),
    listCredentials: async () => [CRED],
    startConversion: async () => { const e = new Error('409'); e.response = { status: 409 }; throw e; },
    getActiveConversion: async () => ({ conversion_id: 'conv-9', estado: 'en_curso', paso: 'Escribiendo el nodo Inicio (1/4)' }),
  });
  await assert.rejects(
    herramienta(client, 'treeflow_convert_bot').handler({ tree_id: ORIGEN, credential: 'cred-1' }),
    /conv-9, Escribiendo el nodo Inicio/,
  );
});

test('solo_estimar no convierte', async () => {
  const client = clienteFalso({
    getTree: async () => ({ tree_id: ORIGEN, name: 'Pizzería', engine: 'savia' }),
    listCredentials: async () => [CRED],
    estimateConversion: async () => ({ direccion: 'a_clasico', llamadas_estimadas: 5, unidades: 4 }),
    startConversion: async () => { throw new Error('no debía convertir'); },
  });
  const r = texto(await herramienta(client, 'treeflow_convert_bot').handler({ tree_id: ORIGEN, credential: 'cred-1', solo_estimar: true }));
  assert.match(r, /a determinista: ≈ 5 llamadas/);
});

test('hacia determinista, el resumen pide esperar el entrenamiento', () => {
  const r = resumenConversion(hecha({ direccion: 'a_clasico', entrenamiento: { estado: 'pendiente' } }));
  assert.match(r, /Entrenamiento: pendiente/);
  assert.match(r, /treeflow_get_training_status/);
});

test('get_conversion cancela sólo si sigue activa', async () => {
  let canceladas = 0;
  const client = clienteFalso({
    getConversion: async () => hecha(),
    cancelConversion: async () => { canceladas++; return hecha({ estado: 'cancelado' }); },
  });
  const r = texto(await herramienta(client, 'treeflow_get_conversion').handler({ conversion_id: 'conv-1', cancelar: true }));
  assert.equal(canceladas, 0);
  assert.match(r, /ya está hecho/);
});

test('el cliente desenvuelve {conversion} como lo devuelve el backend', async () => {
  const client = clienteFalso();
  client.client = {
    get: async (url) => ({ data: url.endsWith('/activa') ? { conversion: null } : { conversion: hecha() } }),
    post: async () => ({ data: { conversion: hecha({ estado: 'en_curso' }) } }),
  };
  assert.equal(await client.getActiveConversion(ORIGEN), null);
  assert.equal((await client.getConversion('conv-1')).estado, 'hecho');
  assert.equal((await client.startConversion(ORIGEN, { nombre: 'x', credential_id: 'c' })).estado, 'en_curso');
  assert.equal((await client.cancelConversion('conv-1')).conversion_id, 'conv-1');
});

test('el resumen dice cuántos casos se comportan igual, las diferencias y la suite', () => {
  const r = resumenConversion(hecha({ verificacion: {
    estado: 'hecha', casos: 10, iguales: 9, iguales_antes_de_corregir: 6,
    diferencias: [{ caso: 'Reservar mesa', esperado: 'herramientas: crear_reserva', obtenido: 'herramientas: ninguna' }], suite_id: 'suite-1', motivo: null,
  } }));
  assert.match(r, /9 de 10 casos se comportan igual que el original \(antes de corregir: 6\)/);
  assert.match(r, /Reservar mesa: esperado herramientas: crear_reserva · obtenido herramientas: ninguna/);
  assert.match(r, /Suite con los casos: suite-1/);
  assert.match(resumenConversion(hecha({ verificacion: { estado: 'omitida', motivo: 'el bot original no está entrenado' } })), /no se mapeó \(el bot original no está entrenado\)/);
});

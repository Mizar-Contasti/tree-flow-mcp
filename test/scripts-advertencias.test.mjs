// Un script de Python con error de sintaxis se guarda apagado: la herramienta debe decírselo al modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTools } from '../dist/catalog.js';
import { clienteFalso, texto } from './helpers.mjs';

test('save_script devuelve las advertencias de sintaxis y acepta language js', async () => {
  const guardado = [];
  const client = clienteFalso();
  client.client.get = async () => ({ data: { additionalFertilizers: [], scripts: guardado.at(-1) ?? [] } });
  client.client.post = async (_url, body) => {
    const scripts = body.scripts.map((s) => ({ ...s, enabled: false, status: 'error' }));
    guardado.push(scripts);
    return { data: { success: true, advertencias: [{ tipo: 'sintaxis', script_id: scripts[0].id, script: 'x', linea: 3, mensaje: 'invalid syntax' }] } };
  };
  const tool = buildTools(client).find((t) => t.name === 'treeflow_save_script');
  assert.ok(tool.inputSchema.properties.language.enum.includes('js'));
  const out = texto(await tool.handler({ tree_id: '11111111-2222-3333-4444-555555555555', name: 'x', code: 'def (', language: 'js' }));
  assert.match(out, /APAGADO/);
  assert.match(out, /línea 3\): invalid syntax/);
  assert.equal(guardado[0][0].language, 'js');
});

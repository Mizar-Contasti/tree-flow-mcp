// Los campos de un valor de entidad además de key y synonyms (p. ej. atributos) no se pierden al crear ni al editar.
// Prueban lo que envía el MCP; si el backend los guarda depende de él (hoy sólo guarda key y synonyms).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conHttp, texto } from './helpers.mjs';
import * as fx from './fixtures.mjs';

const rutaEntidad = (ent) => `/entities/${fx.TREE_ID}/${ent.id}`;

test('create_entity reenvía los campos del valor además de key y synonyms', async () => {
  const { tools, sent } = await conHttp({});
  const values = [
    ...fx.valoresMenu,
    { key: 'cheesecake', synonyms: ['pastel de queso'], atributos: { precio: 65, disponible: true } },
  ];
  await tools.create_entity.handler({ tree_id: fx.TREE_ID, entities: [{ name: 'menu', values }] });
  const { method, url, body } = sent.at(-1);
  assert.equal(method, 'POST');
  assert.equal(url, `/trees/${fx.TREE_ID}/entities`);
  assert.deepEqual(body.values, values);
});

test('create_entity acepta value como alias de key y asegura synonyms como lista sin perder extras', async () => {
  const { tools, sent } = await conHttp({});
  await tools.create_entity.handler({
    tree_id: fx.TREE_ID,
    entities: [{
      name: 'menu',
      values: [
        { value: 'café', synonyms: 'cafecito', atributos: { precio: 45 } },
        { value: 'té', atributos: { precio: 30 } },
        { value: 'agua', synonyms: null, atributos: { precio: 0 } },
      ],
    }],
  });
  const { body } = sent.at(-1);
  assert.deepEqual(body.values, [
    { key: 'café', synonyms: ['cafecito'], atributos: { precio: 45 } },
    { key: 'té', synonyms: [], atributos: { precio: 30 } },
    { key: 'agua', synonyms: [], atributos: { precio: 0 } },
  ]);
  assert.equal('value' in body.values[0], false, 'value se traduce a key, no se duplica');
});

test('update_entity con add_values y remove_values conserva los campos de los valores que quedan', async () => {
  const ent = fx.entidadMenu;
  const { tools, sent } = await conHttp({ [rutaEntidad(ent)]: ent });
  await tools.update_entity.handler({
    tree_id: fx.TREE_ID, entity_id: ent.id,
    add_values: [{ key: 'café', synonyms: ['café de olla'] }, { value: 'chocolate', atributos: { precio: 50 } }],
    remove_values: ['té'],
  });
  assert.deepEqual(sent.at(-1).body.values, [
    { ...fx.valoresMenu[0], synonyms: ['cafecito', 'café de olla'] },
    fx.valoresMenu[2],
    { key: 'chocolate', synonyms: [], atributos: { precio: 50 } },
  ]);
});

test('update_entity con add_values sobre un valor existente actualiza los campos enviados y conserva los demás', async () => {
  const ent = fx.entidadMenu;
  const { tools, sent } = await conHttp({ [rutaEntidad(ent)]: ent });
  await tools.update_entity.handler({
    tree_id: fx.TREE_ID, entity_id: ent.id,
    add_values: [{ key: 'café', synonyms: ['cafecito', 'café de olla'], atributos: { precio: 50 } }],
  });
  assert.deepEqual(sent.at(-1).body.values, [
    { ...fx.valoresMenu[0], synonyms: ['cafecito', 'café de olla'], atributos: { precio: 50 } },
    fx.valoresMenu[1],
    fx.valoresMenu[2],
  ]);
});

test('update_entity con values sustituye la lista pero conserva los campos de un valor existente al editar synonyms', async () => {
  const ent = fx.entidadMenu;
  const { tools, sent } = await conHttp({ [rutaEntidad(ent)]: ent });
  await tools.update_entity.handler({
    tree_id: fx.TREE_ID, entity_id: ent.id,
    values: [
      { value: 'café', synonyms: ['cafecito', 'café de olla'] },
      { key: 'té', synonyms: [], atributos: null },
      { key: 'chocolate', synonyms: [], atributos: { precio: 55 } },
    ],
  });
  assert.deepEqual(sent.at(-1).body.values, [
    { ...fx.valoresMenu[0], synonyms: ['cafecito', 'café de olla'] },
    { key: 'té', synonyms: [], atributos: null },
    { key: 'chocolate', synonyms: [], atributos: { precio: 55 } },
  ]);
});

test('update_entity sin mandar values (solo el nombre) reenvía los valores con todos sus campos', async () => {
  const ent = fx.entidadMenu;
  const { tools, sent } = await conHttp({ [rutaEntidad(ent)]: ent });
  await tools.update_entity.handler({ tree_id: fx.TREE_ID, entity_id: ent.id, name: 'menu_comida' });
  const { body } = sent.at(-1);
  assert.equal(body.name, 'menu_comida');
  assert.deepEqual(body.values, fx.valoresMenu);
});

test('get_detail de una entidad no añade campos de solo lectura y reenviar sus values conserva todos sus campos', async () => {
  const ent = { ...fx.entidadMenu, tree_id: fx.TREE_ID, created_at: '2026-01-01', updated_at: '2026-01-02' };
  const { tools, sent } = await conHttp({
    [`/trees/${fx.TREE_ID}/entities`]: [ent],
    [rutaEntidad(ent)]: ent,
  });
  const detail = JSON.parse(texto(await tools.get_detail.handler({ tree_id: fx.TREE_ID, tipo: 'entity', ref: 'menu' })));
  assert.deepEqual(detail.values, fx.valoresMenu);
  assert.equal(detail.created_at, undefined);
  assert.equal(detail.tree_id, undefined);

  await tools.update_entity.handler({ tree_id: fx.TREE_ID, entity_id: ent.id, values: detail.values });
  assert.deepEqual(sent.at(-1).body.values, fx.valoresMenu);
});

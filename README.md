# 🌲 Treeflow MCP Server

Conecta **Claude Desktop**, **Claude Code**, **Cursor** o cualquier cliente MCP directamente a tu plataforma **Treeflow** para administrar, diseñar, entrenar y diagnosticar chatbots inteligentes usando lenguaje natural.

---

## ⚡ Guía Rápida de Conexión (3 Pasos)

### Paso 1: Genera tu clave de API en Treeflow
1. Abre tu panel de **Treeflow** en el navegador.
2. Ve a **Cuentas** ➡️ Pestaña **Claves de API**.
3. Haz clic en **"Nueva Clave de API"**, asígnala a tu usuario y **copia la clave generada** (`tf_live_...`).

---

### Paso 2: Pega la configuración en Claude Desktop
Abre el archivo de configuración de Claude en tu computadora:

* 🪟 **Windows:** Presiona `Win + R`, pega `%APPDATA%\Claude\claude_desktop_config.json` y presiona Enter.
* 🍎 **Mac:** Abre `~/Library/Application Support/Claude/claude_desktop_config.json`

Pega el siguiente bloque dentro de `"mcpServers"` (reemplaza `TREEFLOW_API_KEY` con tu clave del Paso 1):

```json
{
  "mcpServers": {
    "treeflow": {
      "command": "npx",
      "args": ["-y", "github:Mizar-Contasti/tree-flow-mcp"],
      "env": {
        "TREEFLOW_URL": "http://localhost:8000",
        "TREEFLOW_API_KEY": "tf_live_tu_clave_aqui",
        "TREEFLOW_WORKSPACE_ID": "botsmexico"
      }
    }
  }
}
```

> **Nota:** Si tu Treeflow está en un servidor o dominio propio (ej. `https://api.midominio.com`), cambia `"TREEFLOW_URL"` por la URL de tu instancia.

| Variable | Qué es |
|---|---|
| `TREEFLOW_URL` | URL base de tu API de Treeflow (sin barra final). Default: `http://localhost:8000` |
| `TREEFLOW_API_KEY` | **Obligatoria.** La clave `tf_live_...` del Paso 1. El backend deriva de ella tu workspace y tu rol |
| `TREEFLOW_WORKSPACE_ID` | **Obligatoria.** El slug de tu workspace (el mismo con el que inicias sesión). Debe ser el dueño de la clave |
| `TREEFLOW_TOOLSETS` | Opcional. Qué grupos de herramientas cargar (ver abajo). Vacía: la base, capturas y respaldos |
| `TREEFLOW_EXPORT_DIR` | Opcional. Dónde guarda `treeflow_export_tree` los JSON. Default: `~/treeflow-exports` |

---

### Paso 3: Reinicia Claude Desktop y ¡listo!
Cierra y vuelve a abrir Claude Desktop. Verás el icono del martillo 🛠️ indicando que Treeflow está conectado.

---

## 🪶 Pensado para gastar pocos tokens

Cada vez que el modelo llama a una herramienta, el cliente le vuelve a mandar **todo**: el
catálogo de herramientas, las instrucciones y la conversación entera con cada resultado
anterior. Por eso este MCP:

- **Resume primero y da el detalle aparte.** `treeflow_get_tree_data` devuelve el bot en
  texto, por secciones (una línea por hoja, intención o entidad), y `treeflow_get_detail` da
  el detalle completo de una sola pieza.
- **IDs cortos y bots por nombre.** Los IDs salen con 8 caracteres y se aceptan así de
  vuelta; `tree_id` acepta también el nombre del bot.
- **Edita mandando sólo lo que cambia**, sin obligar a leer antes: el `config` de una hoja
  se combina por claves, y frases, valores y rutas se añaden o quitan con `add_` / `remove_`.
- **Crea en lote**: varias intenciones, entidades u hojas enlazadas en una llamada, y las
  hojas nuevas se conectan desde una existente en la misma llamada.
- **Responde corto**: las escrituras devuelven una línea con el ID; el entrenamiento espera,
  y con `probar` entrena y prueba en una llamada.
- **Carga sólo los grupos de herramientas que hacen falta.**

Medido con sesiones reales de Claude (Sonnet 5.5) sobre las mismas tareas
(`scripts/sesion-real.mjs`; detalle en [`docs/plan-eficiencia-tokens.md`](docs/plan-eficiencia-tokens.md)):

| Tarea | 1.1.0 | 1.2.0 | 1.3.0 |
|---|---|---|---|
| Explorar un bot de 148 hojas | 281,059 tokens · 8 llamadas · **no la resolvía** | 101,723 · 4 | **51,329 · 3** |
| Construir y probar una opción | 494,392 tokens · 10 llamadas | 154,268 · 7 | **58,096 · 4** |

### Grupos de herramientas

| Grupo | Por defecto | Qué trae |
|---|---|---|
| **base** | siempre | bots, ramas, hojas, intenciones, entidades, plantillas, detalle, borrar, guía, entrenar y simular |
| **capturas** | sí | las preguntas reutilizables del slot filling |
| **respaldos** | sí | snapshots, restaurar, exportar e importar |
| condiciones | no | las condiciones guardadas que varios nodos comparten |
| apis | no | las APIs y scripts que el bot ejecuta, sus pruebas y sus logs |
| sql | no | conexiones y consultas SQL a la base del cliente (PostgreSQL, MySQL, SQL Server) |
| pruebas | no | suites de prueba y sus ejecuciones |
| atencion | no | transferencia a humano y mesa de ayuda (sólo lectura) |
| historial | no | conversaciones reales, historial de cambios y de entrenamientos, y analíticas |
| admin | no | configuración del bot (umbrales, NLP), canales, voz, usuarios y credenciales |
| generativo | no | bots generativos (`engine: savia`): prompts con `@Nodo` y `#herramienta`, nodos, credencial y modelo de IA, diagnóstico y consumo |
| ambientes | no | ver Dev, QA y Prod de un bot y copiar entre ellos (sólo en instancias) |

- `"TREEFLOW_TOOLSETS": "apis,pruebas"` carga la base más esos grupos (sustituye a los de
  por defecto: si los quieres también, nómbralos).
- `"TREEFLOW_TOOLSETS": "todo"` carga las 79 herramientas.
- A mitad de una conversación, el modelo puede activar un grupo con
  `treeflow_enable_tools`. El servidor avisa al cliente (`tools/list_changed`); si tu
  cliente no recarga la lista, añade el grupo a la variable y reinícialo.

---

## 🛠️ Herramientas

### Base
* `treeflow_list_trees` / `treeflow_create_tree`: los bots del workspace (los generativos salen marcados, con su IA o «SIN credencial»). `create_tree` acepta `engine: "savia"`, `credential` y `model`. En las demás herramientas, `tree_id` acepta el nombre del bot.
* `treeflow_get_tree_data(secciones, rama)`: el bot por secciones (`canvas`, `ramas`, `intenciones`, `entidades`, `plantillas`); por defecto canvas e intenciones. `rama` limita el canvas a una.
* `treeflow_get_detail(tipo, ref)`: el detalle de una hoja, intención, entidad, plantilla, API o script, por ID o nombre.
* `treeflow_create_branch` / `treeflow_update_branch`: las ramas (flujos) del canvas. Una rama nueva trae su hoja Start.
* `treeflow_create_leaf` / `treeflow_update_leaf`: las hojas (también las reglas condicionales de Respuesta y Transición: ver «Condiciones»). `create_leaf` recibe una lista, las enlaza entre sí con `"ref:<ref>"` y las conecta desde una hoja existente con `connect`; `update_leaf` combina el config (una clave en `null` se borra) y acepta `add_routes` / `remove_routes`.
* `treeflow_create_intent` / `treeflow_update_intent`: intenciones NLU. `create_intent` recibe una lista; `update_intent` acepta `add_patterns` / `remove_patterns`. Cada parámetro es `{ parameterName, entity, required, prompt }`, con la entidad por nombre (`color`, `sys.number`): el MCP la resuelve a su ID.
* `treeflow_create_entity` / `treeflow_update_entity`: entidades. Igual, con `add_values` / `remove_values`.
* `treeflow_save_message_template`: plantillas de mensaje: un texto, o bloques enriquecidos (botones, tarjetas…) dentro de un `payload`.
* `treeflow_delete(tipo, ref)`: borra una rama, hoja, intención, entidad, plantilla, API, script, captura, transferencia, condición, prompt (bot generativo) o suite.
* `treeflow_trigger_training` / `treeflow_get_training_status`: reentrenar (espera a que termine; con `probar`, prueba mensajes al terminar) y consultar el estado. Si no hubo cambios desde el último entrenamiento no reentrena; `force: true` lo fuerza. Devuelve las `advertencias` del backend (referencias rotas: nodo que apunta a una intención o mensaje inexistente, intención con `@entidad` inexistente) en un bloque `ADVERTENCIAS`.
* Borrar y renombrar (backend 0.11.91): `treeflow_delete` de una intención conectada al flujo o de un mensaje usado por un nodo o captura falla con 400 y la lista de nodos (desconéctalos antes); renombrar intención, entidad o flujo con un nombre en uso da 409, y renombrar intención o entidad actualiza sus referencias. Los errores del backend llegan al modelo con su `detail` íntegro.
* Scripts con error de sintaxis (backend 0.11.92): `treeflow_save_script` devuelve las `advertencias` del backend — el script de Python se guardó **apagado** (`enabled=false`, estado `error`), con la línea y el mensaje — para que el modelo lo corrija y lo vuelva a guardar; `language` acepta también `js` y `nodejs`.
* `treeflow_simulate_message`: probar el bot, siguiendo una conversación con su `session_id`. En un bot generativo añade su depuración (ver «generativo»).
* `treeflow_guide(tema)`: referencia de plantillas, bloques enriquecidos, APIs, scripts, hojas, capturas y suites.

### Capturas
* `treeflow_list_captures` / `treeflow_get_capture` / `treeflow_save_capture`.

### Condiciones
* `treeflow_list_conditions` / `treeflow_save_condition`: las condiciones guardadas del bot (nombre, expresión, descripción y en cuántos nodos se usan). `save_condition` sin `condition_ref` crea; con él (ID o nombre) modifica y copia el cambio a todos los nodos que la usan. Se borran con `treeflow_delete(tipo: condition)`: las reglas que la usaban se quedan con su expresión.
* En un nodo, `config.respuestasCondicionales` (`{ name?, expression, messageTemplateId | messageText }`) y `config.rules` (Transición: `{ name?, expression, targetLeafId }`) se mandan con `create_leaf` / `update_leaf`. Gana la primera regla que se cumple; si ninguna, el mensaje o `nextLeafId` normal del nodo. Una regla puede llevar `condicion: "<nombre o ID>"` en vez de `expression`: el MCP la enlaza con la condición guardada y le pone el `id` que usa el editor. Una regla a medias no se guarda: el 422 del backend dice el nodo y lo que falta. Referencia y ejemplos de expresiones: `treeflow_guide("condiciones")`.

  Ejemplo: «si es mayor de edad, otro mensaje y otro camino».
  ```
  treeflow_enable_tools(["condiciones"])
  treeflow_save_condition(tree_id, name: "mayor", expression: "$edad >= 18")
  treeflow_update_leaf(leaf_id, branch_id, config: {
    respuestasCondicionales: [{ condicion: "mayor", messageText: "Bienvenido, adulto" }],   // qué dice
    rules: [{ condicion: "mayor", targetLeafId: "<nodo Adulto>" }],                           // a dónde va
    nextLeafId: "<nodo Menor>"                                                                // el «si no»
  })
  ```
  Expresiones: `$edad >= 18` · `$plan == "pro"` · `$n == 5` (compara número aunque esté guardado como texto) · `"vip" in $nota` · `$nombre.startswith("A")` · `$pagado == true` · `$ciudad == ""` · `$a > 1 and ($b == "x" or $c)`. El lenguaje es el de las plantillas, sin llaves.

  El MCP no lee ni enlaza la documentación web: todo lo que el modelo necesita va en `treeflow_guide`.
* `treeflow_update_tree(condicionales)` enciende o apaga «Agregar condicionales» del editor; las reglas funcionan igual apagado. `get_tree_data` muestra las reglas de cada hoja (`respuestas si:`, `reglas:`, `si no→`).

### sql
* `treeflow_list_sql`: las conexiones (sin contraseña: sólo si la tienen) y las consultas del bot, con su ID, estado y variables.
* `treeflow_save_sql_connection` / `treeflow_test_sql_connection`: la conexión a la base del cliente (`postgres`, `mysql` o `sqlserver`). Sin `password` al modificar se conserva la guardada, salvo que cambie el motor, host, puerto o usuario. La contraseña pasa por la conversación: si es delicada, que el usuario la escriba en Herramientas › SQL.
* `treeflow_save_sql_query` / `treeflow_test_sql_query`: la consulta. Las variables van como `{$email}` **sin comillas** y se mandan aparte como parámetros; cada salida toma una columna de la primera fila (o `total`, `afectadas`, `filas.0.col`). Probarla la ejecuta de verdad. Se usa en un nodo con su ID en `config.toolIds`, y sus salidas son `{$variables}` para mensajes y reglas.
* Se borran con `treeflow_delete(tipo: sql_query | sql_connection)`. `treeflow_guide("sql")` trae los ejemplos por motor.
* El backend sólo se conecta a direcciones públicas (nunca localhost ni la base de Treeflow; una instancia puede abrir su red privada).

### ambientes
* `treeflow_list_environments`: los tres ambientes de un bot, sus versiones, lo que espera al Admin y las últimas publicaciones.
* `treeflow_publish`: copia un ambiente a otro (con `confirm: true`; el destino queda igual al origen), `volver: true` devuelve un ambiente a su versión anterior y `cancelar` retira una solicitud. A Dev y QA se aplica en el acto; a **Prod queda pendiente hasta que la apruebe el Admin de la instancia**, que no se hace desde el MCP.
* Sólo en las instancias: en la nube (`saas`) `publish` se niega. En una instancia, `list_trees` muestra cada bot con su ambiente, y un nombre repetido se resuelve a **Dev**; `"Nombre@qa"` o `"Nombre@prod"` eligen otro. QA y Prod se editan como Dev (no son de sólo lectura): lo normal es trabajar en Dev y copiar.

### Respaldos
* `treeflow_list_backups` / `treeflow_create_backup`: snapshots del bot.
* `treeflow_restore_snapshot`: restaura un snapshot **sobrescribiendo el estado actual**; exige `confirm: true` y crea antes un snapshot de seguridad.
* `treeflow_export_tree`: guarda el bot completo en un JSON local y devuelve la ruta. `treeflow_import_tree`: crea un bot **nuevo** desde ese archivo.

### apis
* `treeflow_list_fertilizers`: el webhook principal, las APIs y los scripts.
* `treeflow_save_tool` / `treeflow_test_tool`: crear o modificar una API y probarla con el mismo ejecutor de la conversación.
* `treeflow_save_script` / `treeflow_test_script`: scripts Python o Node.js.
* `treeflow_list_tool_logs`: historial de ejecuciones.

### pruebas
* `treeflow_list_test_suites` / `treeflow_get_test_suite` / `treeflow_save_test_suite`, `treeflow_import_test_suite_csv` / `treeflow_export_test_suite_csv`.
* `treeflow_run_test_suite`: corre la suite y devuelve los totales y sólo lo que falló.
* `treeflow_list_test_runs` / `treeflow_get_test_run` / `treeflow_compare_test_runs`.

### atencion
* `treeflow_list_transfers` / `treeflow_save_transfer` / `treeflow_test_transfer`: transferencia a un asesor.
* `treeflow_get_live_chat_queue` / `treeflow_get_live_chat_history` / `treeflow_get_live_chat_session`: la mesa de ayuda, sólo lectura.

### historial
* `treeflow_list_conversations` / `treeflow_get_conversation`: las conversaciones reales del bot.
* `treeflow_list_change_history` (con `change_id`, el antes/después de un cambio), `treeflow_list_training_history`, `treeflow_get_conversation_analytics`.

### admin
* `treeflow_get_tree` / `treeflow_update_tree`: la configuración del bot (umbrales, modo NLP, orden de detección).
* `treeflow_list_integrations` / `treeflow_configure_integration`: canales. El token de Telegram se conecta desde el panel.
* `treeflow_get_voice_config` / `treeflow_update_voice_config`.
* `treeflow_list_users` / `treeflow_create_user` / `treeflow_update_user` / `treeflow_list_credentials`.

### generativo
Para bots con `engine: "savia"` (Treeflow Generativo): cada nodo es un `playbook` con un **prompt** que menciona lo que el modelo puede usar. La guía completa, con el flujo recomendado, es `treeflow_guide("generativo")`.

* `treeflow_save_credential` / `treeflow_list_models` / `treeflow_set_generative_ai`: la credencial de IA del workspace (sólo el admin escribe; la clave nunca vuelve), los modelos reales que ve y su asignación al bot (`credential`, `model`).
* `treeflow_list_prompts` / `treeflow_save_prompt`: los prompts. Al guardar, el MCP calcula los `enlaces` de cada mención y **avisa antes de que lo vea nadie** de lo que saldría en rojo en la interfaz: un `@Nodo` o `#herramienta` que no existe, una transferencia inexistente o desactivada, o una herramienta que un nodo que usa ese prompt no tiene activada. La validación local usa la misma normalización que el motor (`src/menciones.ts`, calcado de `core/savia/menciones.py`). `reemplazar` edita el texto sin reenviarlo entero.
* `treeflow_save_generative_node`: crea o modifica un nodo y su Funcionalidad: `prompt`, `activar` / `desactivar` (APIs, scripts y consultas SQL por nombre o ID; el MCP decide `toolIds` o `scriptIds`), `activar_mencionadas` (activa de golpe lo que el prompt menciona con `#`), `transferencia` y `tool_mappings`. Borrar un nodo: `treeflow_delete` tipo `leaf`; un prompt: tipo `prompt`.
* `treeflow_diagnose_generative`: por nodo, el prompt, a qué nodos pasa, las herramientas que ofrece (con las entradas obligatorias marcadas con `*`), las transferencias activas (las nombradas en el prompt más la de su Funcionalidad), lo que sale **en rojo**, lo activado que el prompt no menciona, los nodos inalcanzables y si falta la credencial.
* `treeflow_simulate_message` (ya existía): en un bot generativo añade modelo, nodo inicial y final, camino, herramientas llamadas con argumentos y resultado, tokens, motivo de fin y lo que se quedó en rojo; `ver_prompt: true` incluye el prompt de sistema. La depuración sólo llega al usuario que administra el bot.
* `treeflow_get_generative_usage`: tokens por día y por conversación.
* `treeflow_save_tool` / `treeflow_save_script`: las entradas aceptan `required`, `tipo` (`texto`, `numero`, `fecha`, `email`, `telefono`, `codigo`, `lista`) y `opciones`. `treeflow_save_transfer` ya crea las transferencias que un prompt nombra con `#transferir.Nombre`.
* `treeflow_convert_bot` / `treeflow_get_conversion`: crea un bot **nuevo** a partir de otro, en el motor contrario. De determinista a generativo, la IA agrupa intenciones y flujos en nodos y escribe sus prompts con las menciones ya validadas. De generativo a determinista, escribe intenciones (con al menos 5 frases), respuestas, parámetros y los pasos entre flujos, y encola el entrenamiento. El bot original no se toca. Las APIs, scripts, SQL y transferencias se copian sin IA y sin secretos, y el bot nuevo nace con los canales apagados. Usa la credencial de IA que elijas: `solo_estimar` dice antes cuántas llamadas hará. Antes de convertir conversa con el original usando casos de prueba generados (nunca conversaciones de clientes, y en ensayo: sus APIs no se ejecutan) para mapear qué herramienta, transferencia o cierre usa cada caso; el bot nuevo debe reproducirlo, y al final se repiten los casos contra él, se corrige una vez y se dice cuántos se comportan igual. Los casos quedan como suite de Pruebas. Al terminar, el resumen agrupa las advertencias (secretos que hay que volver a escribir, menciones quitadas, lo que no tiene equivalente) y lista los pasos de revisión: diagnóstico o entrenamiento, probar con `treeflow_simulate_message`, y publicar o encender canales sólo si el usuario lo pide. `cancelar` detiene la conversión sin dejar un bot a medias.

Menciones: `@Nodo` (pasar a otro nodo), `#herramienta`, `#transferir.Nombre_con_guiones_bajos` (la palabra cambia con el idioma del bot, el motor las acepta todas), `#terminar`, `#guardar` y `#opciones`. Flujo: crear el bot → credencial y modelo → prompts con menciones → activar la Funcionalidad → diagnosticar → conversar. Con una credencial de apiKey `fake_key`, un backend de desarrollo contesta con un simulador sin red ni gasto.

> El borrado de bots y de usuarios **no** se expone: son operaciones irreversibles que se hacen desde el panel de Treeflow. Tampoco se puede tomar, responder ni cerrar una atención de la mesa de ayuda.

---

## ✨ Bots generativos (pendiente de publicar: 1.5.0)

Sincroniza el MCP con Treeflow 0.11.85 (Treeflow Generativo). No rompe nada de la 1.4.0; `package.json` sigue en 1.4.0 hasta publicar.

| Nuevo | Qué es |
|---|---|
| grupo **generativo** | 8 herramientas (79 con `todo`): credencial y modelo de IA, prompts, nodos generativos, diagnóstico y consumo |
| `treeflow_create_tree` | `engine: "savia"`, `credential` y `model` |
| `treeflow_simulate_message` | depuración del turno generativo y `ver_prompt` |
| `treeflow_delete` tipo `prompt` | borra un prompt (si lo usa un nodo, el backend dice cuáles) |
| entradas de APIs y scripts | `required`, `tipo` y `opciones` se guardan tal cual las lee el motor |
| `treeflow_guide("generativo")` | sintaxis de menciones y flujo recomendado |
| `list_trees` / `get_tree_data` | marcan los bots generativos, su IA y los nodos con su prompt |

## ✨ Novedades de la 1.4.0 (sobre la 1.3.1)

Sincroniza el MCP con Treeflow 0.11.58 (condiciones, SQL, ambientes y el elemento «Separador»). No rompe nada de la 1.3.x.

| Nuevo | Qué es |
|---|---|
| grupo **condiciones** | `treeflow_list_conditions` y `treeflow_save_condition` (64 herramientas con `todo`) |
| `treeflow_delete` tipo `condition` | borra una condición guardada; acepta el nombre |
| reglas en `create_leaf` / `update_leaf` | `config.rules` y `config.respuestasCondicionales`; `condicion` por nombre o ID, y `id` automático |
| `treeflow_update_tree(condicionales)` | interruptor «Agregar condicionales» |
| `treeflow_guide("condiciones")` | cómo armar un flujo condicional y ejemplos de expresiones |
| `get_tree_data` / `treeflow_get_tree` | muestran las reglas de cada hoja y si el bot tiene condicionales |

También en la 1.4.0 (resto de lo que cambió en Treeflow 0.10.x–0.11.x):

| Nuevo | Qué es |
|---|---|
| grupo **sql** | 5 herramientas: conexiones y consultas a la base del cliente, con probar y guía por motor |
| grupo **ambientes** | `treeflow_list_environments` y `treeflow_publish` (sólo instancias); `tree_id` acepta `"Nombre@qa"` |
| `treeflow_simulate_message` | además dice qué scripts, APIs y SQL corrieron (entradas, las que llegaron vacías, salidas y su nombre en la sesión), qué regla de condición decidió y el recorrido por los nodos |
| variables de script | tipo `auto` (el valor tal cual llega) |
| `treeflow_update_tree` | `nlp_mode` es `basic` o `pro` (pro sólo Enterprise: otro plan recibe 403) |
| `treeflow_trigger_training` | si sigue esperando turno dice que está en la cola |
| bloque `message_break` | «Separador» en las respuestas enriquecidas: lo que va después sale en otra burbuja/mensaje (Treeflow 0.11.58) |
| guías | `treeflow_guide("sql")`, y más en `condiciones`, `hojas`, `scripts` y `plantillas` (límites, true/false, errores 422) |
| descripciones | transferencias (Telegram, webhook con adjuntos e `injected_context`), restaurar snapshot (qué restaura y qué conserva), regex de entidades |

Errores que el backend explica y el MCP pasa tal cual al modelo: 403 por plan (MCP en Free, scripts y NLP pro fuera de su plan), 409 (entrenamiento en curso, publicación), 422 (texto roto, regla a medias, SQL con la variable entre comillas) y 429 (límite por minuto: esperar).

No se expone a propósito: crear usuarios con contraseña, vincular el bot de Telegram de una transferencia y restaurar un respaldo por módulos (se hacen en el panel).

## 🔁 Cambios de la 1.3.0 que rompen con la 1.2.0

| Antes | Ahora |
|---|---|
| `list_branches`, `list_leafs`, `list_intents`, `list_entities`, `list_message_templates` | `get_tree_data` con `secciones` (y `rama`) |
| los IDs salían completos (36 caracteres) | salen con 8; los completos se siguen aceptando |
| `get_tree` / `update_tree` en la base | en el grupo **admin** |
| `list_conversations` / `get_conversation` en la base | en el grupo **historial** |

## 🔁 Cambios de la 1.2.0 que rompen con la 1.1.0

| Antes | Ahora |
|---|---|
| `create_tool` + `update_tool` (y lo mismo con script, capture, transfer, message_template, test_suite) | `save_tool` y compañía: sin ID crean, con ID modifican |
| `delete_branch`, `delete_leaf`, `delete_intent`… (10 herramientas) | `treeflow_delete(tree_id, tipo, ref)` |
| `create_leaf` con una hoja | `create_leaf` con `leaves: [...]` |
| `create_intent` / `create_entity` con una pieza | con `intents: [...]` / `entities: [...]` |
| `update_leaf` sustituía el `config` entero | lo combina con el guardado; necesita `branch_id` o `tree_id` (o `replace_config: true`) |
| `get_tree_data` y los `list_*` devolvían JSON completo | resúmenes en texto; el detalle con `get_detail` |
| `export_tree` devolvía el JSON en la conversación | lo guarda en un archivo; `import_tree` acepta `archivo` |
| `trigger_training` volvía al instante | espera a que termine, y fuerza por defecto |
| las 80 herramientas siempre cargadas | grupos: ver `TREEFLOW_TOOLSETS` |

---

## 🧪 Desarrollo

```sh
npm install
npm test                 # compila y corre las pruebas (sin red)
npm run medir            # cuánto pesa el catálogo; con --arbol "Nombre" mide también las lecturas
node scripts/e2e-dev.mjs # de punta a punta contra un backend real, sobre un bot de pruebas propio
node scripts/e2e-sql.mjs # las herramientas SQL contra una base real desechable (ver la cabecera del script)
node scripts/sesion-real.mjs --tarea explorar --etiqueta prueba   # una sesión real de Claude, medida
```

`scripts/sesion-real.mjs` le da una tarea a Claude con el MCP conectado, por el CLI de Claude
Code (`claude auth login` antes), y registra los tokens de cada llamada, las herramientas
usadas y lo que devolvió cada una. Con `--mcp <carpeta>` mide otra versión y con
`--comparar a.json b.json` pone dos corridas lado a lado. Gasta uso real de la cuenta;
`--tope` le pone un máximo en dólares.

`npm run medir -- --arbol` y `scripts/e2e-dev.mjs` leen la conexión de las variables de
entorno o de un `.env` en la raíz del repo (está en `.gitignore`). El de punta a punta crea
o reutiliza el bot "MCP pruebas (Claude)" y no toca ningún otro.

**El `dist/` va en el repo**: `npx github:…` ejecuta lo que hay commiteado, sin compilar.
Después de cambiar `src/`, corre `npm run build` y commitea `dist/` junto con el cambio.

### Validación de rutas

Cada llamada del cliente HTTP se valida contra el `openapi.json` real del backend, para que
ninguna herramienta apunte a una ruta inexistente:

```sh
npm run build
TREEFLOW_URL=https://api.tu-treeflow.com npm run validate:routes
```

Necesita un backend con Swagger/OpenAPI activo: el de producción lo apaga, usa el de desarrollo o `--spec`.

El script (`scripts/validate-routes.mjs`) extrae todas las llamadas de
`src/client/treeflowClient.ts`, las normaliza y las contrasta con las rutas y métodos que
expone el backend. Sale con código `1` si alguna ruta no existe o si el método no coincide.
También acepta un spec local:

```sh
node scripts/validate-routes.mjs --spec ./openapi.json
```

Córrelo antes de cada release y después de tocar el backend: es la red de seguridad contra
el desfase entre el MCP y la API.

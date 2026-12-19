/** Combina un config por claves de primer nivel: lo enviado pisa lo guardado y null lo quita. */
export declare function mergeConfig(current: Record<string, any>, patch: Record<string, any>): Record<string, any>;
/** Una ruta de un trigger_context: si llega esta intención (o evento), salta a esa hoja. */
export interface Route {
    name: string;
    targetLeafId: string;
    kind?: 'intent' | 'event';
}
/**
 * Añade o quita rutas de config.intents / config.events sin reescribir la lista: lo que hoy
 * obliga al modelo a leerla entera y devolverla con un elemento más. Una ruta con el mismo
 * nombre se redirige en vez de duplicarse. Los IDs nuevos siguen el formato del editor.
 */
export declare function editRoutes(config: Record<string, any>, add?: Route[], remove?: string[]): Record<string, any>;
/** Una condición guardada del bot (/api/condiciones). */
export interface ConditionInput {
    name?: string;
    expression?: string;
    description?: string | null;
}
/**
 * Deja las reglas de un config como las guarda el editor: cada una con su `id` (el editor lo usa de
 * clave) y, si trae `condicion` (nombre o ID de una condición guardada), con su `condicionId`.
 * `conditions` son las del bot; sólo hace falta si alguna regla nombra una. Devuelve una copia.
 */
export declare function normalizeRules(config: Record<string, any>, conditions?: any[]): Record<string, any>;
/** Aplica altas y bajas a una lista de textos sin duplicar ni tocar el resto. */
export declare function editList(current: string[], add?: string[], remove?: string[]): string[];
export interface IntentParamInput {
    parameterName?: string;
    entity?: string;
    required?: boolean;
    prompt?: string;
    [key: string]: any;
}
/** ¿Hay que consultar las entidades del bot para guardar estos parámetros? */
export declare function paramsNeedEntities(params?: IntentParamInput[]): boolean;
/**
 * Pasa los parámetros a la forma guardada, resolviendo la entidad por ID o por nombre.
 * Acepta también la forma guardada (copiada de treeflow_get_detail) y la vieja
 * { name: variable, entity_name }. Una entidad que no existe es error, no un parámetro vacío.
 */
export declare function normalizeIntentParams(params: IntentParamInput[] | undefined, entities?: any[]): {
    name: string;
    key: string;
    entityId: string;
    parameterName: string;
    required: boolean;
    prompt?: string;
}[];
export declare const RICH_BLOCK_TYPES: readonly ["paragraph", "image", "video", "audio", "file", "buttons", "quick_replies", "accordion", "dropdown", "location", "divider", "card", "carousel", "html", "message_break"];
/** Un bloque enriquecido con los campos que pone el editor al crearlo. */
export declare function normalizeBlock(block: any): Record<string, any>;
/**
 * Lleva las respuestas a la forma guardada. Corrige lo que un modelo suele mandar mal:
 * { type: 'text', text } en vez de value, y bloques sueltos en vez de dentro de un
 * payload (los seguidos del mismo canal forman un solo mensaje).
 */
export declare function normalizeTemplateResponses(responses: any[] | undefined): any[];
/** El texto de la plantilla, como lo calcula el editor: el del primer bloque de texto del canal general. */
export declare function defaultTemplateText(responses: any[] | undefined): string | undefined;
export interface ToolVariableInput {
    name: string;
    type?: 'auto' | 'string' | 'number' | 'boolean' | 'object' | 'array';
    description?: string;
    jsonPath?: string;
    testValue?: string;
    fallbackValue?: string;
    /** Entradas (bots generativos): si el motor debe tener el dato antes de llamar. Sin la clave: requerida si no hay fallbackValue. */
    required?: boolean;
    /** Entradas (bots generativos): qué clase de dato es; el motor lo valida antes de llamar a la API. Va aparte de `type`. */
    tipo?: 'texto' | 'numero' | 'fecha' | 'email' | 'telefono' | 'codigo' | 'lista';
    /** Entradas de tipo `lista`: los valores permitidos. */
    opciones?: string[];
}
export interface ToolInput {
    name?: string;
    description?: string;
    url?: string;
    method?: 'POST' | 'GET' | 'PATCH' | 'DELETE' | 'PUT' | 'QUERY';
    timeout?: number;
    body?: string;
    authType?: 'none' | 'basic' | 'bearer' | 'apiKey';
    authConfig?: Record<string, any>;
    inputVariables?: ToolVariableInput[];
    outputVariables?: ToolVariableInput[];
    enabled?: boolean;
    errorMessage?: Record<string, string>;
}
export interface ScriptInput {
    name?: string;
    description?: string;
    language?: 'python' | 'node' | 'nodejs' | 'javascript' | 'js';
    code?: string;
    timeout?: number;
    inputVariables?: ToolVariableInput[];
    outputVariables?: ToolVariableInput[];
    enabled?: boolean;
    errorMessage?: Record<string, string>;
}
export declare const MASK = "***";
export declare function maskSecrets<T>(value: T): T;
export declare function maskUrl(url: string): string;
/** Devuelve a la URL nueva los secretos que llegaron enmascarados, tomándolos de la guardada. */
export declare function unmaskUrl(next: string, saved: string | undefined): string;
/** Quita los valores enmascarados de un parche: un *** que vuelve del modelo no es un dato nuevo. */
export declare function withoutMasked<T extends Record<string, any>>(patch: T): Partial<T>;
export declare class TreeflowClient {
    private client;
    workspaceId: string;
    constructor();
    listTrees(): Promise<any>;
    private treesCache?;
    resolveTreeId(ref: string): Promise<string>;
    getTree(treeId: string): Promise<any>;
    getTreeData(treeId: string): Promise<{
        tree: any;
        branches: any;
        intents: any;
        entities: any;
        templates: any;
    }>;
    createTree(data: {
        name: string;
        description?: string;
        purpose?: string;
        primary_language?: string;
        engine?: 'clasico' | 'savia';
    }): Promise<any>;
    updateTree(treeId: string, data: Record<string, any>): Promise<any>;
    /** "saas" (app.tree-flow.com y dev: sin ambientes) o "instancia". */
    getEdition(): Promise<string>;
    getEnvironments(treeId: string): Promise<any>;
    listPublications(treeId: string): Promise<any[]>;
    publish(treeId: string, destino: string, nota?: string): Promise<any>;
    revertEnvironment(treeId: string, nota?: string): Promise<any>;
    cancelPublication(publicationId: string): Promise<any>;
    listBranches(treeId: string): Promise<any>;
    createBranch(treeId: string, data: {
        name: string;
        description?: string;
        is_default?: boolean;
    }): Promise<any>;
    getBranch(branchId: string): Promise<any>;
    updateBranch(branchId: string, data: {
        name?: string;
        description?: string;
        is_default?: boolean;
    }): Promise<any>;
    deleteBranch(branchId: string): Promise<any>;
    listLeafs(branchId: string): Promise<any>;
    createLeaf(branchId: string, data: {
        id?: string;
        name?: string;
        type: string;
        position_x?: number;
        position_y?: number;
        config?: any;
        is_start?: boolean;
    }): Promise<any>;
    findLeaf(leafId: string, where: {
        branchId?: string;
        treeId?: string;
    }): Promise<any>;
    updateLeaf(leafId: string, data: {
        name?: string;
        type?: string;
        position_x?: number;
        position_y?: number;
        config?: any;
        is_start?: boolean;
    }, options?: {
        branchId?: string;
        treeId?: string;
        replaceConfig?: boolean;
        addRoutes?: Route[];
        removeRoutes?: string[];
    }): Promise<any>;
    deleteLeaf(leafId: string): Promise<any>;
    listIntents(treeId: string): Promise<any>;
    /**
     * Los parámetros en la forma guardada. Las entidades del bot sólo se leen si algún
     * parámetro usa una propia (las de sistema no hacen falta), o se reciben ya leídas.
     */
    resolveIntentParams(treeId: string, params: IntentParamInput[] | undefined, knownEntities?: any[]): Promise<{
        name: string;
        key: string;
        entityId: string;
        parameterName: string;
        required: boolean;
        prompt?: string;
    }[]>;
    createIntent(treeId: string, data: {
        name: string;
        patterns: string[];
        entities?: IntentParamInput[];
        type?: string;
    }, knownEntities?: any[]): Promise<any>;
    getIntent(treeId: string, intentId: string): Promise<any>;
    updateIntent(treeId: string, intentId: string, data: {
        name?: string;
        patterns?: string[];
        entities?: IntentParamInput[];
        type?: string;
        add_patterns?: string[];
        remove_patterns?: string[];
    }): Promise<any>;
    deleteIntent(treeId: string, intentId: string): Promise<any>;
    listEntities(treeId: string): Promise<any>;
    createEntity(treeId: string, data: {
        name: string;
        type?: string;
        values?: any[];
        pattern?: string;
    }): Promise<any>;
    getEntity(treeId: string, entityId: string): Promise<any>;
    updateEntity(treeId: string, entityId: string, data: {
        name?: string;
        type?: string;
        values?: any[];
        pattern?: string;
        add_values?: any[];
        remove_values?: string[];
    }): Promise<any>;
    deleteEntity(treeId: string, entityId: string): Promise<any>;
    listMessageTemplates(treeId: string): Promise<any>;
    createMessageTemplate(treeId: string, data: {
        name: string;
        text?: string;
        description?: string;
        responses?: any[];
    }): Promise<any>;
    getMessageTemplate(templateId: string): Promise<any>;
    updateMessageTemplate(templateId: string, data: {
        name?: string;
        text?: string;
        description?: string;
        responses?: any[];
    }): Promise<any>;
    deleteMessageTemplate(templateId: string): Promise<any>;
    listFertilizers(treeId: string): Promise<any>;
    updateFertilizerConfig(treeId: string, data: any): Promise<any>;
    private loadFertilizerConfig;
    private saveFertilizerConfig;
    private pickById;
    createTool(treeId: string, input: ToolInput & {
        name: string;
        url: string;
    }): Promise<any>;
    updateTool(treeId: string, toolId: string, patch: ToolInput & {
        status?: string;
    }): Promise<any>;
    deleteTool(treeId: string, toolId: string): Promise<{
        deleted: any;
        name: any;
    }>;
    /** Prueba la herramienta guardada con el mismo ejecutor que usa la conversación. */
    testTool(treeId: string, toolId: string, testValues?: Record<string, string>): Promise<any>;
    createScript(treeId: string, input: ScriptInput & {
        name: string;
        code: string;
    }): Promise<any>;
    updateScript(treeId: string, scriptId: string, patch: ScriptInput & {
        status?: string;
    }): Promise<any>;
    deleteScript(treeId: string, scriptId: string): Promise<{
        deleted: any;
        name: any;
    }>;
    /** Ejecuta el script guardado en caliente. */
    testScript(treeId: string, scriptId: string, testValues?: Record<string, string>): Promise<any>;
    listToolLogs(treeId: string, params?: {
        limit?: number;
        offset?: number;
        success?: boolean;
        tool_name?: string;
        search?: string;
        date_from?: string;
        date_to?: string;
    }): Promise<any>;
    getSql(treeId: string): Promise<{
        conexiones: any[];
        consultas: any[];
    }>;
    saveSqlConnections(treeId: string, conexiones: any[]): Promise<{
        conexiones: any[];
        consultas: any[];
    }>;
    saveSqlQueries(treeId: string, consultas: any[]): Promise<{
        conexiones: any[];
        consultas: any[];
    }>;
    testSqlConnection(treeId: string, conexion: Record<string, any>): Promise<any>;
    testSqlQuery(treeId: string, consulta: Record<string, any>): Promise<any>;
    /** Por ID, o por nombre sin distinguir mayúsculas. `kind` sólo para el mensaje. */
    findSql<T extends Record<string, any>>(items: T[], ref: string, key: 'nombre' | 'name', kind: string): T;
    saveSqlConnection(treeId: string, ref: string | undefined, fields: Record<string, any>): Promise<any>;
    saveSqlQuery(treeId: string, ref: string | undefined, fields: Record<string, any>): Promise<any>;
    deleteSql(treeId: string, kind: 'consulta' | 'conexión', ref: string): Promise<{
        deleted: any;
        name: any;
    }>;
    listConditions(treeId: string): Promise<any>;
    getCondition(conditionId: string): Promise<any>;
    createCondition(treeId: string, data: {
        name: string;
        expression: string;
        description?: string;
    }): Promise<any>;
    updateCondition(conditionId: string, patch: ConditionInput): Promise<any>;
    deleteCondition(conditionId: string): Promise<any>;
    findCondition(treeId: string, ref: string): Promise<any>;
    listCaptures(treeId: string): Promise<any>;
    getCapture(treeId: string, ref: string): Promise<any>;
    createCapture(treeId: string, data: Record<string, any>): Promise<any>;
    updateCapture(treeId: string, ref: string, patch: Record<string, any>): Promise<any>;
    deleteCapture(treeId: string, ref: string): Promise<any>;
    listTransfers(treeId: string): Promise<any>;
    createTransfer(treeId: string, data: Record<string, any>): Promise<any>;
    updateTransfer(treeId: string, configId: string, patch: Record<string, any>): Promise<any>;
    deleteTransfer(treeId: string, configId: string): Promise<any>;
    testTransfer(treeId: string, configId: string, data?: Record<string, any>): Promise<any>;
    getLiveChatQueue(treeId?: string): Promise<any>;
    getLiveChatHistory(params?: {
        tree_id?: string;
        desde?: string;
        hasta?: string;
        estado?: string;
        q?: string;
        limit?: number;
        offset?: number;
    }): Promise<any>;
    getLiveChatSession(sessionId: string): Promise<any>;
    listTestSuites(treeId: string): Promise<any>;
    createTestSuite(treeId: string, data: {
        name: string;
        description?: string;
        cases?: any[];
    }): Promise<any>;
    getTestSuite(suiteId: string): Promise<any>;
    updateTestSuite(suiteId: string, data: {
        name?: string;
        description?: string;
        cases?: any[];
    }): Promise<any>;
    deleteTestSuite(suiteId: string): Promise<any>;
    importTestSuiteCsv(suiteId: string, csv: string, modo?: 'reemplazar' | 'agregar'): Promise<any>;
    exportTestSuiteCsv(suiteId: string): Promise<string>;
    runTestSuite(suiteId: string, ensayo?: boolean): Promise<any>;
    listTestRuns(suiteId: string, limit?: number): Promise<any>;
    getTestRun(runId: string): Promise<any>;
    compareTestRuns(runId: string, otherRunId: string): Promise<any>;
    getConversationAnalytics(treeId: string, params?: {
        start_date?: number;
        end_date?: number;
        intent?: string;
        branch?: string;
        include_console?: boolean;
        max_depth?: number;
    }): Promise<any>;
    exportTree(treeId: string, includeConversations?: boolean): Promise<any>;
    /** Crea un árbol NUEVO a partir de un export; no toca el existente. */
    importTree(backup: Record<string, any>, options?: Record<string, any>): Promise<any>;
    restoreSnapshot(treeId: string, snapshotId: string): Promise<any>;
    listIntegrations(treeId: string): Promise<{
        tree_id: string;
        injertos: any;
    }>;
    configureIntegration(treeId: string, integrationKey: string, enabled: boolean, config?: any): Promise<any>;
    getVoiceConfig(treeId: string): Promise<any>;
    updateVoiceConfig(treeId: string, data: Record<string, any>): Promise<any>;
    triggerTraining(treeId: string, force?: boolean): Promise<any>;
    /**
     * Entrena y espera a que termine, para que el modelo no tenga que consultar el estado
     * una y otra vez (cada consulta es otra llamada que reenvía toda la conversación).
     */
    trainAndWait(treeId: string, options?: {
        force?: boolean;
        timeoutMs?: number;
        pollMs?: number;
    }): Promise<{
        outcome: "skipped";
        queued: any;
        status: any;
        last?: undefined;
        seconds?: undefined;
    } | {
        outcome: "running" | "finished";
        queued: any;
        status: any;
        last: any;
        seconds: number;
    }>;
    getTrainingStatus(treeId: string): Promise<any>;
    listTrainingHistory(treeId: string, page?: number, pageSize?: number): Promise<any>;
    simulateChatMessage(treeId: string, message: string, sessionId?: string): Promise<any>;
    listConversations(treeId: string, params?: {
        limit?: number;
        offset?: number;
        intent?: string;
        message?: string;
        start_date?: number;
        end_date?: number;
    }): Promise<any>;
    getConversation(treeId: string, sessionId: string): Promise<any>;
    listChangeHistory(treeId: string, params?: {
        limit?: number;
        offset?: number;
        entity_type?: string;
        action?: string;
    }): Promise<any>;
    listBackups(treeId: string): Promise<any>;
    createBackup(treeId: string, note?: string): Promise<any>;
    listUsers(): Promise<any>;
    createUser(data: {
        username?: string;
        email: string;
        role: string;
        name?: string;
    }): Promise<any>;
    updateUser(userId: string, data: {
        role?: string;
        is_active?: boolean;
    }): Promise<any>;
    listCredentials(): Promise<any>;
    /** Empieza a convertir el bot (202): el trabajo corre en el servidor y se sigue con getConversion. */
    startConversion(treeId: string, data: {
        nombre: string;
        credential_id: string;
        modelo?: string;
        idioma?: string;
        asignar_credencial?: boolean;
        entrenar?: boolean;
    }): Promise<any>;
    /** Cuántas llamadas a la IA haría la conversión, sin llamarla. */
    estimateConversion(treeId: string, credentialId: string): Promise<any>;
    /** La conversión en curso de ese bot, o null. */
    getActiveConversion(treeId: string): Promise<any>;
    getConversion(conversionId: string): Promise<any>;
    cancelConversion(conversionId: string): Promise<any>;
    /** Los prompts del bot, con los nodos que usa cada uno (`usado_por`). */
    listPrompts(treeId: string): Promise<any[]>;
    createPrompt(treeId: string, data: {
        nombre: string;
        texto?: string;
        enlaces?: any[];
    }): Promise<any>;
    updatePrompt(promptId: string, data: {
        nombre?: string;
        texto?: string;
        enlaces?: any[];
    }): Promise<any>;
    deletePrompt(promptId: string): Promise<any>;
    /** Tokens del bot en los últimos `dias`: total, por día y por conversación. */
    getGenerativeUsage(treeId: string, dias?: number): Promise<any>;
    /** Crea (sin id) o modifica una credencial de IA. Sólo el admin del workspace escribe. */
    saveCredential(credentialId: string | undefined, data: {
        name?: string;
        provider_type?: string;
        config?: Record<string, any>;
    }): Promise<any>;
    /** Los modelos de chat que una credencial guardada ve en su proveedor (la clave no sale del servidor). */
    listModels(credentialId: string, providerType: string): Promise<any>;
}

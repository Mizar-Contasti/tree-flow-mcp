import { TreeflowClient } from '../client/treeflowClient.js';
export interface BotGenerativo {
    tree: any;
    branches: any[];
    prompts: any[];
    http: any[];
    scripts: any[];
    sql: any[];
    transfers: any[];
}
/** Lee de una vez todo lo que hace falta para razonar sobre un bot generativo. */
export declare function leerBot(client: TreeflowClient, treeId: string): Promise<BotGenerativo>;
export interface InformeNodo {
    linea: string[];
    problemas: string[];
    nodosMencionados: string[];
}
/** Lo que un nodo ofrece al modelo y lo que le sale en rojo, calculado con las mismas reglas que el motor. */
export declare function informeDeNodo(bot: BotGenerativo, leaf: any): InformeNodo;
export declare function diagnosticoTexto(bot: BotGenerativo, credencial?: {
    name: string;
    provider_type: string;
} | null): string;
/** Lo que el motor generativo dejó en `debug_llm`: camino, herramientas con argumentos y resultados, tokens y motivo. */
export declare function depuracionGenerativa(d: any, opts?: {
    verPrompt?: boolean;
    consumo?: any;
}): string[];
export declare function credencialPorRef(client: TreeflowClient, ref: string): Promise<any>;
/** Para treeflow_create_tree: la credencial y el modelo de un bot recién creado. */
export declare function asignarIa(client: TreeflowClient, treeId: string, credential?: string, model?: string): Promise<any>;
export declare function registerGenerativeTools(client: TreeflowClient): ({
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            credential_id: {
                type: string;
                description: string;
            };
            name: {
                type: string;
                description: string;
            };
            provider_type: {
                type: string;
                description: string;
            };
            api_key: {
                type: string;
            };
            base_url: {
                type: string;
                description: string;
            };
            credential?: undefined;
            tree_id?: undefined;
            model?: undefined;
            prompt?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required?: undefined;
    };
    handler: (a: any) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            credential: {
                type: string;
                description: string;
            };
            tree_id: {
                type: string;
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            model?: undefined;
            prompt?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required?: undefined;
    };
    handler: (a: {
        credential?: string;
        tree_id?: string;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            credential: {
                type: string;
                description: string;
            };
            model: {
                type: string;
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            prompt?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required: string[];
    };
    handler: (a: {
        tree_id: string;
        credential?: string;
        model?: string;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            prompt: {
                type: string;
                description: string;
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            credential?: undefined;
            model?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required: string[];
    };
    handler: (a: {
        tree_id: string;
        prompt?: string;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            prompt_id: {
                type: string;
                description: string;
            };
            nombre: {
                type: string;
                description: string;
            };
            texto: {
                type: string;
                description: string;
            };
            reemplazar: {
                type: string;
                description: string;
                items: {
                    type: string;
                    properties: {
                        de: {
                            type: string;
                        };
                        a: {
                            type: string;
                        };
                    };
                    required: string[];
                };
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            credential?: undefined;
            model?: undefined;
            prompt?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required: string[];
    };
    handler: (a: any) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            node_id: {
                type: string;
                description: string;
            };
            rama: {
                type: string;
                description: string;
            };
            name: {
                type: string;
                description: string;
            };
            prompt: {
                type: string;
                description: string;
            };
            activar: {
                type: string;
                items: {
                    type: string;
                };
                description: string;
            };
            desactivar: {
                type: string;
                items: {
                    type: string;
                };
            };
            activar_mencionadas: {
                type: string;
                description: string;
            };
            transferencia: {
                type: string;
                description: string;
            };
            tool_mappings: {
                type: string;
                description: string;
            };
            is_start: {
                type: string;
            };
            position_x: {
                type: string;
            };
            position_y: {
                type: string;
            };
            credential_id?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            credential?: undefined;
            model?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            dias?: undefined;
        };
        required: string[];
    };
    handler: (a: any) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            credential?: undefined;
            model?: undefined;
            prompt?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
            dias?: undefined;
        };
        required: string[];
    };
    handler: (a: {
        tree_id: string;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
} | {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
            };
            dias: {
                type: string;
                description: string;
            };
            credential_id?: undefined;
            name?: undefined;
            provider_type?: undefined;
            api_key?: undefined;
            base_url?: undefined;
            credential?: undefined;
            model?: undefined;
            prompt?: undefined;
            prompt_id?: undefined;
            nombre?: undefined;
            texto?: undefined;
            reemplazar?: undefined;
            node_id?: undefined;
            rama?: undefined;
            activar?: undefined;
            desactivar?: undefined;
            activar_mencionadas?: undefined;
            transferencia?: undefined;
            tool_mappings?: undefined;
            is_start?: undefined;
            position_x?: undefined;
            position_y?: undefined;
        };
        required: string[];
    };
    handler: (a: {
        tree_id: string;
        dias?: number;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
})[];

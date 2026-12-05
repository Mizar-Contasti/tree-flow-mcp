import { TreeflowClient } from '../client/treeflowClient.js';
import { Section } from './resumen.js';
export declare function registerTreeTools(client: TreeflowClient): ({
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id?: undefined;
            secciones?: undefined;
            rama?: undefined;
            name?: undefined;
            description?: undefined;
            purpose?: undefined;
            primary_language?: undefined;
            engine?: undefined;
            credential?: undefined;
            model?: undefined;
            webhook_url?: undefined;
            nlp_mode?: undefined;
            sentiment_analysis_enabled?: undefined;
            ml_confidence_threshold?: undefined;
            fuzzy_confidence_threshold?: undefined;
            mode?: undefined;
            condicionales?: undefined;
        };
        required?: undefined;
    };
    handler: () => Promise<{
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
                description: string;
            };
            secciones?: undefined;
            rama?: undefined;
            name?: undefined;
            description?: undefined;
            purpose?: undefined;
            primary_language?: undefined;
            engine?: undefined;
            credential?: undefined;
            model?: undefined;
            webhook_url?: undefined;
            nlp_mode?: undefined;
            sentiment_analysis_enabled?: undefined;
            ml_confidence_threshold?: undefined;
            fuzzy_confidence_threshold?: undefined;
            mode?: undefined;
            condicionales?: undefined;
        };
        required: string[];
    };
    handler: (args: {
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
                description: string;
            };
            secciones: {
                type: string;
                items: {
                    type: string;
                    enum: ("canvas" | "ramas" | "intenciones" | "entidades" | "plantillas")[];
                };
            };
            rama: {
                type: string;
                description: string;
            };
            name?: undefined;
            description?: undefined;
            purpose?: undefined;
            primary_language?: undefined;
            engine?: undefined;
            credential?: undefined;
            model?: undefined;
            webhook_url?: undefined;
            nlp_mode?: undefined;
            sentiment_analysis_enabled?: undefined;
            ml_confidence_threshold?: undefined;
            fuzzy_confidence_threshold?: undefined;
            mode?: undefined;
            condicionales?: undefined;
        };
        required: string[];
    };
    handler: (args: {
        tree_id: string;
        secciones?: Section[];
        rama?: string;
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
            name: {
                type: string;
                description: string;
            };
            description: {
                type: string;
                description: string;
            };
            purpose: {
                type: string;
                description: string;
            };
            primary_language: {
                type: string;
                description: string;
            };
            engine: {
                type: string;
                enum: string[];
                description: string;
            };
            credential: {
                type: string;
                description: string;
            };
            model: {
                type: string;
                description: string;
            };
            tree_id?: undefined;
            secciones?: undefined;
            rama?: undefined;
            webhook_url?: undefined;
            nlp_mode?: undefined;
            sentiment_analysis_enabled?: undefined;
            ml_confidence_threshold?: undefined;
            fuzzy_confidence_threshold?: undefined;
            mode?: undefined;
            condicionales?: undefined;
        };
        required: string[];
    };
    handler: (args: {
        name: string;
        description?: string;
        purpose?: string;
        primary_language?: string;
        engine?: "clasico" | "savia";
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
                description: string;
            };
            name: {
                type: string;
                description: string;
            };
            description: {
                type: string;
                description: string;
            };
            purpose: {
                type: string;
                description: string;
            };
            webhook_url: {
                type: string;
                description: string;
            };
            nlp_mode: {
                type: string;
                enum: string[];
                description: string;
            };
            sentiment_analysis_enabled: {
                type: string;
                description: string;
            };
            ml_confidence_threshold: {
                type: string;
                description: string;
            };
            fuzzy_confidence_threshold: {
                type: string;
                description: string;
            };
            mode: {
                type: string;
                description: string;
            };
            condicionales: {
                type: string;
                description: string;
            };
            secciones?: undefined;
            rama?: undefined;
            primary_language?: undefined;
            engine?: undefined;
            credential?: undefined;
            model?: undefined;
        };
        required: string[];
    };
    handler: (args: {
        tree_id: string;
        [key: string]: any;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
})[];

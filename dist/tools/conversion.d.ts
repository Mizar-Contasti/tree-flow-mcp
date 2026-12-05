import { TreeflowClient } from '../client/treeflowClient.js';
/** El estado de una conversión en texto, con lo que falta revisar si ya terminó. */
export declare function resumenConversion(c: any): string;
export declare function registerConversionTools(client: TreeflowClient): ({
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            tree_id: {
                type: string;
                description: string;
            };
            credential: {
                type: string;
                description: string;
            };
            nombre: {
                type: string;
                description: string;
            };
            modelo: {
                type: string;
                description: string;
            };
            idioma: {
                type: string;
                description: string;
            };
            asignar_credencial: {
                type: string;
                description: string;
            };
            entrenar: {
                type: string;
                description: string;
            };
            solo_estimar: {
                type: string;
                description: string;
            };
            esperar_segundos: {
                type: string;
                description: string;
            };
            conversion_id?: undefined;
            cancelar?: undefined;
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
            conversion_id: {
                type: string;
            };
            tree_id: {
                type: string;
                description: string;
            };
            esperar_segundos: {
                type: string;
                description: string;
            };
            cancelar: {
                type: string;
            };
            credential?: undefined;
            nombre?: undefined;
            modelo?: undefined;
            idioma?: undefined;
            asignar_credencial?: undefined;
            entrenar?: undefined;
            solo_estimar?: undefined;
        };
        required?: undefined;
    };
    handler: (a: {
        conversion_id?: string;
        tree_id?: string;
        esperar_segundos?: number;
        cancelar?: boolean;
    }) => Promise<{
        content: {
            type: string;
            text: string;
        }[];
    }>;
})[];

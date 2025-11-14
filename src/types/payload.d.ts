declare module 'payload/types' {
  export interface CollectionConfig {
    slug: string;
    auth?: boolean | {
      forgotPassword?: {
        generateEmailHTML: (args: { req: any; token: string; user: any }) => string;
      };
    };
    access?: {
      create?: any;
      read?: any;
      update?: any;
      delete?: any;
    };
    fields: any[];
    timestamps?: boolean;
  }

  export interface Access {
    (args: { req: { user: any } }): boolean | Record<string, any>;
  }

  export interface User {
    id: string;
    email: string;
    roles?: string[];
    [key: string]: any;
  }

  export type AccessControl = (args: { req: { user: User | null } }) => boolean | Record<string, any>;
}

declare module 'payload/config' {
  import { CollectionConfig } from 'payload/types';
  
  export interface Config {
    serverURL?: string;
    admin: {
      user: string;
      bundler: any;
      meta?: {
        titleSuffix?: string;
        favicon?: string;
        ogImage?: string;
      };
    };
    editor: any;
    collections: CollectionConfig[];
    globals: any[];
    typescript?: {
      outputFile: string;
    };
    graphQL?: {
      schemaOutputFile: string;
    };
    plugins: any[];
    db: any;
    secret: string;
    cors?: string[];
    csrf?: string[];
  }

  export function buildConfig(config: Config): Config;
}

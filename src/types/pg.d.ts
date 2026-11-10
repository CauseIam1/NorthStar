declare module 'pg' {
  import { EventEmitter } from 'events';

  export interface ClientConfig {
    user?: string;
    password?: string;
    host?: string;
    port?: number;
    database?: string;
    connectionString?: string;
    ssl?: boolean | object;
    application_name?: string;
    keepAlive?: boolean;
    statement_timeout?: number;
    query_timeout?: number;
    idle_in_transaction_session_timeout?: number;
  }

  export interface QueryResult {
    rows: any[];
    rowCount: number;
    command: string;
    fields: FieldDef[];
  }

  export interface FieldDef {
    name: string;
    tableID: number;
    columnID: number;
    dataTypeID: number;
    dataTypeSize: number;
    dataTypeModifier: number;
    format: string;
  }

  export class Client extends EventEmitter {
    constructor(config?: ClientConfig);
    connect(): Promise<void>;
    query(queryText: string, values?: any[]): Promise<QueryResult>;
    end(): Promise<void>;
    release(): void;
  }

  export class Pool {
    constructor(config?: ClientConfig);
    connect(): Promise<Client>;
    query(queryText: string, values?: any[]): Promise<QueryResult>;
    end(): Promise<void>;
  }
}
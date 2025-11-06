// src/env.d.ts
// Minimal ambient types so TypeScript does not complain.
interface Ai {
  run(model: string, input: any): Promise<any>;
}
interface DurableObjectState {
  storage: DurableObjectStorage;
}
interface DurableObjectStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put(key: string, value: any): Promise<void>;
}
interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}
interface DurableObjectId {}
interface DurableObjectStub {
  fetch(input: string | Request, init?: RequestInit): Promise<Response>;
}
interface Workflow {
  start(params?: any): Promise<void>;
}
interface WorkflowStep {
  do<T>(name: string, fn: () => Promise<T>): Promise<T>;
  sleep(name: string, duration: string): Promise<void>;
}
declare class WorkflowEntrypoint {
  run(event: any, step: WorkflowStep): Promise<void>;
}
declare const ExportedHandler: any;

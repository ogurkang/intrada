/** PostgREST zinciri — üretilmiş `Database` tiplerinde henüz olmayan tablolar için. */

type PgError = { message: string } | null

export interface SchemaGapQuery extends PromiseLike<{
  data: unknown
  error: PgError
  count?: number | null
}> {
  select(columns: string, options?: { count?: 'exact'; head?: boolean }): SchemaGapQuery
  insert(values: Record<string, unknown> | Record<string, unknown>[]): SchemaGapQuery
  update(values: Record<string, unknown>): SchemaGapQuery
  upsert(
    values: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string },
  ): SchemaGapQuery
  delete(): SchemaGapQuery
  eq(column: string, value: unknown): SchemaGapQuery
  neq(column: string, value: unknown): SchemaGapQuery
  in(column: string, values: readonly unknown[]): SchemaGapQuery
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): SchemaGapQuery
  limit(count: number): SchemaGapQuery
  maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: PgError }>
  single(): Promise<{ data: Record<string, unknown>; error: PgError }>
}

export type SchemaGapClient = {
  from(relation: string): SchemaGapQuery
}

export function schemaGapClient(client: object): SchemaGapClient {
  return client as unknown as SchemaGapClient
}
// Généré par scripts/generate-n8n-v3-node.ts depuis lib/mcp/v3/n8n-fields.ts : ne pas modifier ici.
/**
 * Les champs du node n8n 1.0.0 (K3, D-09), tirés du schéma d'entrée de chaque outil du registre. Pur : utilisé par
 * le générateur (`scripts/generate-n8n-v3-node.ts`) et testé. Les types que n8n sait afficher deviennent des champs ;
 * le reste (objets, listes d'objets) devient un champ JSON. Les arguments en plus passent par « Arguments (JSON) ».
 */

export type N8nFieldKind = 'string' | 'number' | 'boolean' | 'options' | 'list' | 'json' | 'dateTime'

export interface N8nField {
  name: string
  kind: N8nFieldKind
  required: boolean
  description: string
  options?: string[]
  default?: string | number | boolean
}

type Schema = {
  type?: string | string[]
  enum?: unknown[]
  format?: string
  description?: string
  default?: unknown
  items?: Schema
  anyOf?: Schema[]
  properties?: Record<string, Schema>
  required?: string[]
}

/** Retire `null` d'un `anyOf` (champ facultatif nullable) : il reste le vrai type. */
function unwrap(schema: Schema): Schema {
  if (schema.anyOf) {
    const rest = schema.anyOf.filter((s) => s.type !== 'null')
    if (rest.length === 1) return { ...rest[0]!, description: schema.description ?? rest[0]!.description, default: schema.default ?? rest[0]!.default }
  }
  if (Array.isArray(schema.type)) {
    const rest = schema.type.filter((t) => t !== 'null')
    if (rest.length === 1) return { ...schema, type: rest[0] }
  }
  return schema
}

export function fieldOf(name: string, raw: Schema, required: boolean): N8nField {
  const s = unwrap(raw)
  const base = { name, required, description: (s.description ?? '').slice(0, 300) }
  const def = s.default
  if (Array.isArray(s.enum) && s.enum.every((v) => typeof v === 'string')) {
    return { ...base, kind: 'options', options: s.enum as string[], ...(typeof def === 'string' ? { default: def } : {}) }
  }
  if (s.type === 'string') return { ...base, kind: s.format === 'date-time' ? 'dateTime' : 'string', ...(typeof def === 'string' ? { default: def } : {}) }
  if (s.type === 'number' || s.type === 'integer') return { ...base, kind: 'number', ...(typeof def === 'number' ? { default: def } : {}) }
  if (s.type === 'boolean') return { ...base, kind: 'boolean', ...(typeof def === 'boolean' ? { default: def } : {}) }
  if (s.type === 'array' && s.items && unwrap(s.items).type === 'string' && !unwrap(s.items).enum) return { ...base, kind: 'list' }
  return { ...base, kind: 'json' }
}

export function fieldsOf(schema: Record<string, unknown>): N8nField[] {
  const s = schema as Schema
  const required = new Set(s.required ?? [])
  return Object.entries(s.properties ?? {}).map(([name, prop]) => fieldOf(name, prop, required.has(name)))
}

/**
 * Valeurs saisies dans n8n → arguments de l'outil. Une liste s'écrit « a, b » ; un JSON s'écrit en texte ; un champ
 * vide et facultatif n'est pas envoyé (l'outil prend sa valeur par défaut). `extra` complète sans écraser.
 */
export function argumentsOf(fields: readonly N8nField[], values: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const args: Record<string, unknown> = { ...extra }
  for (const field of fields) {
    const value = values[field.name]
    if (value === undefined || value === null || (value === '' && !field.required)) continue
    if (field.kind === 'list') {
      args[field.name] = Array.isArray(value) ? value : String(value).split(',').map((v) => v.trim()).filter(Boolean)
    } else if (field.kind === 'json') {
      args[field.name] = typeof value === 'string' ? JSON.parse(value) : value
    } else {
      args[field.name] = value
    }
  }
  return args
}

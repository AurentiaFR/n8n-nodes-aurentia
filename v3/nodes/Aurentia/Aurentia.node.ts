import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeProperties,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import manifest from './tools.generated.json';
import { argumentsOf, type N8nField } from './fields.generated';

/**
 * Aurentia 1.0.0 : une action par outil du registre unique d'Aurentia (généré, `tools.generated.json`). Chaque action
 * appelle le serveur MCP d'Aurentia (`tools/call`) : droits du membre, crédits du projet, « À valider », journal `n8n`.
 */
interface ToolEntry {
	name: string;
	title: string;
	app: string;
	effects: string;
	description: string;
	fields: N8nField[];
}

const TOOLS = (manifest as { tools: ToolEntry[] }).tools;
const APPS = (manifest as { apps: string[] }).apps;

const label = (id: string) =>
	id
		.split(/[-_]/)
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ');

const paramName = (tool: string, field: string) => `${tool}__${field}`;

function fieldProperty(tool: ToolEntry, field: N8nField): INodeProperties {
	const base = {
		displayName: label(field.name),
		name: paramName(tool.name, field.name),
		required: field.required,
		description: field.description || undefined,
		displayOptions: { show: { app: [tool.app], operation: [tool.name] } },
	};
	switch (field.kind) {
		case 'options':
			return {
				...base,
				type: 'options',
				options: [
					...(field.required ? [] : [{ name: '(Default)', value: '' }]),
					...(field.options ?? []).map((o) => ({ name: label(o), value: o })),
				],
				default: (field.default as string | undefined) ?? (field.required ? (field.options?.[0] ?? '') : ''),
			};
		case 'number':
			return { ...base, type: 'number', default: (field.default as number | undefined) ?? 0 };
		case 'boolean':
			return { ...base, type: 'boolean', default: (field.default as boolean | undefined) ?? false };
		case 'dateTime':
			return { ...base, type: 'dateTime', default: '' };
		case 'json':
			return { ...base, type: 'json', default: '' };
		case 'list':
			return { ...base, type: 'string', default: '', hint: 'Comma-separated values' };
		default:
			return { ...base, type: 'string', default: (field.default as string | undefined) ?? '' };
	}
}

const operationProperties: INodeProperties[] = APPS.map((app) => ({
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { app: [app] } },
	options: TOOLS.filter((t) => t.app === app).map(
		(t): INodePropertyOptions => ({ name: t.title, value: t.name, description: t.description, action: t.title }),
	),
	default: TOOLS.find((t) => t.app === app)?.name ?? '',
}));

export class Aurentia implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Aurentia',
		name: 'aurentia',
		icon: { light: 'file:../../icons/aurentia.svg', dark: 'file:../../icons/aurentia.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Run any action of your Aurentia AI team, with your rights and your project credits',
		defaults: { name: 'Aurentia' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'aurentiaApi', required: true }],
		properties: [
			{
				displayName: 'App',
				name: 'app',
				type: 'options',
				noDataExpression: true,
				options: APPS.map((app) => ({ name: label(app), value: app })),
				default: APPS[0] ?? '',
			},
			...operationProperties,
			...TOOLS.flatMap((tool) => tool.fields.map((field) => fieldProperty(tool, field))),
			{
				displayName: 'Project ID',
				name: 'projectId',
				type: 'string',
				default: '',
				description: 'Aurentia project to act on. Empty: your most recent project (or the project of a project key).',
			},
			{
				displayName: 'Additional Arguments (JSON)',
				name: 'extraArguments',
				type: 'json',
				default: '{}',
				description: 'Other arguments of the action, as JSON. Fields above take precedence.',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('aurentiaApi');
		const baseUrl = String(credentials.baseUrl || 'https://app.aurentia.fr').replace(/\/+$/, '');

		for (let i = 0; i < items.length; i++) {
			try {
				const name = this.getNodeParameter('operation', i) as string;
				const tool = TOOLS.find((t) => t.name === name);
				if (!tool) throw new NodeOperationError(this.getNode(), `Unknown action: ${name}`, { itemIndex: i });

				const values: Record<string, unknown> = {};
				for (const field of tool.fields) values[field.name] = this.getNodeParameter(paramName(tool.name, field.name), i, undefined);
				const rawExtra = this.getNodeParameter('extraArguments', i, '{}');
				const extra = (typeof rawExtra === 'string' ? JSON.parse(rawExtra || '{}') : rawExtra) as Record<string, unknown>;
				const args = argumentsOf(tool.fields, values, extra);
				const projectId = String(this.getNodeParameter('projectId', i, '') || '').trim();
				if (projectId) args.projectId = projectId;

				const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'aurentiaApi', {
					method: 'POST',
					url: `${baseUrl}/api/mcp/aurentia`,
					headers: { 'X-Aurentia-Integration': 'n8n', Accept: 'application/json' },
					// `requestId` stable par exécution et par élément : une exécution relancée ne refait rien (L3).
					body: { jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name, arguments: args, _meta: { requestId: `${this.getExecutionId()}:${i}` } } },
					json: true,
				})) as {
					result?: { isError?: boolean; content?: { text?: string }[]; structuredContent?: IDataObject };
					error?: { message?: string };
				};

				if (response.error) throw new NodeOperationError(this.getNode(), response.error.message ?? 'Aurentia error', { itemIndex: i });
				const result = response.result ?? {};
				if (result.isError) {
					throw new NodeOperationError(this.getNode(), result.content?.[0]?.text ?? 'Aurentia refused this action', { itemIndex: i });
				}
				out.push({ json: { action: name, ...(result.structuredContent ?? {}) }, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw error;
			}
		}
		return [out];
	}
}

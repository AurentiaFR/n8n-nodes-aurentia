import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';
import type { JsonObject } from 'n8n-workflow';

import catalog from './events.generated.json';
import { verifyAurentiaSignature } from './signature';

/**
 * Aurentia Trigger 1.0.0 : s'abonne par webhook aux évènements d'Aurentia (pas d'interrogation).
 * · Activation du workflow : `POST /api/mcp/aurentia/subscriptions` (adresse de ce webhook + évènements choisis) ;
 *   Aurentia rend l'id de l'abonnement et son secret, gardés dans les données statiques du nœud.
 * · Désactivation : `DELETE …?id=` ; l'abonnement est supprimé.
 * · Réception : `X-Aurentia-Signature` vérifiée (HMAC-SHA256, 5 minutes) avant de lancer le workflow.
 * Ce qui arrive suit les droits du rôle de la clé, relus par Aurentia à chaque envoi.
 */
interface EventEntry {
	app: string;
	type: string;
}

const EVENTS = (catalog as { events: EventEntry[] }).events;

const label = (id: string) =>
	id
		.split(/[-_.]/)
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ');

const EVENT_OPTIONS = [...new Map(EVENTS.map((e) => [e.type, e])).values()].map((e) => ({
	name: `${label(e.app)}: ${label(e.type)}`,
	value: e.type,
}));

interface StaticData {
	subscriptionId?: string;
	secret?: string;
}

async function baseUrlOf(fn: IHookFunctions): Promise<string> {
	const credentials = await fn.getCredentials('aurentiaApi');
	return String(credentials.baseUrl || 'https://app.aurentia.fr').replace(/\/+$/, '');
}

function statusOf(error: unknown): number | undefined {
	const e = error as { httpCode?: string | number; response?: { status?: number }; statusCode?: number };
	return Number(e.httpCode ?? e.response?.status ?? e.statusCode) || undefined;
}

// Un déclencheur n'est jamais un outil d'agent IA.
// eslint-disable-next-line @n8n/community-nodes/node-usable-as-tool -- trigger nodes are never tools
export class AurentiaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Aurentia Trigger',
		name: 'aurentiaTrigger',
		icon: { light: 'file:../../icons/aurentia.svg', dark: 'file:../../icons/aurentia.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when something happens in Aurentia (signed webhooks, no polling)',
		defaults: { name: 'Aurentia Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'aurentiaApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: EVENT_OPTIONS,
				default: [],
				description: 'Events that start the workflow. You only receive what the role of your key can read.',
			},
			{
				displayName: 'Project ID',
				name: 'projectId',
				type: 'string',
				default: '',
				description: 'Only with a personal key (aur_…): the project to listen to. A project key (aur_proj_…) always listens to its own project.',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (!data.subscriptionId) return false;
				const projectId = String(this.getNodeParameter('projectId', '') || '').trim();
				try {
					await this.helpers.httpRequestWithAuthentication.call(this, 'aurentiaApi', {
						method: 'GET',
						url: `${await baseUrlOf(this)}/api/mcp/aurentia/subscriptions`,
						qs: { id: data.subscriptionId, ...(projectId ? { projectId } : {}) },
						headers: { 'X-Aurentia-Integration': 'n8n', Accept: 'application/json' },
						json: true,
					});
					return true;
				} catch (error) {
					if (statusOf(error) === 404) {
						delete data.subscriptionId;
						delete data.secret;
						return false;
					}
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const events = this.getNodeParameter('events', []) as string[];
				const projectId = String(this.getNodeParameter('projectId', '') || '').trim();
				const url = this.getNodeWebhookUrl('default');
				let created: { id?: string; secret?: string };
				try {
					created = (await this.helpers.httpRequestWithAuthentication.call(this, 'aurentiaApi', {
						method: 'POST',
						url: `${await baseUrlOf(this)}/api/mcp/aurentia/subscriptions`,
						headers: { 'X-Aurentia-Integration': 'n8n', Accept: 'application/json' },
						body: { url, events, ...(projectId ? { projectId } : {}) },
						json: true,
					})) as { id?: string; secret?: string };
				} catch (error) {
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
				if (!created.id || !created.secret) return false;
				const data = this.getWorkflowStaticData('node') as StaticData;
				data.subscriptionId = created.id;
				data.secret = created.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (data.subscriptionId) {
					const projectId = String(this.getNodeParameter('projectId', '') || '').trim();
					try {
						await this.helpers.httpRequestWithAuthentication.call(this, 'aurentiaApi', {
							method: 'DELETE',
							url: `${await baseUrlOf(this)}/api/mcp/aurentia/subscriptions`,
							qs: { id: data.subscriptionId, ...(projectId ? { projectId } : {}) },
							headers: { 'X-Aurentia-Integration': 'n8n', Accept: 'application/json' },
							json: true,
						});
					} catch (error) {
						if (statusOf(error) !== 404) return false;
					}
				}
				delete data.subscriptionId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject() as unknown as { rawBody?: Buffer; body: IDataObject; headers: Record<string, string | undefined> };
		const data = this.getWorkflowStaticData('node') as StaticData;
		const raw = request.rawBody ? request.rawBody.toString('utf8') : JSON.stringify(request.body ?? {});
		const signature = String(request.headers['x-aurentia-signature'] ?? '');
		if (!verifyAurentiaSignature(data.secret ?? '', signature, raw, Math.floor(Date.now() / 1000))) {
			const response = this.getResponseObject();
			response.status(401).send('Invalid signature');
			return { noWebhookResponse: true };
		}
		return { workflowData: [this.helpers.returnJsonArray(request.body)] };
	}
}

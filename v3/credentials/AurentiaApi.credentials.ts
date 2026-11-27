import type { IAuthenticateGeneric, Icon, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export class AurentiaApi implements ICredentialType {
	name = 'aurentiaApi';

	displayName = 'Aurentia API';

	icon: Icon = { light: 'file:../icons/aurentia.svg', dark: 'file:../icons/aurentia.dark.svg' };

	documentationUrl = 'https://aurentia.fr';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. aur_1a2b3c4d…',
			description:
				'Personal key (aur_…) or project key (aur_proj_…, admins only), created in Aurentia under Settings › Integrations',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://app.aurentia.fr',
			description: 'Only change this to target a local or staging Aurentia instance',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/mcp/aurentia',
			method: 'POST',
			headers: { 'X-Aurentia-Integration': 'n8n', Accept: 'application/json' },
			body: { jsonrpc: '2.0', id: 1, method: 'ping' },
		},
	};
}

# Journal des changements

## 1.0.0 (prête à publier, pas encore sur npm)

- Généré depuis le registre unique d'Aurentia : 1074 actions dans 52 apps, les mêmes que l'Associé, le MCP et les bots.
- Chaque action appelle le serveur MCP d'Aurentia (`/api/mcp/aurentia`, `tools/call`) : droits du membre relus à chaque appel, crédits au projet visé, actions sensibles mises dans « À valider » (le node rend `status: needs_approval`), journal sous `n8n`.
- Clé personnelle (`aur_`) ou de projet (`aur_proj_`, réservée aux admins). « Project ID » (facultatif) vise un autre projet que le plus récent.
- Utilisable comme outil d'un agent IA n8n (`usableAsTool`).
- Remplace la 0.6.0 (actions générées de l'ancien registre et déclencheur par interrogation). La 0.6.0 continue de marcher tant que les routes publiques qu'elle appelle existent.
- Nœud « Aurentia Trigger » : 694 évènements (les mêmes que ceux qui déclenchent les automatisations). Abonnement par webhook, sans interrogation : créé à l'activation du workflow (`POST /api/mcp/aurentia/subscriptions`), supprimé à sa désactivation. Envois signés (`X-Aurentia-Signature`, HMAC-SHA256, vérifiée par le nœud), 3 tentatives puis reprise par le fil d'évènements. On ne reçoit que ce que le rôle de la clé peut lire ; rien ne part pendant une coupure d'urgence ni d'un projet supprimé.

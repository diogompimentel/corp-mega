/* Configuração da PWA.

   Copiar para «config.js» e preencher. Não há segredo nenhum aqui: uma SPA
   autentica-se com Authorization Code + PKCE, e um segredo no browser é um
   segredo público.

   O ficheiro «config.js» não vai para o repositório. */
window.CORP_CONFIG = {
  clientId: "00000000-0000-0000-0000-000000000000",
  tenantId: "00000000-0000-0000-0000-000000000000",
  redirectUri: "https://exemplo.pages.dev/",
  siteHostname: "exemplo.sharepoint.com",
  sitePath: "/sites/MegaApp",
  /* Os nomes das Lists do Data Hub. Os ids são descobertos na primeira
     ligação e ficam em cache. */
  listas: ["Projects", "Clients", "Consultations", "Tasks", "NotesDecisions",
           "Commands", "Conflicts", "AppMeta", "Users", "AuditLog"]
};

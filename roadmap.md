# Etapa 7 — Segurança, Pagamentos e Preparação Comercial

- [x] Endurecer RLS em subscriptions, usage_limits e usage_history (somente leitura no cliente; consumo via RPC atômica `consume_feature_quota` e inicialização via `ensure_free_subscription`).
- [x] Validar plano efetivo no servidor (`effective_user_plan`) tratando assinaturas expiradas, canceladas, inadimplentes e suspensas.
- [x] Proteger `/api/copilot`, `translateResumeToEnglish`, `extractResumeText`, `fetchProfilePage` e `fetchJobPage` com autenticação, verificação de plano, proteção SSRF, validação `%PDF-`, sanitização contra prompt injection e registro de uso/custo de IA.
- [x] Substituir autenticação por chave pública em `/api/public/cron/sync-jobs` por `CRON_SYNC_SECRET` e trava atômica `acquire_job_sync_lease`.
- [x] Implementar infraestrutura Stripe pronta (`/api/public/webhooks/stripe` com HMAC-SHA256 e idempotência em `payment_events`, tabela `payments` e `billing.functions.ts`) mantendo cobrança desativada sem simulação.
- [x] Implementar recursos LGPD (`user_consents`, `privacy_requests`, `/privacidade`, `/termos`, exportação/exclusão em `/settings`).
- [x] Evoluir `/admin` com receita confirmada, cancelamentos, consumo/custo de IA, status e controle do cron, eventos de segurança e auditoria administrativa.
- [x] Executar testes automatizados da Etapa 7 e das etapas anteriores.
- [ ] Ativar Stripe em produção/teste: aguarda upgrade do workspace Lovable para plano pago ou fornecimento das chaves Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) e configuração de repasse para a conta C6 no painel Stripe.

# Etapa 6 — Pagamentos e Painel Admin

- [x] Criar papéis de usuário (admin) com verificação no banco e conta matchfy.adm@outlook.com.
- [x] Criar funções de backend do admin: listar usuários, alterar plano/status, zerar uso, ver suporte.
- [x] Criar página /admin com guarda de administrador, métricas, usuários e feedback.
- [ ] Ativar Stripe integrado: bloqueado, exige plano pago do workspace; usuário fará upgrade e depois configuramos checkout (cartão, Pix, boleto) com repasse à conta C6.
- [x] Verificar login do admin e painel no preview autenticado.

# Etapa 5

- [x] Implementar Company Intelligence e checklist persistente com acesso Pro.
- [x] Implementar Salary Intelligence com estimativas da IA identificadas, respostas editáveis e histórico.
- [x] Implementar Smart Application conectado a currículo, ATS, match e entrevista.
- [x] Evoluir candidaturas existentes para oito etapas, vínculos, notas, datas e métricas.
- [x] Integrar centro Pro ao dashboard e prévias de upgrade.
- [x] Verificar 17 testes de regras, resposta real do SDK de IA e proteção das páginas sem sessão.
- [ ] Verificar fluxo Pro autenticado, persistência de ponta a ponta e telas pequenas das novas funcionalidades: sessão indisponível; requer entrada na conta no preview.

## Etapa 4

- [x] Implementar entrevistas com IA, relatório, histórico e comparação.
- [x] Implementar Job Hunter com filtros persistentes e ações integradas.
- [x] Implementar alertas persistentes avaliados na sincronização de vagas.
- [x] Aplicar planos Free limitado, Premium e Pro ilimitado e testes de regras.
- [x] Verificar busca, criação de alerta, seis respostas, relatório e reabertura com sessão autenticada.
- [ ] Verificar comparação de duas entrevistas e telas pequenas: sessão anterior expirou; renovação automática indisponível. Requer nova sessão no preview.

# Fases 24–45 (escopo C) — Portal público, infra e preparação comercial

- [x] Portal público `/vagas` e `/vagas/$slug` só com vagas reais ativas (demo/expirada/pausada/alto risco fora), busca/filtros/ordenação, SEO (meta/OG/canonical/JSON-LD JobPosting só com campos reais), `/sitemap.xml` dinâmico e `robots.txt` bloqueando rotas privadas.
- [x] PWA: manifest/ícones/offline + service worker seguro (só assets estáticos públicos; nunca HTML privado, `/api`, auth ou resposta com cookie).
- [x] Calculadora de deslocamento determinística (premissas explícitas, sem API de mapas/trânsito).
- [x] Portal da empresa/recrutador `/empresas` local-first e claramente NÃO ativado + migration aditiva `drizzle/migrations/0007_matchfy_recruit.sql` (organizações/membros/convites/verificação/recruit_jobs/recruit_applications/auditoria/denúncias/notificações/indicação com RLS), não aplicada e fora do journal.
- [x] Antifraude: denúncia de vaga (autenticado → moderação no admin; visitante → fila local explícita), helpers de prioridade/dedupe/transição de moderação.
- [x] Notificações: central in-app + preferências (canais/categorias/quiet hours/digest); e-mail/push sem provedor, nada enviado.
- [x] Gamificação/indicação: pontos/nível/badges de contadores reais e código determinístico, sem campanha/recompensa ativa.
- [x] Billing: webhook Stripe com idempotência + reprocessamento de falhos/travados, datas reais da assinatura (fallback por ciclo de calendário) e erro de persistência respondendo 500; checkout continua desativado sem credenciais + ID de preço (nenhum preço inventado).
- [x] Admin: métricas de IA/receita agregadas só de dados reais com estado vazio explícito, eventos de webhook e contagem de denúncias.
- [x] `GET /api/health`, `.env.example` (só nomes), `.gitignore` para `.env*`, scripts `test`/`typecheck`, `docs/PLANO-PRODUCAO-VENDAS.md`.
- [ ] Ativar backend de empresas: aplicar/homologar a migration 0007 com testes de RLS por papel e verificação de empresa.
- [ ] Ativar Stripe: conta/preços/webhook reais e teste ponta a ponta (ver docs/PLANO-PRODUCAO-VENDAS.md).
- [ ] Provedor de e-mail/push para notificações fora do app.

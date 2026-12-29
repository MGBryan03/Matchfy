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
# Matchfy — Plano de produção e vendas

Documento operacional. Regra de ouro: **nada é vendido como ativo antes de
estar provado no ambiente real** (pagamento confirmado, vaga real, empresa
verificada). O que está desligado aparece desligado na interface.

## 1. Estado atual (o que já existe no código)

| Área                              | Estado                                  | Observação                                                                                                                                                                                                            |
| --------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Portal público `/vagas` + detalhe | Implementado                            | Só vagas reais ativas; demo/seed, expirada, pausada e alto risco de golpe fora. SEO: meta/OG/canonical, JSON-LD JobPosting só com campos reais, `/sitemap.xml`, `robots.txt` bloqueando rotas privadas.               |
| PWA                               | Implementado                            | Manifest + ícones + service worker que cacheia **só assets estáticos públicos**; HTML privado, `/api`, auth e respostas com cookie nunca entram em cache. Offline = página estática.                                  |
| Calculadora de deslocamento       | Implementada                            | Determinística, premissas explícitas (velocidade, tarifa, consumo). Sem trânsito em tempo real, sem enviar dados.                                                                                                     |
| Portal da empresa `/empresas`     | **Local-first, não ativado**            | Organização/equipe/vagas/pipeline ficam no navegador. Migration `drizzle/migrations/0007_matchfy_recruit.sql` pronta e **não aplicada** (fora do journal de propósito).                                               |
| Antifraude                        | Parcial real                            | Denúncia autenticada vai para `feedback` (`job_report`) e aparece no admin; visitante fica em fila local explícita. Vaga de alto risco sai do portal; risco médio ganha aviso. Remoção é decisão de moderação humana. |
| Notificações                      | In-app local                            | Central + preferências (canais, categorias, quiet hours, digest). E-mail/push **sem provedor**: nada é enviado para fora.                                                                                             |
| Gamificação/indicação             | Informativo                             | Pontos/nível/badges de contadores reais; código de indicação determinístico. **Nenhuma campanha/recompensa ativa.**                                                                                                   |
| Billing Stripe                    | Pronto, **desativado sem configuração** | Checkout só abre com `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` + ID de preço do plano/ciclo. Webhook com assinatura HMAC, idempotência, reprocessamento de falhos e datas reais da assinatura.                    |
| Admin IA/receita                  | Dados reais ou vazio                    | Agrega `ai_usage_logs`/`payments`; sem registro, mostra estado vazio (nunca número inventado).                                                                                                                        |
| Health                            | `GET /api/health`                       | Booleanos de configuração, sem valores de segredo.                                                                                                                                                                    |

## 2. Checklist para produção (ordem segura)

1. **Ambiente e segredos**
   - [ ] Variáveis conforme `.env.example` no provedor (nunca em git/chat).
   - [ ] `.env` fora do repositório (`.gitignore` cobre `.env*`, exceto `.env.example`).
   - [ ] Rotacionar qualquer chave já exposta fora do cofre.
2. **Banco**
   - [ ] Backup lógico validado + teste de restore antes de qualquer migration.
   - [ ] Homologar `0007_matchfy_recruit.sql` em ambiente de teste: aplicar, rodar
         testes de RLS por papel (anon, candidato, viewer, recruiter, admin, owner,
         admin da plataforma) e só então decidir a ativação do portal da empresa.
   - [ ] Confirmar policies de `jobs` (leitura pública só de vaga ativa) e das
         tabelas de billing/uso (escrita só via servidor/service role).
3. **Pagamentos (Stripe)**
   - [ ] Conta Stripe da empresa com repasse configurado no painel.
   - [ ] Criar produtos/preços Premium e Pro (mensal/anual) **no Stripe** e
         preencher `STRIPE_PRICE_*` — preço não vive no código.
   - [ ] Webhook apontando para `/api/public/webhooks/stripe` com os eventos
         `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`,
         `customer.subscription.updated`, `customer.subscription.deleted`.
   - [ ] Teste ponta a ponta em modo teste: checkout → webhook → plano ativo →
         cancelamento → plano volta a Free; reenviar o mesmo evento (idempotência)
         e forçar falha de persistência (reprocessamento).
   - [ ] Política de reembolso/cancelamento publicada e coerente com os termos.
4. **Vagas e qualidade**
   - [ ] Fontes de vagas com chave/termos de uso válidos; cron de sincronização
         com `CRON_SYNC_SECRET` e monitoramento de `job_sync_state`.
   - [ ] Rotina de moderação: fila de denúncias com SLA interno (golpe = prioridade
         máxima), registro da decisão e remoção de vaga fraudulenta confirmada.
   - [ ] Nunca exibir vaga demo como real; salário só quando a fonte informar.
5. **SEO/PWA**
   - [ ] Domínio final com HTTPS; conferir `/robots.txt` e `/sitemap.xml` no
         domínio real (sitemap absoluto) e enviar ao Search Console.
   - [ ] Validar instalação PWA e comportamento offline; confirmar que nenhuma
         rota privada é cacheada (DevTools → Application → Cache Storage).
6. **Legal/LGPD**
   - [ ] Termos e privacidade revisados para venda (planos, cancelamento,
         dados de candidatos e de empresas quando o portal ativar).
   - [ ] Exportação/exclusão de dados testadas com conta real de teste.
7. **Operação**
   - [ ] Monitorar `/api/health`, erros de webhook (`payment_events.status='failed'`),
         custo de IA no admin e falhas do cron.
   - [ ] Canal de suporte com responsável e tempo de resposta definidos.

## 3. O que pode ser vendido, e quando

- **Agora (sem Stripe/empresas):** plano Free; Premium/Pro apenas por concessão
  administrativa auditada, deixando claro que o pagamento online está em ativação.
  Não anunciar preço de checkout que ainda não cobra.
- **Após checklist de pagamentos:** Premium/Pro self-service. A página de planos
  e o checkout devem mostrar o mesmo valor do Price do Stripe.
- **Portal da empresa:** só vender após migration aplicada, verificação de
  empresa funcionando e pipeline com candidatos reais consentidos. Antes disso,
  é demonstração local — e a tela diz isso.
- **Indicação/gamificação:** só prometer recompensa com campanha aprovada,
  regras publicadas e antifraude de autoindicação.

## 4. Métricas mínimas de acompanhamento

- Aquisição: visitas em `/vagas`, conversão para cadastro, vagas indexadas.
- Ativação: perfil completo, primeiro currículo ATS, primeiro alerta.
- Receita: pagamentos confirmados, cancelamentos, falhas de webhook (admin).
- Custo: chamadas/tokens/custo de IA por endpoint (admin, dados reais).
- Confiança: denúncias abertas/fechadas, tempo de moderação, vagas removidas.

## 5. Riscos conhecidos

- Vaga de fonte pública pode expirar na origem: portal mostra data/fonte e
  aceita denúncia; sincronização periódica reduz, não elimina.
- Sem provedor de e-mail/push, alertas dependem do usuário abrir o app.
- Custo de IA sem teto por usuário pode crescer: quotas server-side já existem
  (Etapa 7); acompanhar o admin antes de campanhas de aquisição.

# Career Compass Pro

# PROMPT ÚNICO — APP DE MATCHMAKING DE VAGAS + CURRÍCULO ATS

Crie um aplicativo web completo **do zero, 100% dentro do Lovable**, sem depender de serviços externos para a implementação inicial.

O produto é uma plataforma de **matchmaking entre candidatos e vagas de emprego**, que também utiliza os dados do candidato e os requisitos de cada vaga para gerar **versões personalizadas do currículo, otimizadas para ATS (Applicant Tracking Systems)**.

> **IMPORTANTE:** Ignore completamente qualquer projeto, arquitetura, fluxo, código, banco de dados, conceito visual ou exemplo anterior relacionado a "Match", "Ghost" ou qualquer aplicativo semelhante. Este é um projeto novo, independente e deve ser pensado do zero.

---

# 1. OBJETIVO DO PRODUTO

Criar uma plataforma SaaS moderna onde o usuário possa:

1. Criar seu perfil profissional.
2. Cadastrar/importar seu currículo.
3. Manter uma versão principal e estruturada do currículo.
4. Encontrar vagas compatíveis com seu perfil.
5. Analisar o nível de compatibilidade entre seu perfil e uma vaga.
6. Visualizar exatamente quais requisitos da vaga ele atende ou não atende.
7. Identificar palavras-chave importantes para ATS.
8. Gerar uma versão personalizada do currículo para aquela vaga.
9. Editar essa versão antes de utilizá-la.
10. Exportar o currículo em PDF.
11. Gerenciar diferentes versões de currículo para diferentes vagas.
12. Acompanhar suas candidaturas.

A experiência deve transmitir a sensação de um produto **premium, tecnológico, profissional e confiável**, mas extremamente simples de utilizar.

---

# 2. STACK E REGRAS TÉCNICAS

Construa o projeto utilizando a stack suportada nativamente pelo Lovable.

Priorize:

- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- Componentização
- Arquitetura limpa
- Código reutilizável
- Responsividade completa
- Acessibilidade
- Estados de loading, vazio, erro e sucesso
- Validação de formulários
- Persistência dos dados

## Design System

Utilize **shadcn/ui como design system principal**.

Não crie componentes visuais completamente diferentes do padrão shadcn quando existir um componente equivalente.

Utilize componentes como:

- Button
- Card
- Badge
- Input
- Textarea
- Select
- Checkbox
- Radio Group
- Tabs
- Dialog
- Drawer
- Dropdown Menu
- Tooltip
- Alert
- Progress
- Separator
- Avatar
- Table
- Accordion
- Sheet
- Skeleton
- Toast
- Form

Utilize **Lucide Icons**.

---

# 3. IDENTIDADE VISUAL

A identidade visual deve utilizar exclusivamente como base:

- Vermelho
- Branco
- Preto fosco

## Paleta

### Vermelho principal

`#E50914`

### Vermelho escuro

`#B20710`

### Preto fosco

`#111111`

### Preto secundário

`#181818`

### Branco

`#FFFFFF`

### Cinza neutro

Use tons de cinza somente como cores auxiliares para textos secundários, bordas e backgrounds discretos.

Não utilizar azul como cor principal.

Não utilizar gradientes chamativos.

Não utilizar visual excessivamente colorido.

---

# 4. DIREÇÃO VISUAL

O design deve parecer uma combinação de:

- SaaS premium
- Plataforma de recrutamento
- Produto de tecnologia
- Dashboard profissional
- Ferramenta de carreira

Visual minimalista, elegante e moderno.

Utilizar:

- Cards com bordas sutis
- Cantos arredondados moderados
- Sombras discretas
- Muito espaço em branco
- Tipografia clara
- Hierarquia visual forte
- Ícones minimalistas
- Microinterações
- Feedback visual consistente

O vermelho deve ser utilizado como cor de ação e destaque.

O preto fosco deve ser utilizado em áreas importantes da interface, especialmente navegação, CTAs estratégicos e elementos de destaque.

Evite transformar toda a interface em uma tela preta.

---

# 5. ESTRUTURA PRINCIPAL DO APP

Crie a seguinte arquitetura:

## Área pública

- Landing Page
- Login
- Cadastro
- Recuperação de senha

## Área autenticada

- Dashboard
- Meu Perfil
- Meu Currículo
- Encontrar Vagas
- Match com Vagas
- Análise da Vaga
- Gerador de Currículo ATS
- Meus Currículos
- Minhas Candidaturas
- Configurações

---

# 6. LANDING PAGE

Criar uma landing page premium.

## Hero

Headline:

**"Encontre vagas que combinam com você. Crie currículos que passam pelo ATS."**

Subheadline:

"Conecte seu perfil às melhores oportunidades e gere uma versão do seu currículo personalizada para cada vaga."

CTAs:

**Encontrar minha vaga**

**Criar meu currículo**

## Seção: Como funciona

Mostrar 3 etapas:

### 01 — Crie seu perfil

Cadastre experiências, competências, formação e objetivos profissionais.

### 02 — Encontre seu Match

Compare automaticamente seu perfil com os requisitos das vagas.

### 03 — Otimize seu currículo

Gere uma versão personalizada e preparada para sistemas ATS.

## Seção de benefícios

Mostrar cards:

- Match inteligente
- Análise de compatibilidade
- Palavras-chave ATS
- Currículo personalizado
- Histórico de versões
- Acompanhamento de candidaturas

## CTA final

**"Seu próximo emprego começa com um currículo feito para a vaga certa."**

Botão:

**Começar agora**

---

# 7. AUTENTICAÇÃO

Criar:

- Login
- Cadastro
- Esqueci minha senha

Cadastro:

- Nome
- Sobrenome
- E-mail
- Senha
- Confirmar senha

Após cadastro, levar o usuário para um onboarding.

---

# 8. ONBOARDING

Criar um onboarding em etapas.

## Etapa 1 — Informações pessoais

- Nome completo
- Cargo desejado
- Cidade
- Estado
- País
- LinkedIn
- Portfólio
- GitHub
- E-mail
- Telefone

## Etapa 2 — Experiência

Permitir adicionar:

- Empresa
- Cargo
- Local
- Data inicial
- Data final
- Emprego atual
- Descrição
- Principais responsabilidades
- Resultados alcançados

Permitir múltiplas experiências.

## Etapa 3 — Formação

- Instituição
- Curso
- Grau
- Data inicial
- Data final
- Em andamento

## Etapa 4 — Competências

Permitir adicionar:

- Hard skills
- Soft skills
- Ferramentas
- Tecnologias
- Idiomas
- Certificações

## Etapa 5 — Objetivo profissional

Campos:

- Cargo desejado
- Área
- Senioridade
- Modalidade:
  - Presencial
  - Híbrido
  - Remoto
- Localização desejada
- Pretensão salarial opcional

Ao finalizar:

**"Seu perfil está pronto."**

CTA:

**Encontrar vagas compatíveis**

---

# 9. DASHBOARD

O dashboard deve ser a principal tela do usuário.

Criar sidebar no desktop e navegação adaptada para mobile.

## Sidebar

Logo/nome do produto.

Itens:

- Dashboard
- Encontrar Vagas
- Meus Matches
- Meu Currículo
- Currículos ATS
- Candidaturas
- Meu Perfil
- Configurações

Na parte inferior:

- Avatar
- Nome
- Configurações
- Sair

---

# 10. DASHBOARD — CONTEÚDO

Mostrar uma saudação:

**"Olá, [Nome]. Vamos encontrar sua próxima oportunidade?"**

Mostrar cards:

### Compatibilidade média

Exemplo:

**82%**

### Vagas compatíveis

Exemplo:

**24**

### Currículos ATS

Exemplo:

**8**

### Candidaturas

Exemplo:

**12**

---

# 11. DASHBOARD — VAGAS RECOMENDADAS

Mostrar uma lista de vagas.

Cada card deve apresentar:

- Nome da empresa
- Logo
- Cargo
- Localização
- Modalidade
- Senioridade
- Faixa salarial quando disponível
- Data de publicação
- Score de Match

Exemplo:

**Analista de Sistemas**

**Empresa XYZ**

**São Paulo, SP · Híbrido**

**Match: 91%**

Botões:

**Ver vaga**

**Analisar Match**

**Criar currículo ATS**

---

# 12. SISTEMA DE MATCHMAKING

O coração do aplicativo é o sistema de matchmaking.

Criar um algoritmo de compatibilidade baseado nos dados do candidato e nos requisitos da vaga.

O score deve considerar:

- Cargo
- Senioridade
- Experiência
- Skills
- Tecnologias
- Formação
- Certificações
- Idiomas
- Localização
- Modalidade
- Requisitos obrigatórios
- Requisitos desejáveis
- Palavras-chave

O resultado deve gerar um score de:

**0% a 100%**

Classificação:

- 90–100% → Excelente Match
- 75–89% → Ótimo Match
- 60–74% → Match moderado
- 40–59% → Baixo Match
- 0–39% → Match muito baixo

---

# 13. CARD DE MATCH

Criar um componente visual de Match.

Exemplo:

**91%**

**Excelente Match**

Mostrar breakdown:

### Você atende

✓ JavaScript  
✓ React  
✓ TypeScript  
✓ Git  
✓ 4 anos de experiência

### Você não atende

⚠ AWS  
⚠ Inglês avançado

### Diferenciais

- Experiência em liderança
- Certificação relevante

CTA:

**Ver análise completa**

---

# 14. PÁGINA "ENCONTRAR VAGAS"

Criar uma experiência semelhante a um marketplace de vagas.

Topo:

**Encontre vagas compatíveis com seu perfil**

Filtros:

- Cargo
- Localização
- Modalidade
- Senioridade
- Faixa salarial
- Empresa
- Área
- Match mínimo

Ordenação:

- Melhor Match
- Mais recentes
- Maior salário

Cada vaga deve apresentar o score de Match.

---

# 15. PÁGINA DE DETALHES DA VAGA

Criar uma página completa.

Mostrar:

- Cargo
- Empresa
- Localização
- Modalidade
- Senioridade
- Salário
- Data
- Descrição
- Responsabilidades
- Requisitos
- Diferenciais

No topo:

## Seu Match

**87%**

Mostrar uma barra/progress indicator.

Criar seção:

### Por que você combina?

Lista de requisitos atendidos.

### O que está faltando?

Lista de requisitos não encontrados no perfil.

### Palavras-chave importantes

Exibir badges com palavras-chave encontradas na vaga.

Exemplo:

`React` `TypeScript` `AWS` `Docker` `Agile`

CTA principal:

**Criar currículo ATS para esta vaga**

CTA secundário:

**Salvar vaga**

---

# 16. GERADOR DE CURRÍCULO ATS

Esta é uma das funcionalidades mais importantes.

O usuário deve poder gerar uma versão específica do currículo para uma vaga.

Fluxo:

**Vaga → Análise → Personalizar currículo → Preview → Exportar**

Ao clicar em:

**Criar currículo ATS**

abrir uma tela de geração.

Mostrar:

### Currículo base

Selecionar qual currículo usar.

### Objetivo

Mostrar a vaga selecionada.

### Palavras-chave encontradas

Listar automaticamente.

### Recomendações

Mostrar sugestões como:

- Destacar experiência X
- Adicionar competência Y
- Reforçar resultado Z
- Utilizar determinada terminologia da vaga

---

# 17. REGRAS DO CURRÍCULO ATS

O gerador deve produzir currículos com estrutura simples e compatível com ATS.

Evitar:

- Tabelas complexas
- Colunas múltiplas
- Elementos decorativos
- Gráficos
- Barras de habilidades
- Ícones dentro do conteúdo
- Cabeçalhos excessivamente estilizados
- Informações essenciais em imagens

Priorizar:

- Texto
- Títulos claros
- Seções tradicionais
- Estrutura linear
- Palavras-chave relevantes
- Datas consistentes
- Bullet points

Estrutura padrão:

1. Nome
2. Informações de contato
3. Resumo profissional
4. Competências
5. Experiência profissional
6. Formação acadêmica
7. Certificações
8. Idiomas
9. Informações adicionais

---

# 18. PERSONALIZAÇÃO DO CURRÍCULO

A plataforma deve gerar o currículo com base exclusivamente nas informações reais fornecidas pelo usuário.

**Nunca inventar experiências, cargos, empresas, formação, certificações, resultados ou competências que o usuário não informou.**

O sistema pode:

- Reorganizar informações
- Melhorar clareza
- Adaptar linguagem
- Destacar experiências relevantes
- Sugerir palavras-chave
- Melhorar bullet points
- Reordenar competências
- Adaptar o resumo profissional

Mas deve preservar a veracidade das informações.

---

# 19. EDITOR DE CURRÍCULO

Criar um editor dividido em duas áreas.

Desktop:

### Esquerda

Editor/formulário.

### Direita

Preview do currículo em tempo real.

Permitir editar:

- Resumo
- Competências
- Experiências
- Formação
- Certificações
- Idiomas

Botões:

**Salvar versão**

**Duplicar**

**Exportar PDF**

**Visualizar**

---

# 20. SCORE ATS

Criar um analisador visual.

Exemplo:

# 88/100

**Boa compatibilidade ATS**

Mostrar categorias:

### Palavras-chave

92%

### Experiência

90%

### Competências

87%

### Estrutura

95%

### Relevância

84%

Mostrar recomendações:

**Você pode melhorar este currículo**

1. Adicione a palavra-chave "AWS" caso tenha experiência real.
2. Destaque sua experiência com React.
3. Reforce resultados quantitativos na experiência profissional.

Nunca sugerir que o usuário adicione algo que não possui.

---

# 21. CURRÍCULOS ATS

Criar página:

**Meus Currículos ATS**

Cada card deve mostrar:

- Nome da versão
- Vaga relacionada
- Empresa
- Score ATS
- Data de atualização
- Status

Ações:

- Editar
- Duplicar
- Visualizar
- Exportar
- Excluir

Exemplo:

**Currículo — Analista de Sistemas — Empresa XYZ**

**ATS Score: 92**

---

# 22. SISTEMA DE VERSÕES

O usuário pode criar várias versões do currículo.

Exemplo:

### Currículo Base

Versão principal.

### Analista de Sistemas — Empresa A

ATS Score: 91

### Desenvolvedor Frontend — Empresa B

ATS Score: 94

### Desenvolvedor Full Stack — Empresa C

ATS Score: 88

Cada versão deve permanecer independente.

Alterações em uma versão não devem alterar automaticamente as outras.

---

# 23. CANDIDATURAS

Criar uma área para acompanhar candidaturas.

Kanban:

### Interesse

### Candidatado

### Entrevista

### Processo seletivo

### Oferta

### Recusado

Cada candidatura deve mostrar:

- Cargo
- Empresa
- Match
- Currículo utilizado
- Data da candidatura
- Status
- Observações

Permitir arrastar cards entre etapas quando apropriado.

---

# 24. PERFIL DO USUÁRIO

Criar página completa de perfil.

Seções:

- Informações pessoais
- Objetivo profissional
- Experiências
- Formação
- Skills
- Idiomas
- Certificações
- Links
- Preferências de vagas

Mostrar um indicador:

**Perfil completo: 92%**

Dar recomendações para completar o perfil.

---

# 25. IMPORTAÇÃO DE CURRÍCULO

Criar opção:

**Importar currículo**

Permitir upload de PDF/DOCX quando suportado pela infraestrutura disponível.

Após upload:

**"Analisando seu currículo..."**

Extrair/organizar:

- Nome
- Contatos
- Resumo
- Experiências
- Formação
- Skills
- Certificações
- Idiomas

Depois apresentar os dados ao usuário para revisão.

O usuário deve confirmar antes de salvar.

---

# 26. BANCO DE DADOS

Criar estrutura de dados organizada.

Entidades principais:

### users

- id
- name
- email
- phone
- location
- linkedin
- portfolio
- github
- created_at
- updated_at

### profiles

- user_id
- target_role
- seniority
- preferred_location
- work_model
- salary_expectation
- bio

### experiences

- id
- user_id
- company
- role
- location
- start_date
- end_date
- current
- description
- achievements

### education

- id
- user_id
- institution
- course
- degree
- start_date
- end_date
- current

### skills

- id
- user_id
- name
- category
- level

### certifications

- id
- user_id
- name
- institution
- date

### languages

- id
- user_id
- language
- level

### jobs

- id
- company_id
- title
- description
- requirements
- desirable_requirements
- location
- work_model
- seniority
- salary_min
- salary_max
- published_at

### companies

- id
- name
- logo
- description
- website

### matches

- id
- user_id
- job_id
- score
- matched_requirements
- missing_requirements
- keywords
- created_at

### resumes

- id
- user_id
- name
- base_resume_id
- job_id
- ats_score
- content
- created_at
- updated_at

### applications

- id
- user_id
- job_id
- resume_id
- status
- applied_at
- notes

---

# 27. DADOS MOCKADOS

Para que o aplicativo seja visualmente funcional imediatamente, criar dados mockados realistas.

Criar:

- Pelo menos 10 vagas
- Pelo menos 5 empresas
- Diferentes cargos
- Diferentes níveis de senioridade
- Diferentes modalidades
- Diferentes scores de Match

Exemplos de cargos:

- Desenvolvedor Frontend
- Desenvolvedor Full Stack
- Analista de Sistemas
- Analista de Dados
- Product Designer
- Analista de RH
- Product Manager
- Engenheiro de Software

Os dados mockados devem parecer reais, mas não precisam representar empresas reais.

---

# 28. COMPONENTES REUTILIZÁVEIS

Criar componentes reutilizáveis:

- AppSidebar
- Topbar
- JobCard
- MatchScore
- MatchBreakdown
- SkillBadge
- JobFilters
- ResumeCard
- ResumeEditor
- ResumePreview
- ATSScore
- ATSRecommendation
- ApplicationCard
- ApplicationBoard
- ProfileCompletion
- EmptyState
- LoadingState
- ErrorState
- ConfirmationDialog

---

# 29. RESPONSIVIDADE

O aplicativo deve funcionar perfeitamente em:

- Desktop
- Notebook
- Tablet
- Mobile

No mobile:

- Sidebar vira menu
- Cards ocupam largura disponível
- Editor de currículo vira layout vertical
- Preview fica abaixo do editor
- Tabelas devem possuir comportamento responsivo
- Filtros podem abrir em Drawer/Sheet

---

# 30. ESTADOS DA INTERFACE

Não criar apenas telas estáticas.

Implementar estados:

### Loading

Usar Skeleton do shadcn.

### Empty

Exemplo:

"Você ainda não possui currículos personalizados."

CTA:

"Criar meu primeiro currículo"

### Error

Mostrar mensagem amigável e opção para tentar novamente.

### Success

Mostrar feedback após:

- Salvar currículo
- Criar Match
- Salvar vaga
- Criar candidatura
- Exportar currículo

---

# 31. EXPERIÊNCIA DO USUÁRIO

A plataforma deve sempre deixar claro:

- Onde o usuário está
- Qual é o próximo passo
- Por que determinada recomendação foi feita
- Qual é o nível de compatibilidade
- O que pode ser melhorado

Evitar telas excessivamente complexas.

Utilizar progressive disclosure quando necessário.

---

# 32. NAVEGAÇÃO PRINCIPAL

Rotas sugeridas:

`/`

`/login`

`/signup`

`/onboarding`

`/dashboard`

`/jobs`

`/jobs/:id`

`/matches`

`/resume`

`/resume/:id`

`/resume/create`

`/resume/:id/edit`

`/applications`

`/profile`

`/settings`

---

# 33. PRINCÍPIOS DE UX

Priorizar:

1. Clareza
2. Velocidade
3. Confiança
4. Simplicidade
5. Ação

O usuário deve conseguir chegar de:

**Dashboard → Vaga → Match → Currículo ATS**

em poucos cliques.

---

# 34. MICROINTERAÇÕES

Adicionar microinterações discretas:

- Hover nos cards
- Animação suave no Match Score
- Progress bar animada
- Toasts
- Transições entre páginas
- Feedback ao salvar
- Loading durante geração
- Confirmação visual ao concluir uma ação

Não exagerar nas animações.

---

# 35. ACESSIBILIDADE

Seguir boas práticas de acessibilidade:

- Contraste adequado
- Labels nos inputs
- Navegação por teclado
- Estados de foco
- aria-label quando necessário
- Botões com textos claros
- Não depender somente de cores para comunicar status

---

# 36. DESIGN DO MATCH SCORE

Criar um componente visual marcante.

Exemplo:

**91%**

Excelente Match

Utilizar vermelho para destaque principal.

Não usar gráficos complexos.

Pode utilizar:

- Circular progress
- Progress bar
- Badge

O componente deve funcionar em tamanhos diferentes.

---

# 37. TOM DA INTERFACE

O texto da plataforma deve ser:

- Direto
- Profissional
- Incentivador
- Claro
- Humano

Evitar linguagem corporativa excessiva.

Exemplo:

Em vez de:

"Seu perfil apresenta inadequações em relação aos requisitos da oportunidade."

Usar:

"Você combina bem com esta vaga, mas existem 2 requisitos que podem ser fortalecidos."

---

# 38. SEGURANÇA E PRIVACIDADE

Implementar boas práticas básicas:

- Dados do usuário isolados
- Usuário só acessa seus próprios currículos
- Usuário só acessa suas próprias candidaturas
- Validação de inputs
- Proteção de rotas autenticadas
- Não expor informações privadas no frontend
- Nunca colocar secrets/API keys diretamente no código frontend

---

# 39. IA E GERAÇÃO DE CURRÍCULO

Estruturar a aplicação para permitir integração futura com um modelo de IA.

Criar uma camada de serviço separada para:

- Análise da vaga
- Extração de keywords
- Match
- Geração do resumo
- Melhoria de bullet points
- Recomendações ATS

Não acoplar toda a lógica da aplicação diretamente à interface.

Se a integração com IA não estiver disponível durante a implementação, utilizar funções mockadas bem estruturadas para simular o comportamento.

A arquitetura deve permitir substituir facilmente os mocks por uma API de IA posteriormente.

---

# 40. REGRA FUNDAMENTAL DA IA

A IA deve funcionar como uma ferramenta de **otimização e adaptação**, não como uma ferramenta para falsificar experiências.

Nunca:

- Inventar emprego
- Inventar empresa
- Inventar certificação
- Inventar formação
- Inventar habilidade
- Inventar resultados
- Inventar números

Se uma vaga exigir algo que o usuário não possui, mostrar:

**"Você não informou experiência com X."**

E não criar uma experiência fictícia.

---

# 41. PRIMEIRO ACESSO

Quando o usuário entrar pela primeira vez:

Dashboard deve mostrar:

**"Vamos preparar seu perfil para encontrar as melhores vagas."**

CTA:

**Completar meu perfil**

Depois que o perfil estiver completo:

**"Seu perfil está pronto. Encontramos oportunidades compatíveis com você."**

---

# 42. EXPERIÊNCIA PRINCIPAL

O fluxo mais importante do aplicativo deve ser extremamente bem executado:

````text
CRIAR PERFIL
      ↓
CADASTRAR CURRÍCULO
      ↓
ENCONTRAR VAGAS
      ↓
ANALISAR MATCH
      ↓
VER REQUISITOS
      ↓
CRIAR CURRÍCULO ATS
      ↓
EDITAR
      ↓
ANALISAR SCORE ATS
      ↓
EXPORTAR
      ↓
CANDIDATAR-SE
      ↓
ACOMPANHAR CANDIDATURA

43. PRIORIDADE DE IMPLEMENTAÇÃO

Implemente nesta ordem:

Fase 1

 Design system

 Layout

 Autenticação

 Dashboard

 Sidebar

 Perfil

Fase 2

 Currículo base

 Experiências

 Formação

 Skills

 Importação

Fase 3

 Vagas

 Job cards

 Filtros

 Página de vaga

Fase 4

 Matchmaking

 Score

 Breakdown

 Keywords

Fase 5

 Gerador ATS

 Editor

 Preview

 Score ATS

 Recomendações

Fase 6

 Currículos salvos

 Versões

 Candidaturas

 Kanban

Fase 7

 Polimento

 Responsividade

 Loading states

 Empty states

 Error states

 Acessibilidade

 Microinterações

44. CRITÉRIO DE QUALIDADE

Não entregar apenas um protótipo visual.

Criar uma aplicação funcional e navegável, com:

 Fluxos completos

 Dados persistidos quando possível

 Componentes reutilizáveis

 Estados reais

 Formulários funcionais

 Validações

 Navegação funcional

 Dados mockados para demonstração

 Arquitetura preparada para produção

45. RESULTADO ESPERADO

Ao final, quero um aplicativo que pareça um produto SaaS real e pronto para evoluir para produção.

A experiência principal deve ser:

"Eu coloco meu currículo → encontro vagas → descubro meu Match → vejo o que falta → gero um currículo específico para aquela vaga → otimizo para ATS → exporto → acompanho minha candidatura."

O design deve ser sofisticado, utilizando shadcn/ui, com identidade baseada em vermelho + branco + preto fosco.

Não reutilize nenhuma arquitetura, nomenclatura, fluxo ou conceito de projetos anteriores.

Comece o projeto do zero e implemente a aplicação seguindo integralmente esta especificação.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://hire-tune-forge.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/21a48ea7-3665-463e-91ef-79d01e9e9d17).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
````

---

## Desenvolvimento atual (Matchfy)

> O texto acima é a especificação original do produto. Esta seção descreve o
> estado implementado e como rodar/verificar localmente.

### Rodar e verificar

```sh
bun install --frozen-lockfile
bun run dev
bun run test        # vitest
bun run typecheck   # tsc --noEmit
bun run build
```

Variáveis de ambiente: copie `.env.example` (só nomes, sem valores) e
preencha no seu ambiente. Nunca commite `.env`.

### Superfícies

- `/` landing, `/vagas` portal público de vagas reais (SEO/sitemap/robots),
  `/vagas/$slug` detalhe com calculadora de deslocamento e denúncia antifraude.
- Área autenticada: dashboard, vagas/match, currículo ATS, candidaturas,
  alertas, Copilot, `/notificacoes` (central + preferências + progresso) e
  `/empresas` (portal do recrutador **local-first, backend não ativado**).
- `GET /api/health` — health check mínimo, sem segredos.
- PWA instalável; service worker cacheia só assets estáticos públicos.

### O que está desligado de propósito

- **Checkout Stripe**: desativado até existirem chave, segredo do webhook e
  IDs de preço (`STRIPE_PRICE_*`). Nenhum preço vive no código.
- **Backend de empresas**: migration `drizzle/migrations/0007_matchfy_recruit.sql`
  pronta, não aplicada; `/empresas` salva só no navegador e avisa isso.
- **E-mail/push e recompensa de indicação**: sem provedor/campanha ativa.

Plano completo de produção e vendas: [`docs/PLANO-PRODUCAO-VENDAS.md`](docs/PLANO-PRODUCAO-VENDAS.md).

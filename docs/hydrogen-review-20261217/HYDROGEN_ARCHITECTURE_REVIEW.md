# Revisão Independente e Detalhamento Arquitetural — Renderizador Experimental (`OBS-014.3B.2` / `OBS-014.3B.3A` / `OBS-014.3B.3B`)

**Autor:** Consultoria de Arquitetura de Software (Revisão Independente)  
**Data:** 2026-12-17  
**Base Documental Analisada:** `docs/hydrogen-review-20261217/*`  
**Escopo:** Análise crítica da arquitetura proposta pelo GPT Astra e especificação detalhada da alternativa recomendada (`Part[]` por ilhas + `ShadowRoot` + Tokenização CSS Level 3 via `adoptedStyleSheets`). Nenhum código, dependência ou documento existente foi alterado.

---

## Classificação de Evidências Utilizadas

- **[EVIDÊNCIA DOCUMENTAL]**: Verificado diretamente nos 10 arquivos em `docs/hydrogen-review-20261217/`.
- **[EVIDÊNCIA DE CÓDIGO LOCAL]**: Verificado nos arquivos disponíveis neste workspace (`apps/web/package.json`, `apps/server/src/http.ts`, `apps/web/src/OmpResponse.tsx`). Arquivos citados do repositório principal (`LocalDisplay.tsx`, `NarrativeText.tsx`, `display-window.ts`, `narrative-markdown.ts`) não estão presentes neste snapshot.
- **[EVIDÊNCIA WEB / ESPECIFICAÇÃO]**: Verificado em especificações web públicas (CSP Level 2/3, CSSOM `CSSStyleSheet.replaceSync()`, CSS Containment, MDN `srcdoc`/`sandbox`, métricas Bundlephobia/npm e documentação pública do SillyTavern).
- **[HIPÓTESE]**: Inferência arquitetural sobre comportamento futuro ou custo não medido diretamente neste repositório.

---

# PARTE I — Revisão Crítica Independente da Arquitetura GPT Astra

## Sumário Executivo

A arquitetura proposta pelo GPT Astra acerta nos **invariantes fundamentais de dados e autoridade**: preservar revisões originais imutáveis, separar projeção de exibição de contexto/persistência, manter contratos OMP nativos autoritativos, não executar regex no navegador nem rodar parsing HTML durante streaming token-a-token, e não confiar em regex para fatiar HTML.

Contudo, **a materialização técnica escolhida está superengenheirada para HTML/CSS passivos e entra em atrito direto com os objetivos de produto (`PRODUCT_COMPATIBILITY_PRINCIPLES.md` e `CSS_COMPATIBILITY_POLICY.md`)**:

1. **Encapsular narrativa + painéis juntos dentro de um `<iframe>` `sandbox=""` com `srcdoc`** cria fragmentação tipográfica, barras de rolagem internas (`60vh`), impossibilidade de auto-dimensionamento sem JS, quebra de seletores interativos passivos comuns no SillyTavern (como tabs com `:checked`) e saltos bruscos de layout ao limitar a apenas 4 frames montados.
2. **A entrega de CSS via nonce dinâmico no CSP do host (`style-src-elem 'nonce-...'`)** exige reescrita dinâmica do `index.html` no Fastify, inviabiliza cache estático simples, expõe o nonce no runtime JS da SPA e **não resolve atributos `style="..."` inline** (onipresentes em presets e regex do SillyTavern).
3. **O grafo de 8 pacotes ao redor do `PostCSS` + re-parse duplo com `parse5`** adiciona peso, dependências CLI inúteis no browser (`picocolors`, `source-map-js`) e latência dupla para impor restrições cosméticas arbitrárias (`padding <= 32px`, máximo 6 trilhas de grid, zero `var()`, zero animações).

**Recomendação central:** Adotar uma **arquitetura passiva por ilhas via `Shadow DOM` + construção DOM direta a partir do AST do `parse5` (sem re-serialização nem re-parse em runtime) + `CSSStyleSheet.replaceSync()` (`adoptedStyleSheets`)** — mantendo 100% da narrativa em React (`NarrativeText`) e reservando `<iframe>` isolado (em origem dedicada de sandbox) exclusivamente para widgets ativos/extensões futuras com JavaScript.

---

## Avaliação Detalhada dos 10 Pontos Investigados

### 1. A arquitetura híbrida React + OMP + `iframe sandbox`

**Pontos positivos [EVIDÊNCIA DOCUMENTAL]:**
- Preservação estrita de revisões aceitas, sem gravação de projeções no SQLite nem alteração de exports.
- Respeito absoluto ao contrato OMP nativo como caminho principal de baixo custo e alta semântica.
- Streaming preservado em modo literal / OMP incremental, evitando custo de parsing HTML por chunk.

**Premissas problemáticas e contradições:**
1. **Unidade de isolamento errada ("um iframe por mensagem mista") [EVIDÊNCIA DOCUMENTAL]:** `HYBRID_RENDERING_ARCHITECTURE.md` converte as fatias narrativas adjacentes a um painel em HTML estático dentro do mesmo `iframe` (`Part = narrative | panel`). Isso cria dois renderizadores de narrativa distintos (React vs gerador de HTML de iframe), quebra preferências tipográficas do usuário (`narrativeFont`, `narrativeSize`, `narrativeSpacing`), impede seleção de texto contínua no feed e prende prosa longa dentro de caixas `60vh`.
2. **Limite de 4 frames montados com fallback narrativo no scroll [EVIDÊNCIA DOCUMENTAL]:** Desmontar iframes além de 4 itens visíveis e substituí-los por fallback literal/narrativo altera drasticamente a altura dos cards fora de foco imediato, produzindo saltos de rolagem (*layout shift*) e destruindo `<details>` abertos pelo usuário.
3. **Triple-parsing no caminho crítico [EVIDÊNCIA DOCUMENTAL]:** `parse5` (Worker) -> `PassiveNode[]` -> serializer HTML -> `parse5` (re-parse de equivalência) -> parse HTML do Chromium no `srcdoc`. O re-parse em runtime dobra o custo de CPU para compensar o risco inerente à re-serialização em HTML string.

---

### 2. Alternativas ao `iframe sandbox`, com vantagens e desvantagens

| Alternativa | Vantagens | Desvantagens e Riscos | Aderência à Visão |
| :--- | :--- | :--- | :--- |
| **A. `iframe sandbox=""` `srcdoc` por mensagem (Astra)** | Origem opaca (`null`), scripts bloqueados, DOM separado. | Altura não automática sem JS (`60vh` / scroll duplo); herda CSP `default-src 'self'` do pai (bloqueia CSS sem nonce); cliques em `<a href="#...">` tentam navegar contra URL do host **[EVIDÊNCIA DOCUMENTAL]**; alto custo de contextos de navegação. | **Baixa** para UX e CSS amplo. |
| **B. `Shadow DOM` por ilha + DOM API direta (`parse5` -> `createElement`) + `adoptedStyleSheets` [RECOMENDADA PARA FASE PASSIVA]** | **Altura 100% natural** (zero barra interna); **zero mudança no CSP atual** (`CSSStyleSheet.replaceSync` é permitido sob `style-src 'self'`) **[EVIDÊNCIA WEB]**; narrativa continua em React; isola seletores, `id` e `name` de CSS tabs; escala para dezenas/centenas de ilhas sem limite de 4 frames. | Compartilha `window` e origem com a página pai **[EVIDÊNCIA DOCUMENTAL]**. Um bypass que injetasse sink executável não barrado pela CSP do host (`default-src 'self'; connect-src 'self'`) rodaria no contexto da aba. Exige `:host { all: initial }` + tokens explícitos para não herdar CSS acidental do host. Não suporta JS de extensões. | **Muito Alta** para HTML/CSS/Trackers/Regex passivos. (Padrão usado no Lumiverse **[EVIDÊNCIA DOCUMENTAL]**). |
| **C. `iframe` em Origem Dedicada de Sandbox (`http://127.0.0.1:<porta-sandbox>` ou subdomínio isolado) + `sandbox="allow-scripts"`** | **Não herda a CSP do documento pai** (define CSP própria na resposta HTTP) **[EVIDÊNCIA WEB]**; isolamento real de origem/cookies/vault; `ResizeObserver` interno via `postMessage` resolve altura; base pronta para extensões JS (`JS-Slash-Runner`, `MVU`). | Exige servir segunda origem/porta (simples no servidor local; requer cuidado em proxy reverso hospedado); `allow-scripts` aumenta superfície dentro do sandbox se houver falha de sanitização (embora sem acesso aos dados do host). | **Alta para extensões com JS (Fase 2)**; **excessiva para cards passivos**. |
| **D. Sanitizer API nativa (`Element.setHTML`)** | Zero parser externo. | Suporte ainda desigual entre navegadores e sem controle fino de CSS/atributos exigido pelo projeto **[HIPÓTESE]**. | **Inadequada agora**. |

**Nota crítica de risco [EVIDÊNCIA DE CÓDIGO LOCAL]:** O host em `apps/server/src/http.ts:115-117` já aplica `default-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'`. Com construção nó-a-nó via DOM API (jamais atribuindo `innerHTML`), allowlist fechada sem `<script>`, sem eventos `on*`, sem URLs e sem SVG arbitrário na etapa inicial, o risco residual no `Shadow DOM` é extremamente controlado, enquanto o ganho em UX/desempenho/CSP é decisivo.

---

### 3. Suporte amplo ao CSS moderno sem restrições desnecessárias

As regras atuais em `HYBRID_RENDERING_ARCHITECTURE.md:47` (`0–32px`, max 6 trilhas de grid, bloqueio a `--*`/`var()`, `::before`/`::after`, `:checked`, `position`, animações e qualquer `@rule`) **inviabilizam a maioria dos HUDs/trackers modernos do SillyTavern** **[EVIDÊNCIA WEB + DOCUMENTAL]**.

**Classificação objetiva:**
- **Restrições desnecessárias (devem ser removidas):** Limites cosméticos fixos (`0–32px`, `6 tracks`), proibição de `var()`, `calc()`, `clamp()`, `::before`/`::after` (sem `url()`), `:checked`/`:hover`/`:nth-child()`, `position: relative`/`absolute`, `@keyframes`, `transition`, `@media` e `@container`.
- **Os 5 vetores de risco reais que DEVEM ser contidos:**
  1. **Exfiltração / Side-channel (`url()`, `@import`, `@font-face`, `image-set()`, `filter: url(...)`):** Bloquear por padrão; liberar futuramente apenas para origens/ativos autorizados.
  2. **UI Spoofing / Clickjacking (`position: fixed`, `z-index: 99999`):** Resolvido estruturalmente em `Shadow DOM` com `contain: layout paint style;` (ou `transform: translateZ(0)`) no `:host`, que prende `position: fixed` e cria um *stacking context* fechado dentro da ilha **[EVIDÊNCIA WEB]**.
  3. **Vazamento de seletores globais (`body`, `html`, `:root`, `.composer`):** Resolvido pelo próprio encapsulamento do `ShadowRoot` + reescrita simples de `body`/`html`/`:root` -> `:host`.
  4. **Ataques de substituição em `var()` ("Billion Laughs CSS") e parser bypass (`\` escapes, `</style>`):** Resolvido decodificando escapes no lexer CSS, limitando cadeia/contagem de `var()` e inserindo via `CSSStyleSheet.replaceSync()` (CSSOM puro, imune a breakout `</style>`).
  5. **Consumo excessivo de GPU/CPU:** Resolvido respeitando `prefers-reduced-motion`, limitando raios extremos de `blur()`/`shadow` e isolando repaints com `contain: layout paint style`.

---

### 4. Alternativas à proposta de CSP Nonce

A proposta em `HYBRID_RENDERING_FEASIBILITY.md` (item 3) de adicionar `style-src-elem 'self' 'nonce-{N}'` no host CSP falha em três frentes:
1. Obriga geração dinâmica de `index.html` no Fastify por requisição, quebrando entrega estática pura e cache simples.
2. Expõe o nonce ao runtime JavaScript da SPA para montagem de `srcdoc` **[EVIDÊNCIA DOCUMENTAL]**.
3. **Não libera atributos `style="..."` inline** (`style-src-elem` não cobre `style-src-attr`) **[EVIDÊNCIA WEB]**, que são usados em massa por presets/regex do SillyTavern (ex.: barras de progresso dinâmicas).

**Alternativas recomendadas:**
- **Shadow DOM + `CSSStyleSheet.replaceSync()` (`adoptedStyleSheets`):** Funciona sob `default-src 'self'` intacto em `apps/server/src/http.ts`, sem `'unsafe-inline'`, sem nonces e sem alterar o servidor HTTP **[EVIDÊNCIA WEB]**. Atributos `style="..."` são extraídos e convertidos em classes dentro da folha adotada.
- **Origem de Sandbox Dedicada (`<iframe src="http://127.0.0.1:<porta-sandbox>/...">`):** Não herda CSP do pai **[EVIDÊNCIA WEB]**, útil futuramente para extensões JS.
- **SHA-256 (`'sha256-...'`):** Inadequado para mensagens dinâmicas porque o cabeçalho CSP inicial não prevê CSS de respostas geradas em runtime **[EVIDÊNCIA WEB]**.

---

### 5. Dimensionamento automático das interfaces sem barras de rolagem desnecessárias

- O desenho `height: 60vh` sem ponte de script (`HYBRID_RENDERING_ARCHITECTURE.md:62` e `HYBRID_RENDERING_FEASIBILITY.md:38`) cria inevitavelmente **barras de rolagem duplas no mobile (*scroll trapping*)** ou espaço morto excessivo, pois o documento pai não pode medir `scrollHeight` de um `iframe` opaco sem scripts **[EVIDÊNCIA WEB]**.
- **Solução definitiva (camada passiva):** Com `Shadow DOM` por ilha, o dimensionamento é `height: auto` nativo do motor de layout, sem JS, sem `60vh` e com `overflow-anchor: auto` no feed.
- **Solução se houver `iframe` (camada ativa/JS):** Exige `sandbox="allow-scripts"` (sem `allow-same-origin`) + micro-observador `ResizeObserver` via `postMessage` autenticado por token de canal, com `clamp` de altura e trava contra loop de `vh` interno.

---

### 6. Desempenho em conversas longas, streaming e dispositivos mobile

1. **Remover o cap de 4 frames com fallback textual:** Alternar entre card estilizado e texto cru ao rolar causa *scroll jitter* e perda de estado local.
2. **Atacar o custo real do feed longo:** `HYBRID_RENDERING_ARCHITECTURE.md:21` aponta que `main.tsx` renderiza toda a lista `history` sem virtualização. Aplicar `content-visibility: auto; contain-intrinsic-size: auto <altura-estimada>;` nos itens antigos reduz dramaticamente layout/paint fora da tela em mobile sem desmontar ShadowRoots, complementado por virtualização real para históricos muito grandes (> 100–150 mensagens).
3. **Worker único persistente + Cache LRU:** Manter 1 Web Worker reutilizável (reiniciado apenas se `timeout > 100ms` abortar input hostil) + cache em memória de AST validado por `(hash(source + regexVersion), policyVersion)`.
4. **Streaming:** Preservar exatamente o plano atual — zero parsing HTML durante streaming token-a-token.

---

### 7. Escolha das bibliotecas `parse5` e `PostCSS`

- **`parse5@7.1.2` + `entities@4.5.0` [EVIDÊNCIA WEB/DOCUMENTAL]:** **Escolha sólida** para parsing HTML WHATWG em Web Worker sem DOM (~43,5 KB gzip na v8; ~1,1 MB unpacked na `7.1.2` + `entities@4.5.0`). Deve ser carregado de forma **lazy** (somente quando existir candidato HTML fora de cercas Markdown) e **sem o segundo re-parse em runtime** caso a montagem use DOM API direta. (`htmlparser2`, embora menor com ~33,8 KB gzip, não garante 100% da recuperação de árvore WHATWG; `DOMPurify` depende de DOM na main thread).
- **`PostCSS@8.5.34` + 7 dependências [EVIDÊNCIA DOCUMENTAL]:** **Excessivo e inadequado para o browser neste escopo.** Carrega `picocolors` (CLI), `source-map-js` (~31 KB gzip sem uso), `postcss-selector-parser` (que teve 2 GHSAs recentes de recursão/complexidade quadrática) e `postcss-value-parser`, exigindo ainda escrever gramática manual de propriedades.
  - **Substituição recomendada:** **Tokenizador/Filtro léxico CSS Level 3 em TypeScript (~350–500 linhas, zero dependência)** combinado com o parser nativo do navegador via `CSSStyleSheet.replaceSync()`. Como alternativa única se um AST completo de valores CSS for desejado no futuro, `css-tree` (~50,5 KB gzip em 1 pacote principal) é mais coeso que a pilha PostCSS. (`lightningcss-wasm`, apesar de ~3,7–5 KB gzip, esbarra no bloqueio de Wasm sob CSP `default-src 'self'` sem `'wasm-unsafe-eval'` **[EVIDÊNCIA WEB]**).

---

### 8. Compatibilidade real com presets e extensões do SillyTavern

Para superar o SillyTavern na prática:
1. **Markdown inline dentro de blocos HTML simples:** Presets frequentemente colocam `**negrito**` ou `*itálico*` dentro de `<div class="card">` ou `<td>`. Renderizar nós de texto dentro de elementos simples com formatação inline segura evita asteriscos crus sem comprometer a estrutura da ilha.
2. **Tabs CSS passivas (`<input type="radio"|"checkbox">` + `<label>` + `:checked`):** Em `Shadow DOM`, `id` e `name` ficam isolados por ilha (zero colisão entre mensagens) e `<form>` continua bloqueado (e negado por `form-action 'none'`). Liberar esses controles inertes desbloqueia imediatamente dezenas de status bars comunitários.
3. **Atributos `style="..."` dinâmicos:** Essenciais para barras percentuais e cores geradas por Regex (`style="width: calc(...)"`). Devem ser parseados e convertidos em regras CSS seguras na folha da ilha.
4. **Extensões JS (`JS-Slash-Runner`, `MVU`, `Tavern Helper`, `QuickReplies`):** Ficam corretamente fora do escopo passivo `OBS-014.3B.3B`, mas a UI deve exibir diagnóstico claro e acionável (ex.: *"Este cartão contém scripts interativos não suportados no modo passivo"*), preservando os dados originais intactos.

---

### 9. Possíveis simplificações arquiteturais

1. Eliminar o **re-parse duplo** de `parse5` em produção usando construção DOM direta (`createElement` / `textContent`).
2. Eliminar a conversão de **narrativa para HTML de iframe** (renderizar cada ilha isolada intercalada com `<NarrativeText>` React).
3. Eliminar a janela artificial de **4 frames com fallback visual** ao usar `Shadow DOM` + `content-visibility: auto`.
4. Eliminar os **8 pacotes do grafo PostCSS** e a lista manual restritiva de propriedades/dimensões CSS.
5. Eliminar **nonces per-request** no Fastify via `adoptedStyleSheets`.
6. Remover `GuardSnapshot` de dentro do Worker: o parser recebe apenas `{ sourceText, limits, policyVersion }`, deixando toda a autoridade e checagem de sessão/audiência no controlador React.

---

### 10. Integração futura de pipelines programáveis (`Prompt Organizer` / `OBS-RES-003`)

Com base em `PROMPT_ORGANIZER.md`, manter três projeções estritamente separadas e imutáveis desde a `OBS-014.3B.3B`:
1. `OriginalRevision`: bytes/texto originais aceitos no SQLite (nunca sobrescritos por hooks — corrigindo a limitação conhecida do Prompt Organizer upstream).
2. `ContextPipelineOutput`: transformações pré/pós-montagem para envio ao provedor, inspecionáveis em `Prompt Inspector Pro`.
3. `DisplayPipelineOutput`: projeção puramente visual (`Regex Display` + futuros hooks `reply` -> `Part[]` + `OMP`), com `pipelineVersion` na chave de cache e **proibição de retroalimentar prompt ou histórico**. Futuros cliques em botões/scripts de painel serão modelados como intenções tipadas (`PanelActionIntent`) submetidas à confirmação/permissão do host.

---

## Matriz Priorizada de Recomendações

| Prioridade | Recomendação | Benefício | Risco | Esforço |
| :--- | :--- | :--- | :--- | :--- |
| **P0** | Segmentar mensagem em `Part[]` (`narrative` em React + apenas cada `panel` isolado) | Preserva tipografia, seleção, acessibilidade e streaming; evita duplicação de Markdown | Baixo | **Baixo** |
| **P0** | Adotar `Shadow DOM` + DOM API direta (`parse5` -> `createElement`, zero `innerHTML`) para camada passiva | Altura automática real, zero scroll duplo, zero cap de 4 frames, zero mudança no CSP do servidor | Médio-Baixo (mitigado por zero `innerHTML`, allowlist fechada e CSP `default-src 'self'`) | **Médio** |
| **P1** | Remover re-parse `parse5` em produção e proposta de `nonce` no Fastify | Metade do custo de parsing, cache HTTP preservado, zero vazamento de nonce em JS | Baixo (cobertura via testes/fuzzing em CI) | **Baixo** |
| **P1** | Trocar grafo `PostCSS` (8 pacotes) por Tokenizador CSS Level 3 enxuto + `adoptedStyleSheets` + `contain: layout paint style` | Zero dependências extras para CSS, destrava `var()`, `@keyframes`, `:checked` tabs, `style="..."` | Médio (exige suite negativa robusta contra `url()`, escapes `\`, ciclos de `var()`) | **Médio** |
| **P1** | Suportar Markdown inline em nós de texto simples de ilhas + `<input type="radio"\|"checkbox">` sem `<form>` | Alta paridade real com presets HUD/trackers do SillyTavern | Baixo (`id`/`name` isolados no `ShadowRoot`, `form-action 'none'`) | **Baixo-Médio** |
| **P2** | `content-visibility: auto` + LRU em memória no feed longo | Escala para 1.000+ mensagens no mobile sem destruir estado visual | Baixo | **Baixo** |
| **P2** | Reservar `iframe` em origem dedicada (`sandbox="allow-scripts"` + `ResizeObserver`) para Fase 2 (extensões JS) | Caminho limpo para `JS-Slash-Runner`/`MVU` sem enfraquecer CSP principal | Médio-Alto | **Alto (Fase futura)** |

---
---

# PARTE II — Detalhamento Técnico da Arquitetura Alternativa Recomendada

Esta seção especifica a engenharia concreta recomendada para substituir o modelo "iframe por mensagem mista + `nonce` + 8 pacotes PostCSS", servindo como referência pronta para revisão antes da abertura da branch `OBS-014.3B.3B`.

## 1. Arquitetura de Pipeline e Contrato `Part[]`

### 1.1 Separação de Projeções (Compatível com `OBS-RES-003` / Prompt Organizer)

```text
[OriginalRevision (Imutável no SQLite)]
        │
        ├──► ContextPipeline (Prompt/Planner/Inspector Pro) ──► Provedor (Chat Completion)
        │
        └──► DisplayPipeline (Projeção pura, efêmera, nunca persistida)
                │
                ├── Se OMP válido/autoritativo ──► <OmpResponse /> (React nativo)
                │
                ├── Se permissão HTML passiva OFF ou sem ilhas ──► <NarrativeText /> (React nativo)
                │
                └── Se permissão HTML passiva ON e houver ilhas candidatas:
                        │
                        ▼ [Lazy Web Worker: Parse & Validate (sem DOM)]
                     Part[] = [
                       { kind: 'narrative', text: string },
                       { kind: 'panel', root: ValidatedElementNode, styles: ValidatedStyleSheet, inlineClasses: Record<string, string>, losses: Loss[] },
                       ...
                     ]
                        │
                        ▼ [React Host]
                     Intercala <NarrativeText /> e <PassiveHtmlIsland /> (ShadowRoot)
```

### 1.2 Tipos de Contrato Propostos (Conceituais)

Ao contrário da proposta Astra, o **Worker puro de parsing não recebe `GuardSnapshot` completo**: ele é uma função determinística de transformação visual, enquanto toda verificação de autoridade (`branch`, `head`, `epoch`, `audience`, consentimento e revogação entre abas) fica centralizada no controlador React (`display-window` / `LocalDisplay`).

```ts
// Entrada pura enviada ao Web Worker (zero credenciais, zero estado de sessão)
export type ParseDisplayInput = {
  requestId: string
  source: string                 // Texto original ou saída autorizada do Regex Display
  policyVersion: number          // Bumpado a cada revisão de allowlist/CSS policy
  enableCss: boolean             // false na etapa semântica OBS-014.3B.3B; true na etapa CSS
  limits: {
    maxInputBytes: number        // Ex.: 64 KiB (medir antes de adotar definitivo)
    maxIslands: number           // Ex.: 16 por mensagem
    maxNodesPerIsland: number    // Ex.: 512
    maxDepth: number             // Ex.: 20 (status bars/tabs aninhados precisam folga)
    maxCssBytes: number          // Ex.: 16 KiB
    maxVarDepth: number          // Ex.: 8
    timeoutMs: number            // Ex.: 100 ms (supervisionado no host para terminate())
  }
}

export type InlineStyleDecl = {
  prop: string                   // Nome validado em kebab-case
  value: string                  // Valor validado pelo filtro CSS Level 3
}

export type ValidatedNode =
  | { kind: 'text'; text: string; inlineMarkdown: boolean }
  | {
      kind: 'element'
      tag: AllowedTag
      attrs: ReadonlyArray<readonly [AllowedAttr, string]>
      inlineStyle?: readonly InlineStyleDecl[] // Convertido em classe escopada no ShadowRoot
      children: readonly ValidatedNode[]
    }

export type IslandProjection = {
  kind: 'panel'
  nodes: readonly ValidatedNode[]
  cssText: string                // Folha já sanitizada, com seletores globais reescritos para :host
  losses: readonly LossRecord[]  // Perdas categóricas visíveis ao usuário (sem vazar dados brutos)
}

export type MessagePart =
  | { kind: 'narrative'; text: string }
  | IslandProjection

export type ParseDisplayResult =
  | {
      status: 'ok'
      policyVersion: number
      parts: readonly MessagePart[]
      losses: readonly LossRecord[]
    }
  | {
      status: 'literal-fallback'
      reason: 'budget-exceeded' | 'timeout' | 'ambiguous-markup' | 'policy-denied'
      losses: readonly LossRecord[]
    }
```

### 1.3 Detecção Precisa de Ilhas HTML em Meio ao Markdown

1. **Pré-scan rápido O(n) antes de acordar o Worker:**
   - Se `source` não contiver `<` fora de cercas de código Markdown (` ``` `, ` ~~~ `) e spans `` `...` ``, retorna síncrono `{ kind: 'narrative', text: source }` sem tocar no Worker.
2. **Proteção rigorosa de cercas e exemplos literais:**
   - Usa as regras de bloqueio/cerca já existentes (`narrative-markdown`) para mapear intervalos protegidos `[start, end]`. Nenhum `<tag>` dentro de bloco de código ou inline code é tratado como ilha.
3. **Detecção baseada em offsets do `parse5` (sem regex para parear tags):**
   - Fora dos intervalos protegidos, identificam-se blocos raiz HTML em fronteira de bloco (ex.: `<div>`, `<section>`, `<article>`, `<details>`, `<table>`, `<figure>`, `<header>`, `<footer>`, `<aside>`, `<nav>`, `<style>` associado ao painel adjacente) usando `sourceCodeLocation` do `parse5`.
   - **Importante para SillyTavern:** Blocos `<style>...</style>` no início ou fim de uma resposta (ou logo antes de um `<div class="status">`) são coletados e associados às ilhas daquela mesma mensagem, sem renderizar texto vazio nem exigir que `<style>` esteja fisicamente dentro do `<div>`.
   - **Reparo seguro vs conteúdo movido:** Se o `parse5` indicar fechamento implícito severo ou tag desbalanceada que invada texto narrativo fora da fronteira, a ilha candidata específica cai para fallback literal local (sem destruir outras ilhas válidas ou a narrativa adjacente, quando possível isolar).
4. **Markdown inline dentro de blocos simples:**
   - Elementos de texto dentro de tags como `p`, `span`, `div`, `li`, `td`, `th`, `summary`, `b`, `i`, `em`, `strong`, `small`, `figcaption` têm `inlineMarkdown: true` (exceto dentro de `<pre>`, `<code>`, `<kbd>`, `<samp>`). O construtor React/DOM aplica o formatador inline seguro (negrito/itálico/código inline, sem gerar novas tags HTML brutas) sobre os nós de texto já escapados!

---

## 2. Fluxo de Montagem Passiva via `ShadowRoot` + DOM API Direta

### 2.1 Por que construção DOM direta supera `innerHTML` e `srcdoc`

- **`innerHTML`:** invoca o parser HTML no elemento alvo -> sujeito a mutações *mXSS* por reinterpretação de namespaces (`<svg>`, `<math>`, comentários em atributos).
- **`parse5` AST -> `document.createElement` + `setAttribute` + `document.createTextNode`:**
  - Uma tag validada vira exatamente `document.createElement(node.tag)`. Jamais cria `<script>`, `<svg>` (enquanto não houver política própria), `<template>`, `<iframe>`, `<object>`, `<embed>`, `<base>`, `<meta>`, `<link>` ou `<form>`.
  - Todo nó de texto usa `document.createTextNode(text)` -> **impossível virar tag ou atributo no navegador**, por construção.
  - Todo atributo passa por allowlist específica por tag e regex estrita de formato (ex.: `type` em `<input>` apenas `'radio' | 'checkbox'`; `min`/`max`/`value` numéricos finitos em `<meter>`/`<progress>`; `open` booleano em `<details>`). **Zero atributos `on*`, `src`, `srcdoc`, `href`, `xlink:href`, `action`, `formaction`, `autofocus`.**
  - **Consequência:** Elimina o serializador HTML string e elimina o segundo `parse5` em produção.

### 2.2 Isolamento de `id`, `name` e CSS Tabs (`:checked`) por Ilha

No SillyTavern, painéis com abas sem JS usam `<input type="radio" id="tab1" name="tabs" checked> <label for="tab1">Status</label>`.
- Como **cada ilha tem seu próprio `ShadowRoot`**, os `id`s e `for`s e `name`s de rádio pertencem exclusivamente ao escopo daquela `ShadowRoot`!
- **Não existe colisão** entre a Mensagem #1 e a Mensagem #50, nem com elementos do Obsidian (como `#workspace-navigation`), nem envio de dados porque `<form>` é proibido e a CSP do host já impõe `form-action 'none'`.
- Recomenda-se apenas sanitizar `id`, `for`, `name` e `class` para tokens seguros (`/^[a-zA-Z_-][a-zA-Z0-9_-]{0,63}$/`) para evitar qualquer vetor de DOM Clobbering contra propriedades internas do wrapper.

### 2.3 Encapsulamento Visual, Tema e Contenção (`:host`)

Cada `<PassiveHtmlIsland>` monta um `<div class="obs-html-island-host">` com `attachShadow({ mode: 'open' })` (ou `closed`; note que `open` facilita acessibilidade/testes automatizados sem impacto de segurança quando os scripts estão bloqueados) e injeta uma folha base imutável do host + a folha validada do autor via `shadowRoot.adoptedStyleSheets`:

```css
/* Folha Base do Host (imutável, gerada pelo Obsidian) */
:host {
  all: initial; /* Quebra herança acidental de margens/bordas/estilos da UI do chat */
  display: block;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  /* Contenção física e de stacking: impede que position:fixed e z-index vazem sobre o header/composer */
  contain: layout paint style;
  transform: translateZ(0);
  /* Reintroduz tokens de tema e leitura do Obsidian como ponto de partida amigável */
  font-family: var(--obs-ui-font, "Segoe UI", system-ui, sans-serif);
  font-size: 14px;
  line-height: 1.5;
  color: var(--obs-text, #e9e5e1);
  overflow-wrap: anywhere;
}

*, *::before, *::after {
  box-sizing: border-box;
}

/* Proteção contra estouro horizontal no mobile 320px */
table { max-width: 100%; }
```

**Benefícios diretos deste bloco:**
1. **`contain: layout paint style` + `transform: translateZ(0)`:** Pela especificação CSS, qualquer elemento interno com `position: fixed; inset: 0; z-index: 999999` fica preso **exclusivamente às dimensões desta ilha**, incapaz de falsificar modais do Obsidian ou cobrir o botão `Stop`/`Send`.
2. **Alinhamento de tema opcional:** Ao expor custom properties prefixadas como `--obs-bg`, `--obs-surface`, `--obs-accent`, `--obs-text`, presets nativos ou adaptados herdam automaticamente o tema claro/escuro do Obsidian sem quebrar cores literais definidas pelo autor do preset.
3. **Altura natural:** O `:host` tem `display: block` e altura automática; quando o usuário expande um `<details>` ou clica numa aba `:checked`, o cartão cresce naturalmente dentro do fluxo do `.feed`. Se desejado pelo usuário, um botão opcional do **host** (fora do ShadowRoot) pode recolher/expandir painéis muito longos, sem aprisionar cards normais em `60vh`.

### 2.4 Conversão Segura de `style="..."` Inline

Para suportar barras de progresso e estilos inline sem depender de `style-src-attr` na CSP:
1. No Worker, o atributo `style="..."` passa pelo mesmo filtro de declarações CSS Level 3 (`prop: value`).
2. Declarações inválidas/inseguras são descartadas com registro em `losses`.
3. As declarações válidas do nó geram uma classe sintética escopada na ilha (ex.: `.obs-i-0`, `.obs-i-1` — deduplicadas por assinatura para economizar regras) concatenada ao final do `cssText` da ilha!
4. Resultado: o elemento no DOM recebe apenas `class="... obs-i-0"`, **zero atributo `style=""` no DOM** e compatibilidade 100% preservada com `style-src 'self'` sem `'unsafe-inline'`!

### 2.5 Ciclo de Vida em React e Cache

```text
1. Renderização do item de mensagem:
   - Se `view` ainda está em streaming (`run`) ou é `candidate`/`pending`: usa apenas <NarrativeText /> ou <OmpResponse />.
   - Se mensagem aceita + permissão HTML ativa:
     a) Consulta cache LRU em memória por chave: `${sha256(displayText)}:${regexVersion}:${policyVersion}:${enableCss}`.
     b) Se cache HIT: monta imediatamente `Part[]` sem acionar Worker.
     c) Se cache MISS: mostra <NarrativeText /> provisório (ou placeholder leve sem salto se já visto) e envia job ao Worker único.
2. Supervisão do Worker no Host:
   - Cancela jobs fora da janela visível / troca de branch / revogação de permissão via geração monotônica `jobEpoch`.
   - Timer de watchdog (ex.: 100 ms): se o Worker travar em entrada patológica, executa `worker.terminate()`, recria o Worker sob demanda e grava fallback literal com diagnóstico categórico local.
3. Montagem do ShadowRoot (`useLayoutEffect` / ref callback):
   - Constrói os nós na `ShadowRoot` uma única vez por referência imutável de `IslandProjection`.
   - Atualiza `shadowRoot.adoptedStyleSheets = [baseSheet, authorSheet]` (compartilhando `baseSheet` singleton entre todas as ilhas da página!).
4. Controle do Host fora do ShadowRoot:
   - Pequena borda/barra discreta **fora** do ShadowRoot (no DOM React do Obsidian) indicando origem compatível, botão reversível `"Ver texto original"` e aviso resumido de perdas caso `losses.length > 0`.
```

---

## 3. Política e Algoritmo de Tokenização CSS Level 3 + `adoptedStyleSheets`

Em vez de empilhar `postcss` + `postcss-selector-parser` + `postcss-value-parser` + 5 pacotes utilitários, especifica-se um **pré-processador léxico/estrutural CSS W3C Level 3 enxuto** (~400 linhas TS) que prepara a string CSS antes de entregá-la ao motor C++ nativo do navegador via `new CSSStyleSheet().replaceSync(safeCss)`.

### 3.1 Princípio de Segurança em Duas Camadas (Defense in Depth)

- **Camada 1 (Nosso Filtro Léxico em Worker):** Garante que nenhuma construção possa realizar requisições de rede, importar fontes/folhas externas, referenciar SVGs externos, explorar escapes ofuscados ou causar explosão exponencial de `var()`.
- **Camada 2 (Browser CSSOM `CSSStyleSheet.replaceSync()` + `ShadowRoot` `:host` containment):** Garante conformidade 100% com a especificação CSS vigente para todas as propriedades modernas (`grid`, `flex`, `subgrid`, `@container`, `@keyframes`, `clamp()`, `oklch()`, `color-mix()`, `backdrop-filter`, `aspect-ratio`, etc.) sem que precisemos manter listas manuais defasadas de propriedades! Se uma propriedade/valor for inválida sintaticamente, o próprio CSSOM do browser a ignora conforme spec sem nunca interpretar HTML.

### 3.2 Etapas do Pipeline Léxico/Estrutural no Worker

1. **Decodificação e Normalização de Escapes (Anti-ofuscação):**
   - Implementa a regra de unescape CSS Syntax Level 3 (`\<hex 1-6>[whitespace]?` e `\<char>`) **durante a tokenização**, antes de comparar qualquer identificador ou nome de função!
   - Exemplo: `u\72 l(https://evil)` ou `@\69mport` são decodificados para `url` e `@import` antes da validação.
   - Remove comentários `/* ... */` no estágio léxico (evitando truques como `u/**/rl(...)`).
   - Rejeita bytes NUL (`\0`) e caracteres de controle inválidos.

2. **Filtro Estrutural de At-Rules (`@rules`):**
   - **Bloqueadas (descartadas com `Loss` explícito na Etapa Passiva):**
     - `@import` (requisição externa)
     - `@charset` (irrelevant/controlado pelo host)
     - `@namespace` (manipulação XML/SVG)
     - `@font-face` (fontes externas/data URLs pesadas até política dedicada de fontes)
     - `@property` (pode ser avaliado posteriormente; bloqueado inicialmente por precaução de custom type triggers)
   - **Permitidas (com validação recursiva do bloco interno):**
     - `@media` (permite layout responsivo em desktop/mobile)
     - `@container` (permite cards responsivos à largura do feed!)
     - `@supports`
     - `@keyframes` / `@-webkit-keyframes` (nomes de keyframes recebem prefixo escopado opcional, embora já fiquem isolados no `ShadowRoot`)
     - `@layer`

3. **Reescrita de Seletores Globais:**
   - Embora o `ShadowRoot` já impeça seletores de atingirem o aplicativo pai, autores do SillyTavern costumam escrever regras mirando `body { ... }`, `html { ... }` ou `:root { --hp: #f00; }` esperando estilizar o fundo ou definir variáveis do cartão.
   - **Regra:** Dentro da lista de seletores de cada regra, os seletores de tipo raiz `html`, `body` e pseudo-classe `:root` (fora de contextos de função) são reescritos automaticamente para `:host` (ou `.obs-panel-root`), fazendo com que definições de tema de cards funcionem imediatamente dentro da ilha sem afetar o Obsidian!
   - Seletores fora do padrão ou com colchetes desequilibrados descartam apenas a regra problemática (ou a folha, se o desbalanceamento estrutural contaminar o restante).

4. **Política de Funções e Valores (Os Vetores Críticos):**
   - **Funções de Rede / Referência Externa (BLOQUEADAS por padrão na fase HTML/CSS passiva):**
     - Qualquer `<url-token>` ou `<function-token>` cujo nome normalizado (case-insensitive) seja `url`, `src`, `image`, `image-set`, `-webkit-image-set`, `cross-fade`, `element`, `-moz-element`.
     - **Ação:** A declaração inteira contendo a função bloqueada é descartada e contabilizada em `losses` (ex.: `{ category: 'external-resource-blocked', count: N }`).
     - *Nota futura:* Quando a política de imagens locais/proxy for aprovada em tarefa futura, o gancho entra exatamente aqui validando se o argumento de `url(...)` resolve estritamente para `/api/character-assets/...` local autorizado ou `data:image/(png|webp|jpeg)` seguro sem SVG.
   - **Proteção contra "Billion Laughs CSS" em `var()`:**
     - Permitir `--custom-props` e `var(--name, fallback)` livremente, sujeito a:
       - Máximo de declarações de custom properties por ilha (ex.: 128).
       - Máximo de chamadas `var()` aninhadas na mesma declaração (ex.: 8) e comprimento máximo do valor após sintaxe.
       - Detecção simples de ciclos diretos/indiretos óbvios entre `--a` e `--b` dentro da mesma folha (grafo acíclico simples).
   - **Limites de Estabilidade de Layout / GPU (Suaves, sem quebrar presets):**
     - `z-index`: permitido livremente (pois `contain: layout paint style` já isola o *stacking context* na ilha!).
     - `position`: `static`, `relative`, `absolute`, `sticky` permitidos; `fixed` convertido para `absolute` ou permitido apenas porque `transform: translateZ(0)` no `:host` já o contém na ilha (preferível normalizar `fixed` -> `absolute` para evitar comportamento confuso ao rolar o feed).
     - Se `prefers-reduced-motion: reduce` estiver ativo no host, o wrapper base injeta pausa/redução de animações sem descartar as regras do autor.

5. **Aplicação via `CSSStyleSheet` (Zero CSP Nonce):**
   ```ts
   // No componente React / ShadowRoot host:
   const sheet = new CSSStyleSheet()
   // replaceSync é síncrono, puramente CSSOM, não dispara script, não viola style-src 'self'
   sheet.replaceSync(projection.cssText)
   shadowRoot.adoptedStyleSheets = [HOST_BASE_SHEET, sheet]
   ```
   *Fallback defensivo:* Caso um ambiente de teste antigo não suporte `adoptedStyleSheets` em ShadowRoot (todos os Chromium/Firefox/Safari modernos suportam desde 2023), falha fechada para modo sem estilo com aviso de incompatibilidade de engine.

---

## 4. Fronteira Limpa para Evolução Futura (Extensões JS + `Prompt Organizer`)

Esta arquitetura passiva cria uma fronteira limpa em dois níveis (**Dual-Tier**), sem reescrever o que for feito na `OBS-014.3B.3B`:

1. **Tier 1 — Passivo Rápido (Esta Fase + CSS Fase Seguinte):**
   - `NarrativeText` (React) + `OMP` (React) + `PassiveHtmlIsland` (`ShadowRoot` via `parse5` + Tokenizador CSS Level 3 + `adoptedStyleSheets`).
   - Cobre cards informativos, trackers Regex, HUDs com CSS Tabs (`:checked`), tabelas, `<details>`, animações e temas responsivos sem custo de iframe e sem mexer na CSP do servidor.
2. **Tier 2 — Ativo / Programável (Fases Futuras Separadas: `JS-Slash-Runner` / `MVU` / `Prompt Organizer` UI):**
   - Quando um cartão ou extensão exigir execução JavaScript real ou hooks de `Prompt Organizer`:
     - O detector identifica `<script>` / manifestos de extensão e roteia apenas aquele widget para uma **Origem Dedicada de Sandbox** (`<iframe src="http://127.0.0.1:<sandboxPort>/widget.html" sandbox="allow-scripts">` — sem `allow-same-origin` e sem herdar a CSP do aplicativo principal).
     - Comunicação passa por `postMessage` com canal autenticado para: (a) auto-resize via `ResizeObserver` interno, e (b) emissão de **intenções declarativas** (`PanelActionIntent`, ex.: `suggestInput`, `triggerAuthorizedMacro`, `setDisplayState`), sempre mediadas e autorizadas pelo host Obsidian — **jamais** mutação silenciosa do histórico ou acesso ao cofre de credenciais.

---

## 5. Ajustes Recomendados na Ordem de Trabalho da `OBS-014.3B.3B`

Para aplicar esta revisão sem perder o foco incremental nem o rigor de segurança já estabelecidos:

| Item | Estado Atual (`OBS-014.3B.3B.md`) | Ajuste Recomendado |
| :--- | :--- | :--- |
| **Dependências da etapa** | Instalar apenas `parse5@7.1.2` + `entities@4.5.0` no `@tavern/web` | **Manter exatamente assim.** Não instalar `postcss` nem subparsers agora. |
| **Escopo de renderização** | Isolar mensagem mista inteira em `iframe sandbox=""` `srcdoc` + re-parse | **Ajustar:** retornar `Part[]` (`narrative` em React + apenas cada `panel` isolado). Usar **construção DOM direta em `ShadowRoot`** (ou, se mantiver `iframe` exclusivamente como prova de conceito nesta etapa, montar apenas a ilha e deixar registrado que `60vh`/4-frames serão substituídos). |
| **CSS** | Bloqueado nesta etapa semântica inicial (`enableCss: false`) | **Manter bloqueado na `OBS-014.3B.3B`** (validando primeiro HTML semântico + detecção Markdown + fallback + worker timeout + testes hostis). Desbloquear CSS na tarefa seguinte usando Tokenizador Level 3 + `adoptedStyleSheets`, **sem** implementar `nonce` no Fastify. |
| **Testes de Segurança Obrigatórios** | Semântico, hostil, limite+1, equivalência de árvore, interceptação DNS/socket + navegador | **Manter integralmente** (incluindo mXSS com namespaces/entidades, atributos `on*`, URLs em atributos, `<svg>`, `<form>`, `autofocus`, `worker.terminate()` em 100ms e screenshots desktop/320px em EN/PT-BR). |

---

*Fim do parecer técnico e detalhamento arquitetural.*

# Arquitetura e mapa de código

Aplicativo estático/PWA, JS nativo, GitHub Pages, documento local e sincronização Supabase opcional. boot.js carrega módulos sequencialmente após downloads/preload; extensões decoram OrbitaCore. Examinar código e consumidores antes de alterar.

| Arquivo | Responsabilidade |
|---|---|
| index.html, styles.css, assets/ | Estrutura, tema, navegação e recursos visuais |
| boot.js, sw.js, manifest.webmanifest | Inicialização, cache, PWA, armazenamento durável |
| app.js | OrbitaCore, estado, objetivos, disponibilidade, rotas, renderização e salvamento |
| stage2.js / css | Planejamento, focos, tarefas, rotinas, recorrências e blocos |
| stage3.js / css | Ciclos, matérias, sessões, fila e carga de estudo |
| stage4.js / css | Fechamento, snapshots, estatísticas, orientador, metas e diagnósticos |
| stage5.js / css, config.js | Auth, sincronização, backup, conflitos, configuração pública do cliente |
| stage6.js / css | Complementos de objetivos, agenda ocupada e revisões |
| stage7.js / css | Cronômetro, pausas, correções, sons, notificações |
| stage8.js / css | Mural, anexos, seleção, importância, vínculos e indicadores |
| stage9.js | Relatório para IA gerado localmente |
| academic-text.js, assets/katex/ | Apresentação acadêmica compartilhada, prévia e análise de expressões e links |
| smart-date.js | Campos de data/hora, atalhos e validação |
| supabase/migrations/ | SQL de persistência, RPC, RLS e integridade |
| tests/ | Verificações simuladas e Chromium |
| .github/workflows/pages.yml | Verificação automatizada |
| stage10.js / css | Agenda, diário, consultas, menus e mensagens |
| stage11.js / css | Organizar, consultas de objetivos, estudos e cronômetro |
| mobile.js / css, theme-light.css | Adaptação específica de dispositivo e tema |

## Inicialização e cache
- Barreira global de boot loading/ready/error; nenhuma tela legada transitória. Validar versão do núcleo, Estudos, Agenda e Organizar, scripts e estilos; render definitivo após módulos completos. Dados locais válidos não aguardam rede; recuperação IndexedDB quando ausentes/inválidos. Sync inicia depois de renderização inicial.
- Cache URLs exatas por release, não servir módulo antigo como fallback; manter predecessor para abas existentes. Não apagar dados para atualizar cache. Ver [manutenção](manutencao.md).

## Dependências e fluxos
| Origem | Consumidores a revisar |
|---|---|
| Sessão/ciclo/tempo (stage3/7) | Início, Planejamento, stage4, stage11, stage9, stage5 |
| Fechamento/snapshots (stage4) | histórico, avaliações, estatísticas, sync |
| Agenda/rotinas (stage2/6/10) | Início, disponibilidade, evolução, sync |
| Pastas (stage3/11) | filtros, stage7, consultas, merge stage5 |
| Lembretes (stage8) | sessão/foco, anexos, sync, mobile |
| Preferências (app/stage4/5/7) | tema, navegação, sons, cache e dispositivo |
| Retificação (stage4/7/11) | projeção corrente, stage3, gráficos, stage9, sync; original intacto |

## Contratos técnicos
- stage10: planner.dayJournal por data, notas sanitizadas, paginação em memória; futureMessages e routineExceptions preservam identidade.
- stage11: área Organizar e consultas de Perfil; filtros sem alteração de registros. stage3: studies.folders, cycleId/folderId, orgOrder e estrutura transacional.
- stage4: capture/finalize, avaliação longitudinal, evaluationMode e projeção de retificações. stage7 centraliza tempo, pausas e sons; stage9 exporta relatório factual. stage5 reconcilia documentos e eventos; ver contratos de dados.
- app.js fornece menus compactos e navegação contextual; preservar handlers, foco e validações dos módulos. mobile é camada condicional de adaptação.

Mapeamento detalhado das regras por função no [índice](indice.md). Dados e merge: [documento próprio](dados-e-sincronizacao.md). O [snapshot histórico](historico/6.00/docs/arquitetura.md) conserva decisões e identificadores anteriores; não tratar implementação histórica como atual.

## Histórico de ações
`undo.js` observa operações locais síncronas salvas pelo Core e grava diferenças dos campos autorizados, sem substituir o documento inteiro. Carregado após módulos e interface móvel. O histórico em memória é invalidado na importação de nuvem e diante de alterações externas relevantes. Consulte [contratos](regras-de-negocio.md).

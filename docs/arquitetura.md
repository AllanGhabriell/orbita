# Arquitetura do Órbita

Aplicativo estático/PWA, JavaScript nativo, GitHub Pages, documento local e sincronização Supabase opcional. Módulos carregados em sequência por boot.js decoram a renderização de OrbitaCore; consulte o código antes de alterar contratos.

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
| stage9.js | Relatório factual para o Conselho |
| smart-date.js | Campos de data/hora, atalhos e validação |
| supabase/migrations/ | SQL de persistência, RPC, RLS e integridade |
| tests/ | Verificações simuladas e Chromium |
| .github/workflows/pages.yml | Verificação automatizada |

## Estado e sincronização
state.planner, state.studies, state.evolution, state.timing e state.reminders são componentes do documento local. C.save() persiste e aciona sincronização; IndexedDB é espelho e armazenamento local não é backup definitivo. Supabase sincroniza o documento versionado orbita_documents.content por RPC orbita_commit; preservar conflitos e políticas existentes. Proteção do banco depende da configuração real. Não alterar esquema, RLS ou chaves sem autorização.

Interface e código estático não são fronteira de segurança. Não guardar segredos no cliente. Ocultação real de critérios exige execução em backend autorizado, autenticação e controles; não foi feita nesta atualização.

A partir da 5.43, stage5 compara conteúdo compartilhado independentemente da data consultada, aparência e reminderUi; importações de nuvem preservam essas preferências do aparelho. O documento conserva a estrutura legada para compatibilidade com backups, e os metadados locais guardam também o hash compartilhado. Alterações simultâneas de registros continuam exigindo reconciliação explícita.

A 5.44 guarda uma base confirmada por conta e um par de recuperação local/nuvem no IndexedDB. O merge usa identidade de registro em coleções conhecidas, chaves de ocorrências e comparação de três versões; coleções sem identidade confiável são tratadas conservadoramente. Excluir só é inferido a partir de base confiável. Snapshots definitivos não são alterados; o RPC mantém checagem de revisão e integridade. A inicialização de Auth aguarda os módulos locais para evitar comparação de estado incompleto.

A 5.45 reconcilia datas de visualização e metadados de notificações/revisões do Orientador por recência, preservando compromissos explícitos. A apresentação usa campos traduzidos e referências por nome, não serialização dos objetos. A seleção permanece local à revisão até o envio validado.

Na 5.51, app.js identifica a área de navegação de rotas internas por OrbitaStage3.area/section e OrbitaStage4.section; as rotas técnicas estudos, evolucao e fechamento continuam válidas para preservar ações existentes. O seletor de seções não modifica o documento. Preferências seleciona painel por estado de interface; a data e os registros não são alterados por essa seleção. A tela Início não recebe a navegação de seções.


A Agenda 5.52 usa stage10.js/css, decorador final de OrbitaCore, e planner.dayJournal (chave por data). O registro pessoal é independente de evolution.closed. O merge de stage5 trata a data como unidade de conflito; o banco permanece inalterado.


5.53: stage10.js renderiza a Agenda como visão própria, preservando ações existentes de stage2 e consultas stage3/stage6; o decorador do Início não muda. Preferências de exibição em orbita:agenda-ui:v1, somente no dispositivo. Busca reconstrói índice de entradas, registros de execução e snapshots; não altera registros históricos.


5.54: planner.registryArchive guarda booleano por identidade, sincronizado por merge individual. Não é o arquivamento operacional. A proteção de snapshots de stage5 exige igualdade integral; redigir títulos dentro de snapshots exigiria migração de protocolo e dados. Não há remoção automática nem migração SQL nesta versão.


5.55: planner.erasedEntries mantém evidência sem texto; merge monotônico, rejeição de divergências e remoção de duplicata operacional. evolution.weekRatings congela novas notas semanais encerradas. Retenção é local ao fluxo da Agenda, não serviço de segundo plano. A RPC atual protege igualdade integral dos snapshots e limita documento a 5 MB. Não há migração aplicada; para remover conteúdo de snapshots existentes, projetar separação de conteúdo e fatos, redigir também feedbacks e cópias, revisar RPC, tombstones no servidor, backups e clientes legados; testar em projeto de homologação antes de ativar. Motor público permanece no cliente.


5.56: app.js encaminha Agenda diretamente a OrbitaAgenda e mostra estado neutro até carregamento; boot.js atualiza os dois indicadores visuais de versão. Novos mapas opcionais planner.registryPinned, routineExceptions, futureMessages, merge por identidade no stage5. Sem alteração SQL. Diário usa mapa existente; mensagens e exceções não são entradas do motor de avaliação. Rotinas consultam exceções em occDate preservando registros. Limitações anteriores de retenção e backend permanecem.


5.57: rota diario pertence à área planejamento. planner.dayJournal conserva campos legados e acrescenta title/notes; merge continua por data. Reutiliza compactação raster de stage8, com limite adicional e checagem de tamanho do documento. Não há migração SQL. Formatação baseada em texto e marcação segura renderizada após escape; não armazenar HTML. Menu de estudos no body para não cortar pela rolagem interna.


5.58: rota legado diario redireciona para planejamento. Diário abre em modal, notas rich têm html sanitizado, text e background; preservar formatos plain/markdown. Utilização usa localStorage orbita:usage:v1, por aparelho, sem sincronização; intervalos de 15s e ociosidade de 60s, sem histórico inventado. Sem migração SQL.


5.59: stage10 mede altura do conteúdo no DOM, segmenta blocos longos com Range preservando marcação sanitizada e quebras; anexos ficam em caixas de altura limitada. Páginas são mantidas em memória apenas para o diário em leitura, recalculadas em resize. Áudio de papel sintetizado por Web Audio, sem dependência externa. Sem alteração do documento sincronizado ou SQL.


5.60: stage11.js/css decoram somente área organizar, após os módulos existentes. Ações de cadastro/edição usam stage2/stage3; busca aproximada reutiliza matchTextRows de stage10. Filtros/seleção em memória, sem persistência de consulta. Índice de registros usa fatos conhecidos e não cria datas. Sem migração SQL.


5.61: o bootstrap define estado loading/ready/error e identificação única de release. Planejamento em produção renderiza somente após módulos completos e validação de compatibilidade do núcleo, Estudos e Agenda. Fallback legado existe apenas para testes isolados sem bootstrap. Cache PWA usa URLs versionadas exatas, precache com reload, sem substituir código por outra versão; mantém predecessor para abas abertas. HTML novo não contamina cache do release anterior. Não altera dados ou sincronização.


5.62: stage11 fornece consultas de objetivos, estudos e cronômetro; stage3.summarize conserva snapshots. stage4.timeSeries acrescenta planejamento aos pontos. stage6 reaproveita relatório de dicas no agendamento. stage7 expõe histórico filtrável. Sem mudanças SQL.


5.63: estudo armazena minutos; stage11.studyDuration converte para horas somente ao passar ao formatador C.hoursLabel. stage4 separa ausência de estudo planejado de zero registrado; gráfico usa dados originais sem interpolação. Alterações somente de consulta e apresentação.


5.64: studyCurvePaths em stage4 gera curvas cúbicas com controles limitados ao intervalo dos extremos, separa segmentos adjacentes de pontes sobre lacunas e não extrapola. timeSeries permanece intacta; interpolação é exclusivamente geométrica, sem novos dados ou alteração de cálculos.


5.65: stage4 studyEvidence/studyCredit usam registros efetivos, contexto e histórico anterior; studyDay e carga longitudinal não dependem de vagas sem execução. stage3.summarize expõe dias com estudo; stage11 apresenta totais e matérias efetivas. Gráfico principal somente realizado; comparação opcional em detalhes. Sem migração SQL ou alteração de snapshots.

5.66: stage3.js separa configureTodayStudies de openStudies (biblioteca). stage11.js controla a expansão local de cada objetivo; stage6.js fornece goalDetails e mantém os manipuladores de etapas. O painel antigo é apenas fallback sem o módulo de Organizar. stage4.js admite leitura provisória opt-in de hoje exclusivamente na análise do Orientador; a consolidação mantém a chamada sem preview e os snapshots não são escritos pela consulta.

5.67: stage4.js separa mentorOverall/mentorRows/restContext/longitudinalIssues do motor de notas diárias e semanais. Reutiliza snapshots fechados e captura somente registros explícitos em aberto; datas passadas abertas não herdam disponibilidade ou objetivo atuais. mentorPeriod é consulta sem modificar a avaliação geral; consulta e seletores são estado local da interface. Notas diárias/semanais armazenadas e compromissos mantêm contratos anteriores. Não há mudança SQL ou persistência de nota geral nesta versão; ela é calculada a partir dos registros disponíveis. Limitações: histórico antigo com contexto ausente permanece incompleto; análise determinística não interpreta o motivo em linguagem natural nem verifica sua veracidade.

5.68: app.js distingue toque/pressão vertical por temporizador e requestAnimationFrame; cancela em mudança de rota, abertura de modal, soltura, perda de foco ou ocultação. stage10.js mantém seleção de região e prazo de destaque independentes; navegação de abas usa elementos reais da área. stage3.js normaliza datas do planejador e bloqueia semana anterior à semana de primeiro acesso; cartões anteriores sem controles nem alvos de arraste. openPlannerAt centraliza entrada e rolagem. Sem migração ou mudança de registros.

5.69: studies.folders é lista opcional por ID, cycles.folderId é vínculo opcional. stage3 mantém operações de estrutura e cópia com novos IDs para ciclos/matérias/assuntos; ordem de pastas é a ordem da lista, ciclos usam orgOrder (sem alterar ordem usada fora da biblioteca), matérias usam order. stage11 mantém pasta aberta somente em memória e reutiliza pesquisa e menus. stage5 reconcilia listas folders/topics por ID e bloqueia vínculos órfãos de ciclos. Arquivamento de pasta é filtro de consulta, sem cascata operacional; pausa do ciclo usa archived para compatibilidade operacional e paused para distinguir na biblioteca. Sem alteração SQL.

5.70: stage3 resolve pasta por cycleId atual; normalizedFolder, inStudyFolder e folderChoices são compartilhados com stage11/stage7. Preferências de filtro usam localStorage por contexto, sem sincronizar registros. summarize conserva dimensões anteriores e agrega por ID em folders/cycleIdentities, sem regravar snapshots. Planejamento filtra apresentação apenas, seleção em lote é limpa ao trocar filtro; operações integrais conservam dados. structureTransaction restaura listas estruturais em falha de persistência; exclusão verifica sessões, snapshots, modelos e lembretes, bloqueia cronômetro ativo. Sem migração SQL.

5.70: merge conhecido de cycles separa o par folderId/orgOrder da parte operacional; conflitos simultâneos de localização não decidem progresso. Exclusão confirmada de pasta com ciclo concorrente mantém o ciclo solto; vínculos de sessão e histórico continuam protegidos. Sem base conhecida, divergências continuam exigindo reconciliação.

5.71: app.js fornece compactGroup e tratamento de teclado/clique nos primeiros handlers do núcleo, com precedência nos listeners de captura da Agenda e Organizar, isolado por data-orb-compact; módulos stage2/3/7/8/10/11 mantêm seus data-actions e validadores. Menus são apresentação, não alterações de estado. Esc restaura foco quando possível. Submenus recalculam posição e fecham em resize; sem mudanças de schema ou SQL.

5.72: boot.js valida estilos versionados e módulos críticos (núcleo, Estudos, Agenda, Organizar). render() usa barreira global de boot para todas as rotas; chamadas durante boot atualizam só estado de carregamento/rota, nunca publicam a composição parcial. Ao finalizar boot, renderizar a rota atual antes de resolver OrbitaBootReady. Em falha, mostrar estado de erro explícito. Mantém renderização síncrona, composição em string e commit único do conteúdo final por render. Compatibilidade de testes isolados sem bootstrap preservada. Redesenho da mesma seção preserva rolagem (exceto Início); navegação explícita conserva seu comportamento.

5.80: stage7 centraliza efeitos curtos sintetizados, usando o contexto de áudio já existente; stage10 encaminha eventos de escrita, exclusão e páginas sem modificar o documento. Preferências em timing.settings; ambientação em evolution.settings, aplicada em stage4 após render. Não depende de serviços externos nem altera banco.

5.81: stage4 mantém bossPicker, bossFlare e comparação consultiva; stage7 intercepta apenas solicitação manual antecipada, após efetivar a pausa, e monitora pausa prolongada. A configuração de voz dos três perfis comuns não altera critérios. Nenhuma migração; snapshots e notas originais permanecem intactos.

5.82: stage4 centraliza evaluationMode/originalRating/currentRating/displayRating/mentorWeek, commandCandidate e quoteLedger, com merge por chave em stage5. stage7 oferece tick para eventos enquanto navegador aberto; stage3 abre formulário padrão de sessão extra após aceitação. stage9 inclui perspectiva e notas dos dias fechados no relatório. stage5 mostra borda de conta desbloqueada, sem migração SQL. createdAt apenas em novos objetivos e cópias. IDs de citações e recompensas são estáveis; manter compatibilidade com registros antigos.

5.83: app.js mantém períodos temporários de disponibilidade com prioridade inferior a exceções pontuais. stage6.js resolve a agenda recorrente, regras e versões anteriores por grupo; os consumidores usam disponibilidade líquida e snapshots fechados. stage5.js integra períodos por ID e regras por grupo. stage4.js centraliza rigor da avaliação e personalização independente da comunicação.


## 5.85 — Bastidores e identidade do Orientador
Diálogos ficcionais autorais, independentes de notas, dados e sugestões. Somente Preferências → Sobre e Preferências → Orientador (incluindo seletor aberto explicitamente). Sobre tem conversa semanal sorteada sem repetição recente e reações ocasionais a visitas; recarga não troca a conversa semanal. Aviso local discreto, sem toast global, som, modal automático, recompensas ou catálogo. Reações temporárias voltam ao diálogo semanal; histórico leve exclusivamente local neste navegador, sem sincronização ou dados de estudo. Admissão inicial ao Implacável mantém confirmação e termo originais, acompanhados de falas dos colegas; mudança confirmada apresenta despedida e recepção contextual. Apresentações em primeira pessoa, perfis distintos, SVG existente, CSS localizado e redução de movimento. Não inserir Bastidores em Início, cronômetro, planejamento, evolução ou outras áreas. Não alterar avaliação, protocolo de compromisso, histórico nem banco. Personalidades: Compreensivo acolhedor, Equilibrado analítico e mediador, Exigente professor rigoroso, Implacável comandante conciso e seco; humor respeitoso, sem ataque pessoal. Futuras falas devem variar sem incentivo à busca compulsiva de eventos.


## 5.88 — Experiência mobile sem descaracterizar o Órbita
Camada `mobile.js` / `mobile.css`, integrada no bootstrap e cache. Regras novas exclusivamente sob `body[data-orb-mobile="true"]`; desktop automático mantém DOM, layout, ações e mouse originais, mesmo com janela estreita. Identificação combina sinais do navegador, toque, ponteiro, hover e menor dimensão física disponível; não depende de largura da viewport ou HTTP. Tablets identificáveis permanecem no layout anterior. Override local por aparelho em Interface → Adaptação do dispositivo (layout padrão desliga somente a camada adicional; não força largura desktop). Cinco abas em uma linha preservam nomes e ordem; agenda semanal reduz metadados visuais, mantém descrição acessível, barra de carga e diário; detalhe do dia contém informações completas. Planejamento de estudos usa cartões legíveis e sem rolagem interna na vertical. Início no telefone mantém ações e hierarquia; analisador de carga vai ao final, sem suprimir avisos. Descrição de objetivo e registros auxiliares da agenda expansíveis. Deslizamento horizontal amplo muda dia no Início e período na Agenda, sem substituir botões; preservar rolagem vertical, zoom, formulários, cronômetro, bordas, ações e elementos arrastáveis. Puxadores de toque permitem reorganizar fila pendente, sessão planejada, pasta/ciclo/matéria e lembretes, com indicação de destino, autoscroll e alternativa por menu. Usar validações/ações existentes (homeMove, mobilePlanDrop, mobileStudyDrop, moveNote), preservar dias fechados, sessão ativa, prioridade/fixação, histórico, ID e dados. Toque longo em contexto válido aciona menu existente; não modificar atalhos desktop. Menus contextuais no rodapé somente no celular. Não alterar motor de avaliação, sincronização, banco ou identidade visual. Testes isolados e Chromium com toque CDP, mouse desktop, largura estreita, orientação, cancelamento e controles; não declarar testes não executados.


## 5.89 — Refinamento mobile, identidade e prioridade
Somente no modo celular: preservar ícones, nomes e identidade desktop; abas principais e filtros de estatísticas em uma linha, sem ícones inventados. Cronômetro conserva círculo e escala; controles pausa/modalidade/finalização/mais opções alinhados, modalidade como parte da pausa, mais opções com os três pontos originais. Planejamento reserva colunas próprias para puxador, corpo e menu; metadados repetidos de sessões consecutivas são compactados, sem alterar registros; destaque de hoje branco/neutro. Agenda compacta ferramentas, remove disponibilidade duplicada quando não há ressalvas, mantém sete dias e permite expansão exclusiva por toque explícito, com transição de aproximadamente 220ms e fallback de detalhes abaixo da semana estreita; respeitar movimento reduzido e seleção rápida. Não usar swipe (nem multitoque) para alterar dias, semanas ou abas: somente botões; pressionar setas pode repetir, com cancelamento e validação. Arraste dedicado, toque prolongado e alternativas por menu permanecem. Não exibir ajuda exclusiva de teclado, instruções Ctrl/Shift/Esc, clique direito ou configuração de hover no telefone; controles de visibilidade acessíveis sem mouse, sem mudar preferências sincronizadas ou atalhos físicos. Mural fechado encaixado no cabeçalho do Início mobile para não cobrir ações; mural aberto continua movível e redimensionável, notas reorganizáveis. Desktop preserva aparência, ícones, menus, atalhos e posicionamento. Testar geometria real (sem sobreposição), viewport estreito, seleção rápida, scroll, cancelamento, timer ativo e regressão desktop. Política 5.89 prevalece sobre sugestões de swipe e ícones específicos da 5.88. Não alegar validação visual antes de executar Chromium; publicação e CI são estados separados.


## 5.90 — Claro mobile e retenção sem prazo
A opção de retenção de secundárias concluídas com valor persistido 0 tem rótulo “Nunca excluir”; desativa exclusivamente a exclusão automática, mantendo exclusão manual, prazos de 2–12 meses e proteção dos snapshots. Não alterar valores existentes nem restaurar registros apagados. Configuração em Agenda → Exibição → Retenção, compartilhada entre dispositivos. O claro mobile usa tokens exclusivos sob body[data-orb-mobile="true"][data-theme="light"] em mobile.css: fundo cinza azulado #DCE3EC, superfícies #F5F7FA, controles #FFFFFF, seleção #D3E2F5, ações #24569B, texto #192D48, secundário #53657A, contorno funcional #667A91. Bordas decorativas discretas e estados semânticos preservados; manter cores específicas de lembretes, diário e personagens. Verificar contraste WCAG AA 4,5:1 para texto comum e 3:1 para limites funcionais; testes de tokens não equivalem a certificação integral. Não substituir ícones, reduzir cronômetro ou modificar paleta desktop/escura. Listas Organizar mobile seguem rolagem principal, sem barras internas concorrentes; novo toque intencional limpa supressão de clique após arraste, sem reativar gestos de navegação. Testar temas claro/escuro, telefone real/emulado (UA e toque), desktop e orientação; registrar resultados de Chromium e publicação separadamente.


## 5.91 — Bastidores longos e datas especiais expansíveis
Identificação de datas comemorativas cadastradas no Início (desktop e mobile): estrela discreta recolhida por padrão, clique revela rótulo compacto, clique no rótulo expande nome completo em fluxo normal, sem modal/overlay/zoom de página; fechar recolhe. Sem indicador em datas comuns ou quando desativado. Mudar data/rota recolhe; render da mesma data preserva estado. Não mexer no restante do Início. Bastidores: 158 cenas semanais, 20 de visita (12 variantes raras), 49 comemorativas, 5 seletor e 3 admissão, total 235; 60 novas premissas com duas continuações, 16 variantes especialmente longas (24 falas); originais preservam índices e ganham desenvolvimento. Ficção local, avatares originais, sem IA remota, sem notas, notificações ou escolhas de evento. Apenas Sobre reproduz mensagens individualmente com indicador de digitação por perfil, pausas, avanço discreto e rolagem que acompanha até usuário consultar acima. Pausa ao sair/ocultar aba, retoma sem reiniciar; movimento desativado/reduzido revela de uma vez. Histórico local dos últimos 60 episódios em Conversas anteriores, expandido sob demanda, preservando falas já exibidas e progresso; limita armazenamento, não interfere em registros acadêmicos. Reset manual confirmado limpa somente história narrativa; nunca por mudança de versão. Eventos de visita mantêm intervalo, raros são parcela das visitas elegíveis, comemoração usa dia real. Testar escopo, troca de datas, acessibilidade, movimento reduzido, retomada e regressão do orientador. Não revelar pesos ou simular fatos reais em ficção; preservar identidade visual, claro/escuro e componentes fora do escopo.

### 5.95 — Retificação de duração
Perfil → Estudos → Histórico de sessões: corrigir duração de sessão anterior (inclusive dia definitivo), ou marcar tempo desconhecido; confirmação, motivo e reversão. Eventos independentes em evolution.events; nunca editar fotografia original, nota original, status, horários, pausas ou evidências. Último evento por data/id prevalece; reversão restaura original. Consultas, duração do cronômetro, gráficos e análises atuais usam projeção corrigida; perspectiva histórica preserva notas originais. Finalização posterior preserva duração bruta e avalia projeção corrigida. Eventos são mesclados na sincronização. Durações incomuns são sinalizadas, nunca corrigidas automaticamente. Início estruturalmente intocado.

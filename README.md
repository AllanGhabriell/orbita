# Órbita

## v5.32 — Avaliação proporcional e comunicação contextual

- Balanço diário e Orientador semanal reequilibrados; estudos e focos têm maior relevância, sem apagar rotinas não cumpridas ou prazos. Crédito de estudo considera duração prevista, conclusão e tempo parcial, sem compensar uma sessão omitida com excesso em outra.
- Revisão diária identifica rotinas e focos não cumpridos, prazos e registros faltantes; diagnóstico e citações contextualizados em vez de mensagens sobre regras internas.
- Notas históricas calculadas pela nova escala; registros encerrados preservados. Compromissos de pontuação anteriores permanecem identificados como avaliação anterior. Sem alteração de SQL.

## v5.31 — Fila de estudos e controles alinhados

- Estudos de hoje usa uma fila global ordenada, preservando resumos de ciclos e identificação da origem. Controles com espaços fixos; alfinete à esquerda de Cronometrar.
- Arraste direto pelo cartão com mouse, sem botões de movimentação ou confirmação; posições não pendentes protegidas. Ao iniciar uma sessão pendente fora de ordem, ela assume a primeira posição pendente, preservando identificadores, registros e horários informados.
- Reordenação salva no documento já sincronizado; lembretes de próxima matéria seguem a fila. Arraste com prévia flutuante e linha de inserção. Sem alteração de Supabase.

## v5.30 — Mural sem sobreposição e importância simples

- A distribuição compacta utiliza colunas nativas com altura intrínseca; grades e listas também refluem ao expandir observações. Espaço reservado para a dobra inferior. A distribuição compacta pode rebalancear as colunas ao abrir ou fechar um cartão.
- A importância do lembrete é binária (sim/não), com fixação independente. Alta prioridade legada corresponde a importante; média/baixa correspondem a comum. Ordenação manual dentro de cada grupo, cores personalizadas mantidas.
- Próxima sessão da matéria ignora sessões ativas, não realizadas e encerradas, reconhece a previsão dos ciclos e segue a ordem da agenda. A reserva acompanha mudanças do planejamento antes do início. Reservas corretamente feitas permanecem quando a sessão começa. Vínculos antigos ambíguos podem ser reescolhidos na edição.
- Sem alterações de SQL; anexos e histórico preservados.

## v5.29 — Observações com imagens integradas

- Campo único de composição: texto, miniaturas anexadas e botão discreto de imagem no canto. Ctrl+V de imagens no campo de observações; texto e anexos preservados separadamente no documento. Carrossel e ampliação mantidos.

## v5.28 — Imagens no mural de lembretes

- Anexos de imagem por seleção de arquivos ou colagem, miniaturas de tamanho fixo sem recorte, carrossel, visualizador opaco com zoom e navegação por teclado.
- Imagens raster compactadas para salvar no documento existente: até 8 por lembrete, orçamento compartilhado de 1,5 milhão de caracteres codificados, entradas de até 25 MB. GIFs são armazenados como imagem estática. A conversão em atividade solicita confirmação da remoção dos anexos.

## v5.27 — Acompanhamento diário da semana

- Pontos de atenção aparecem somente quando existem. Destaques de recordes, evolução diária, mudanças de planejamento e variações de ritmo contextualizadas pela disponibilidade. Resumo semanal de tempos e sessões; dias abertos identificados como provisórios. Sem novas notificações por atividade nem penalização automática por não repetir recordes.

## v5.26 — Comunicação contextual do Orientador

- Diagnóstico geral coerente com a nota; cobranças específicas separadas do reconhecimento. 42 mensagens e citações, rotacionadas diariamente conforme o contexto, com fontes em `docs/mentor-quotes.md`.

## v5.25 — Crescimento e pontos de atenção

- Aumento moderado da carga reconhecido como avanço. Crescimento substancial próximo da capacidade gera acompanhamento sem perda de nota; problemas concretos permanecem separados.

## v5.24 — Controle da meta semanal

- Slider personalizado nos temas claro e escuro, trilho preenchido, escala e atualização ao arrastar; precisão de 1 ponto percentual.

## v5.23 — Orientador contextual

- Avaliação de hábitos, focos, sessões, evolução da carga e gestão de pendências; disponibilidade e descanso preservados.
- Quatro personalidades, memória das cobranças, incentivo contextual e lembrete único por ausência de consulta.
- Históricos fechados preservados; avaliações anteriores não são comparadas como se usassem a mesma fórmula.
- Referências de desenvolvimento: `docs/mentor-foundations.md`.

## v5.22 — datas inteligentes

- Campos de data compartilhados: digitação e colagem em formato brasileiro, compacto e ISO, atalhos H/A/O, deslocamentos relativos e setas.
- Calendário nativo mantido; datas inválidas e limites originais validados; armazenamento ISO e contratos de formulários preservados.
- Campos de data e hora também aceitam a data por atalho, preservando o horário existente.

## v5.21 — mural personalizável e estudos em destaque

- Seleção pelo cartão inteiro, menu de seleção no botão direito, papéis dobrados para observações e ações contextuais ancoradas.
- Distribuição compacta, ordenação manual persistida, fixados no topo e retorno à ordem por prioridade independente da restauração de layout.
- Aparência ajustável, transparência real, controles personalizados e destaque para Estudos de hoje sem retirar informações.

## v5.20 — mural acessível e edição coletiva

- Ícone flutuante original da v5.15 restaurado; movimentação e redimensionamento mantidos.
- Cadeado, seleção individual/total, filtros, restauração e zoom deslizante no próprio mural; sem campos de dimensão em pixels.
- Edição em lote de cor, prioridade e fixação sem substituir textos ou vínculos. Opacidade do fundo ajustável com desfoque.

## v5.19 — consistência e equilíbrio visual

- Estudos de hoje: contadores com rótulos, número e situação de cada sessão, tempo previsto/registrado e ações explícitas de concluir e registrar.
- Menus de atividade, cronometragem e lembrete usam o mesmo estilo, hover, foco e hierarquia. Removidas as regras duplicadas do cronômetro.
- Corrigido seletor de contagem dos botões no teste Chromium do mural.

## v5.18 — mural de lembretes compacto

- O botão é substituído pelo painel ao abrir; arraste o cabeçalho para mover a janela inteira.
- Redimensionamento por oito bordas/cantos, dimensões exatas, zoom de 50 a 200% e trava nas opções.
- Conteúdo prioritário, indicadores compactos, ícones SVG e menus contextuais; dados, cores e vínculos preservados.

## v5.17 — refinamento visual

- Início com menos textos, sessões em linhas compactas, status com símbolos e cores, informações detalhadas em dicas.
- Gerenciamento de atividades e cronometragem com hierarquia e aparência compartilhadas.
- Controles, avisos relevantes, registros e regras de finalização preservados.

## v5.16 — tarefas flexíveis e mural personalizável

- Conversão de focos e tarefas, edição de tarefas antigas sem alterar dias encerrados e objetivo compacto.
- Cronômetro com três ações compactas e som no menu de pausas.
- Mural redimensionável, zoom, cores livres, filtros e fixação de lembretes no topo.
- Tela inicial mais compacta, com avisos relevantes preservados.

## v5.15 — ergonomia do cronômetro e Orientador (24/11/2026)

- Controles estáveis e menus flutuantes de pausas e ações, com acesso imediato ao lembrete sonoro.
- Gerenciamento agrupado por correções, reorganização e ações de risco; regras de registro preservadas.
- Orientador acessível pela barra superior, sem ocupar uma linha do planejamento.


## Alarme em todos os lugares e importação automática de som — novembro de 2026

- O botão **Testar conclusão / Testar pausa** agora executa o mesmo fluxo do cronômetro: aviso persistente dentro do Órbita, ícone e título destacados na aba, som em loop e notificação do sistema quando autorizada. O teste não altera estudo, minutos, ciclos ou pausas.
- O navegador pode enviar a notificação ao Windows ou Android, mas **a apresentação de banner depende do sistema e das preferências do usuário**; um site não consegue forçar sobreposição à janela do Anki. A página aberta pode sofrer limitações de temporização e áudio em segundo plano.
- Um som original do Órbita está incorporado no repositório (`assets/orbita-alarm.wav`) e funciona sem upload. Os sons anteriores permanecem selecionáveis.
- Para arquivos próprios, o navegador aceita entrada de áudio de até 40 MB (conforme suporte ao formato), decodifica, mistura os canais, recorta os primeiros 5 s, reamostra para WAV PCM mono 11.025 Hz/16 bit e salva o arquivo resultante com até aproximadamente 108 KB. O limite de **120 KB é para o arquivo comprimido salvo**, não 120 MB.
- A importação de conclusão e pausa é independente, inclusive quando o mesmo arquivo é escolhido mais de uma vez. Erros de decodificação/armazenamento são informados e preservam o som já salvo.
- Removedida a explicação redundante sobre uso do alarme abaixo das Preferências.
- Um backend de Web Push com agendamento continua necessário para **iniciar novos avisos com a página fechada**; não foi implementado.


## Gerenciamento de cronometragens e interface contextual — 04/11/2026

- Removida a faixa persistente de "Nenhum estudo ativo" acima do planejamento. O cronômetro, mais compacto, aparece exclusivamente dentro de **Estudos de hoje**, associado à sessão atual. Sem cronômetro ativo, a tela permanece limpa.
- A sessão mantém **Concluir** e **Registrar** independentemente de utilizar o cronômetro; o tempo informado manualmente continua válido.
- O menu `⋯` no cartão da sessão cronometrada permite editar totais, alterar horários/motivos de pausas, excluir uma pausa sem convertê-la em estudo, zerar todas as pausas, zerar o cronômetro ou descartar apenas a cronometragem.
- Permite ainda transferir o registro ou repartir somente o tempo estudado entre sessões abertas do **mesmo dia**, sem duplicar horas, e desfazer a última alteração durante 60 segundos (enquanto a aba permanecer aberta).
- Enquanto pausado, o menu permite desfazer uma pausa acidental, creditando o intervalo como estudo **somente com confirmação explícita**, ou zerar apenas a pausa atual sem acrescentar estudo.
- Edição do histórico requer encerrar a cronometragem como parcial; dias finalizados permanecem somente leitura. Descartar um cronômetro iniciado numa sessão pendente devolve a sessão a pendente quando apropriado, sem apagar o planejamento.
- Nenhuma migração SQL adicional é exigida: dados permanecem no documento sincronizado `orbita_documents.content`. Novos testes de lógica e do navegador foram preparados para validar as operações.


## Alarmes persistentes e notificações do dispositivo — 04/11/2026

- Ao atingir a meta de estudo ou o limite de uma pausa prolongada, o Órbita mostra um aviso persistente no canto da tela, em qualquer seção, até o usuário resolver ou dispensar. Sem alarme, nada ocupa espaço.
- MP3 personalizado é reproduzido com loop, se habilitado (padrão). Sons internos usam buffer Web Audio em repetição. Silenciar interrompe só o áudio e mantém a sessão intacta; é possível reproduzir novamente.
- Botões permitem continuar estudando, finalizar via confirmação, retomar de pausa ou corrigir horário. Avisos de bloco Pomodoro permanecem discretos, sem alarme persistente.
- Nas Preferências é possível configurar repetição de som de meta/pausa, volume, arquivos pessoais e habilitar notificações do Windows ou Android mediante permissão. O site usa Service Worker quando disponível, com alternativa do navegador.
- Notificações do sistema são enviadas enquanto a página executa. A existência do Service Worker **não significa que o site consiga disparar alarmes novos com o navegador fechado**: isso depende de Web Push com subscription, servidor e agendamento, não configurados nesta versão.
- O navegador pode impedir autoplay ou suspender áudio em segundo plano. O aviso visual é recuperado após recarga; se o som não iniciar, o usuário pode usar Reproduzir som.

## Cronômetro inteligente — 04/11/2026

O Órbita agora disponibiliza o botão **Cronometrar** em cada sessão de estudo na tela Início, um indicador global de **ESTUDO EM ANDAMENTO / ESTUDO PAUSADO / NENHUM ESTUDO ATIVO**, contagem circular de progresso, pausas com motivo (descanso, preparação de flashcards, interrupção, pausa programada), correção auditada de horários e salvamento automático local e sincronizável.

Nas Preferências, há modos contínuo, Pomodoro e personalizado, sons distintos de conclusão e pausa prolongada, volume, repetição, áudios próprios pequenos, brilho e notificações mediante permissão. A meta atingida não conclui o ciclo automaticamente; concluir é decisão explícita. O relatório prioriza tempo pausado e contexto, não a quantidade bruta de pausas.

**SQL:** nenhuma migração adicional. Os dados ficam no documento JSON `orbita_documents.content`, usando a sincronização existente `orbita_commit`. A operação com navegador fechado e alertas em segundo plano exige testes reais; o dispositivo pode restringir a emissão de som.


**Organização. Disciplina. Evolução.**

Planejador pessoal e de estudos, independente da Academia CFOP. O objetivo é organizar compromissos, disponibilidade, ciclos, hábitos e evolução com liberdade para editar tudo que não pertence a um dia já encerrado.

## Etapa atual: 5 de 5 — código preparado; conexão real pendente

**Disponível nesta etapa**
- Página inicial zerada no primeiro acesso, com orientação contextual.
- Layout minimalista, tecnológico e responsivo, com tema claro/escuro e luz do cursor.
- Navegação entre Início, Planejamento, Organizar, Perfil, Disponibilidade e Preferências.
- Calendário semanal, setas para navegar entre datas, seletor de data e retorno a Hoje.
- Disponibilidade semanal por horas totais, faixas de horário múltiplas ou descanso; exceções em datas específicas, cópia de disponibilidade para outros dias.
- Objetivos pessoais: criar, editar, definir principal, duplicar, arquivar, reativar e excluir.
- Configurações e alterações salvas localmente neste navegador.

**Disponível na etapa 2**
- Focos obrigatórios, tarefas secundárias e rotinas/hábitos: adicionar, editar, copiar, arquivar, reativar e excluir, com operações por ocorrência quando recorrentes.
- Iniciar, concluir, marcar não realizado ou pendente; registrar tempo efetivo e horário real dos hábitos (opcional).
- Priorização de tarefas secundárias, ordenação de concluídas no fim, idade das tarefas e continuidade de pendências.
- Blocos de organização com cores, edição, cópia e arquivamento.
- Planejamento por semana ou mês com navegação e criação diretamente na data escolhida.
- Recorrência semanal em dias selecionados ou mensal por dia numérico, término definido e numeração mensal opcional.
- Copiar semana, mês ou programação de um bloco para mês-alvo, com prévia e opção para pular duplicatas ou substituir entradas sem registros.
- Focos remanejados preservam a origem e o motivo; pausas registram motivo, momento e carga anterior; eventos mantidos para análises futuras.
- Avisos de conflito entre horários e carga planejada superior à disponibilidade.
- Sem login, esses registros permanecem locais. A etapa 5 acrescenta a integração com banco ao conectar a conta.

**Disponível na etapa 3**
- Múltiplos ciclos de estudos independentes, cada um com área própria e objetivo opcional.
- Matérias ordenáveis, repetição de sessões por etapa, pausa com motivo/retorno manual, arquivamento, cópia e reativação.
- Rotação avança somente após a conclusão do número necessário de sessões; sessões parciais e de reforço não avançam.
- Seleção manual da próxima matéria, correção da última conclusão de etapa e trilha de eventos de mudanças.
- Sessões agendadas com data, início opcional, duração prevista, duração efetiva e situação pendente/em andamento/concluída.
- Classificação independente por área, disciplina, assunto, finalidade, ciclo e modalidade, sem misturar horas de ENEM e Eletrônica.
- Modalidades de estudo criadas pelo usuário, sem opções pré-cadastradas na conta.
- Vínculo opcional entre sessão de estudo e foco obrigatório, evitando dupla soma das horas planejadas.
- Analisador de carga por data, com alerta de sobrecarga e conflitos de horário, sem remanejamento automático.
- Estatísticas reais por área, matéria, assunto, modalidade e ciclo; ausência de duração não é registrada como zero de estudo.
- Painel de estudos acessível pelo Início e por Organizar; ciclos arquivados ficam disponíveis para consulta/reativação.

**Disponível na etapa 4**
- Revisão dos compromissos e estudos por dia, com confirmação explícita `FINALIZAR`.
- Fechamento **definitivo pela interface**: uma vez encerrado, o dia fica apenas para consulta; a versão congelada dos dados não é alterada por edições posteriores em tarefas, ciclos ou disponibilidade.
- Alertas de datas anteriores pendentes e orientação para fechar na ordem, sem impedir registros do dia atual.
- Relatórios diários, semanais, mensais e anuais; diferenciação entre **provisório** e **consolidado**. Semana personalizada respeitada.
- Métricas por focos, hábitos, pontualidade, estudo, descanso e tempo estimado/real. Resultados ausentes não viram horas imaginárias.
- Registros opcionais de questões, acertos e qualidade percebida nas sessões.
- Orientador de desempenho baseado em regras rastreáveis, histórico e amostra; cobra o plano, reconhece constância e evita criticar descansos planejados.
- Lembretes discretos que podem ser adiados ou desativados, e conquistas verificáveis que exigem vários dias de compromissos cumpridos.
- Comparações descritivas entre períodos com pelo menos cinco dias fechados e metas comparáveis em cada período.

**O código da etapa 5 está pronto;** autenticação real, aplicação do SQL e homologação de sincronização dependem de sua configuração no Supabase.

> Importante: a imutabilidade já é aplicada na interface. O SQL da etapa 5 prepara proteção no banco, que só passa a valer após a migração ser executada no Supabase e os dados sincronizados.



### Abrir o site
Quando a publicação automática do GitHub Pages estiver habilitada:

**https://allanghabriell.github.io/orbita/**

A publicação usa `.github/workflows/pages.yml`. **A primeira tentativa falhou:** o GitHub recusou a ativação automática do Pages com o erro `Resource not accessible by integration`. Abra **Settings → Pages → Build and deployment → GitHub Actions** para habilitar o Pages uma única vez, depois execute novamente o workflow **Testar e publicar Órbita**. **Atualização:** um deploy posterior do workflow foi concluído com sucesso. O endereço público ainda precisa de conferência visual em navegador real.

Também é possível abrir `index.html` em um navegador para testar a interface estática.

### Testes
O repositório tem um workflow de verificação e os testes `tests/stage1.test.mjs`, `tests/stage2.test.mjs` e `tests/stage3.test.mjs` e `tests/stage4.test.mjs` e `tests/stage5.test.mjs`, executáveis com Node.js 22:

```bash
node --check app.js
node --check stage2.js
node --check stage3.js
node --check stage4.js
node --check stage5.js
node --check boot.js
node --check sw.js
node --test tests/*.test.mjs
```

### Dados e banco
Durante as etapas 1–4, os registros são provisórios e locais (`localStorage`). A etapa 2 armazena atividades em `state.planner` e a etapa 3 armazena os estudos em `state.studies` e a etapa 4 congela os registros em `state.evolution.closed`; a etapa 5 adiciona um espelho IndexedDB e prepara sincronização Supabase. O histórico de alterações permanece no modelo. Uma migração será necessária na etapa 5. Não há SQL nesta fase. A integração Supabase, login Google, funcionamento offline com sincronização e regras RLS acontecerão **somente na etapa 5**, conforme combinado. Não confie no armazenamento local como backup definitivo; limpar dados do navegador pode apagar as configurações.

### Acompanhamento obrigatório
- [ESCOPO.md](./ESCOPO.md) — requisitos completos do projeto, revisados a cada etapa.
- [CHECKLIST.md](./CHECKLIST.md) — o que está feito, pendente ou em validação.
- [PROGRESSO.md](./PROGRESSO.md) — relatório por etapa, problemas e próximos passos.

## Etapa 5 — banco, contas, offline e aplicativo instalável

O projeto Supabase está **pré-configurado no código público** do Órbita em `config.js`; não existe mais formulário para informar URL ou chave pública. O SQL foi entregue, mas a execução no banco e a habilitação do login Google ainda precisam ser confirmadas.

**[Guia de conexão: CONFIGURAR_SUPABASE.md](./CONFIGURAR_SUPABASE.md)**  
**[SQL completo: supabase/migrations/20261102_000001_orbita.sql](./supabase/migrations/20261102_000001_orbita.sql)**

Implementado no código:
- Login Google com Supabase Auth por OAuth/PKCE (dependente de ativação do provedor).
- Sincronização com versionamento e prevenção de sobrescrita silenciosa, resolução explícita de conflitos e proteção dos dias finalizados no banco.
- IndexedDB como espelho durável dos dados, com acesso local offline e recuperação do estado; não depende de conexão para abrir a agenda já carregada.
- Backup JSON por exportação e importação com validação e alerta de substituição.
- PWA com manifesto, ícones PNG 192/512 e service worker para arquivos estáticos, instalável em navegadores compatíveis.
- Sem chave secreta no GitHub. A URL e a chave pública do Supabase são carregadas automaticamente pelo `config.js` em todos os dispositivos.

**Limitação de validação:** o Google, a aplicação SQL e a sincronização entre aparelhos requerem um projeto Supabase conectado. Não foram testados com dados reais nesta etapa. O funcionamento offline e a instalação também precisam de teste em dispositivos reais.

## Etapas aprovadas
1. **Base e UX:** estrutura, responsividade, navegação, disponibilidade, objetivos, documentação.
2. **Planejamento:** tarefas, focos, blocos, rotinas, calendário e repetição.
3. **Estudos:** ciclos, modalidades, sessões, carga e estudos complementares.
4. **Evolução:** fechamento, estatísticas e orientador exigente.
5. **Integração:** banco, SQL, Google, segurança, offline/PWA e sincronização.

**Regra:** nenhuma etapa posterior começa sem nova autorização.

## Publicação independente dos testes — novembro de 2026

O GitHub Pages já publica a branch `main` pelo workflow nativo `pages build and deployment`. O workflow `.github/workflows/pages.yml` ficou dedicado aos testes, para evitar dois deploys concorrentes e impedir que uma falha de teste torne a etapa de publicação `skipped`. Os testes continuam ativos, e falhas devem ser corrigidas; o site poderá receber commits mesmo quando algum teste falhar. A verificação do Service Worker usa a versão real de CSS referenciada no HTML, evitando falhas por números de versão antigos.

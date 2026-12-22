# Diário e mensagens futuras

- Notas e avaliação pessoal são opcionais, por data, em planner.dayJournal, independentes dos snapshots definitivos e do motor do Orientador. A nota pessoal não é entrada de cálculo, diagnóstico ou feedback. Ausência não significa zero; nota zero é válida. Não avaliar datas futuras. Anotações podem ser editadas sem alterar fatos do fechamento. No Início, a folha aparece ao lado de Meu dia somente quando há notas. Leitura contínua do dia, sem edição nem acesso a outros dias. O atalho de escrita entre Orientador e tema abre o editor para a data exibida. Salvar ou voltar mantém o Início e a data selecionada. Em telas estreitas os controles podem ocupar uma segunda linha.

diário por data mantém nota legada, título e lista de notas independentes; editar/excluir nota não altera avaliação ou execução. Formatação restrita, sem HTML arbitrário; imagens raster compactadas, até quatro por nota e orçamento global do diário. Mensagens guardadas passam a ser notas próprias. Nenhuma alteração no motor de avaliação. Configuração de rotinas em Tudo é apenas visual. Preservar ações de cópia e edição de estudos por menu contextual e arraste.

manter notas antigas e avaliações; editor rico armazena texto para busca e HTML limitado a formatação segura, sem recursos remotos. Links seguros e fórmulas coladas com anotação LaTeX seguem o [tratamento compartilhado](../texto-academico.md). Modo livro percorre somente datas com notas, uma ou mais folhas por data. Uso ativo é indicador local desde início da medição, nunca critério do Orientador nem reconstrução retroativa. Nota não selecionada continua ausente. Nenhuma mudança na execução ou snapshots.

paginação é somente apresentação, não altera texto, anexos, notas nem snapshots. Percorrer apenas datas que têm notas, continuar em folhas adicionais do mesmo dia antes de avançar a outra data. Ao voltar de um dia, abrir a última folha do diário anterior. Edição histórica permanece independente da avaliação. Preferências de som e papel são locais.
- Diário integrado à Agenda, por data, com título e múltiplas notas; rota legada redireciona ao Planejamento. Editor rico sanitizado, texto pesquisável, imagens raster compactadas; preservar formatos antigos. Edição de dia antigo não altera avaliação, execução ou snapshot.
- Modo livro somente leitura: folhas uniformes, paginação por espaço real, sem perder caracteres/anexos; datas esparsas, transição e som opcional. Proteção de rascunho ao fechar.
- Mensagem futura é opcional, programada na Agenda e entregue na data correspondente no Início; não altera nota nem cria compromisso.
- Código: stage10, stage8 (imagens), stage7 (sons), stage5 (merge por data). planner.dayJournal, planner.futureMessages.
- Testes: stage10, browser-journal, browser-diary-book, browser-schedule, interaction-sounds, sync-devices.

## Biblioteca e leitura

Agenda → Diário mantém a entrada diária e a leitura direta. Biblioteca e Sumário consultam os mesmos registros, sem cópias anuais. A lista começa no ano do primeiro acesso e termina no atual. Cada livro contém doze capítulos e um calendário conforme o início da semana configurado. Ler ano e Ler mês percorrem somente as datas com notas dentro do intervalo escolhido. O leitor mantém papel, som e navegação. Em telas largas, a segunda folha antecipa a seguinte. Cor de capa, marcadores de data, posição de leitura, fontes preferidas e padrão de papel ficam no navegador.

## Editor

Abas recolhíveis, seleção contextual, atalhos, estilos, cores ajustadas ao fundo, imagens no texto com legenda e revisão. As imagens são referências internas a anexos compactados. Fotos antigas sem posição aparecem ao final. O histórico da nota conserva até cinco versões do texto com formatação e aparência. Restaurar mantém as imagens atuais e exige salvar. Rascunhos usam sessionStorage por conta, data e nota para recuperação ao reabrir o editor após recarregar a aba. Salvar ou descartar encerra a recuperação.

A colagem permite mesclar, preservar formatos compatíveis ou inserir texto simples. Preservar a lista de estilos e elementos permitidos e a validação de URLs. Fontes locais de assets/diary (Lora, Nunito, Caveat e JetBrains Mono) têm licenças OFL próprias na mesma pasta. Demais fontes dependem do dispositivo. Conteúdo pessoal permanece fora do relatório para IA.

# Lembretes e mural

- Importância binária e fixação independente. Mural móvel, redimensionável e com zoom; seleção e ações discretas. Cartões e observações não se sobrepõem.

- Imagens raster compactadas, miniaturas sem recorte, carrossel, visualizador opaco. Título e observação têm anexos independentes, com os mesmos controles e limite por área e orçamento total compartilhado. O campo legado images permanece como anexos da observação; titleImages armazena os novos anexos do título. Preservar texto e anexos, confirmar conversões que eliminam anexos de qualquer área.

- URLs HTTP(S) e www. no título e na observação são links seguros em nova aba, sem alterar o texto armazenado. Seleção e exclusão em lote respeitam filtros; exclusão exige confirmação. Coordenadas do ícone fechado e do painel são independentes. Ao reabrir, o painel nasce junto ao ícone e é ajustado aos limites da tela; mover o painel aberto não desloca o ícone.

- Próxima sessão segue a fila elegível, incluindo previsão de ciclo; não selecionar sessão já iniciada ou concluída para novo vínculo. Reserva válida permanece ao iniciar. Manter vínculos específicos.
- Importância e fixação independentes. Mural abre ancorado no ícone e para lado com espaço; quatro cantos, X na extremidade externa. Arraste e resize não reposicionam indevidamente o painel aberto. Coordenadas de ícone e painel independentes, dentro da tela; mobile fechado no cabeçalho.
- L alterna no Início; Esc fecha com proteção de edição; seleção Ctrl, Shift, Ctrl+A e inversão restritas ao mural. Links seguros e anexos independentes para título/observação, sem perda na conversão.
- Configurações de aparência e prévia recolhíveis; zoom não deve travar arraste. Preservar histórico, vínculo com próxima sessão elegível e marcação no cartão.
- Ao converter lembrete em foco ou secundária, a data de criação é a data/hora real da conversão, distinta da data agendada e da idade do lembrete. Preservar observação e vínculo de origem. Na contagem de idade de atividades abertas convertidas por versões anteriores, usar o evento de criação correspondente quando disponível; sem evidência, manter a data existente. Não reescrever snapshots nem alterar a data de atividades comuns ao alternar foco/secundária.
- Código: stage8.js/css, stage3, stage5, mobile.js/css. Testes: stage8, browser-reminder-anchor, browser-reminder-images, browser-mural-shortcuts, browser-mobile-adaptive.

- Observações preservam o texto simples dos lembretes existentes; formatação de trechos (negrito, itálico, sublinhado, riscado), alinhamento por linha e marcações circulares opcionais são metadados validados, sem HTML arbitrário. Marcar diretamente na observação expandida risca a linha, sem concluir o lembrete ou registrar execução, carga ou avaliação. Editor com prévia formatada e links seguros; conversão mantém texto simples.
- Contraste automático compara branco e preto pela luminância relativa, considerando a transparência do papel e uma estimativa do fundo. Borda de imagens opcional por lembrete, desativada por padrão, espessura de 1–8 px, cor automática; anexos originais preservados.

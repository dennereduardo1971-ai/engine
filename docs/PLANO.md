> **Proposta 01, como foi entregue.** Depois dela a direção mudou: quem usa é um músico experiente, e o estúdio precisa de profundidade com operação simples. O que isso alterou está em [DECISOES.md](DECISOES.md), que vale quando os dois discordarem. A referência visual está em [referencia/Batuque.html](referencia/Batuque.html).

# Batuque Studio

Direção de produto, desenho de interface e engenharia • Proposta 01

**Primeiro resultado esperado** — Ele abre o estúdio, toca um samba, encontra o “tique-tique”, ouve esse som sozinho, muda a batida e salva uma versão dele. Tudo na mesma tela. O violão continua com ele.

Use o BandLab como referência para as tarefas que ele já conhece. Compare o tempo e as dúvidas nas mesmas tarefas. A vantagem que queremos demonstrar é que ele consegue começar sem conhecer termos de produção musical.

## 01 · A primeira tela

O projeto abre como “Meu samba”, com uma cópia editável de Samba de roda pronta para tocar. O navegador começa em silêncio. Sem cadastro, tutorial obrigatório ou pedido de microfone. Uma frase abaixo da grade ensina o gesto principal. Ela desaparece após a primeira edição e fica disponível em Ajuda.

**Ordem de leitura** — Tocar → escolher a base → encontrar o instrumento → marcar batidas. O botão de tocar é o único elemento grande preenchido de verde. Salvar fica visível. Desfazer fica indisponível até a primeira alteração. Exportar, abrir, duplicar e ajuda ficam em Mais, com texto ao lado dos símbolos.

Referência visual em Batuque.html, seção 01.

### Como cada ação funciona

| Onde ele toca | O que acontece | Como voltar |
|---|---|---|
| Tocar | Começa no primeiro tempo. O botão vira Pausar e uma linha percorre a grade. | Pausar preserva a posição. Início volta ao primeiro tempo. |
| Nome do som | Ouve uma batida de exemplo, mesmo com a faixa muda. | A prévia termina sozinha. |
| Só este | O loop toca apenas essa faixa. Se estava parado, começa a tocar. | “Ouvir todos” restaura a combinação e o estado de reprodução anteriores. |
| Alto-falante | Silencia a faixa, mantendo o volume e as marcações. | Tocar de novo reativa. |
| Quadrado | Acende e toca uma amostra ao marcar com o transporte parado. Durante o loop, vale na próxima passagem. | Tocar de novo apaga. Desfazer recupera. |
| Volume | Arrastar muda só aquela faixa. Mostrar percentual durante o ajuste. | Desfazer trata o arraste inteiro como uma ação. |
| Adicionar som | Abre uma lista com busca, prévia e botão Adicionar. A faixa entra vazia e visível. | Fechar mantém tudo. Remover faixa permite desfazer. |
| Nome da base | Ouve uma prévia temporária. “Usar em nova cópia” preserva a criação atual. | Cancelar restaura a posição e a mixagem. |
| Salvar | Na primeira vez, sugere “Meu samba 01”. Depois confirma “Salvo neste aparelho”. | Mais → Meus projetos permite reabrir e duplicar. |

## 02 · Direção visual e acessibilidade

**Conceito** — Uma mesa de ritmo que se lê como uma lista. Cada linha responde a três perguntas. Qual é o som? Está tocando? Em que momento toca? Evitar uma segunda tela de mixer até o teste indicar necessidade.

- Fundo grafite #111519, superfície #1C232A, texto #F5F7F8, secundário #BCC7CE. Botão principal #85F2B3 com texto escuro. Percussão grave em coral, marcação em amarelo e harmonia em lilás. Cada célula ligada também exibe um ponto. O cursor usa contorno branco.
- Fonte do sistema, corpo de 16 px, títulos de 24 px, rótulos a partir de 14 px. Espaçamento em múltiplos de 4 px. Cantos de 12 px nos painéis e 8 px nos controles. Ícones simples acompanhados de palavras nas ações menos familiares. Evitar textura, medidores decorativos e animações contínuas quando parado.
- **Computador** — Até 1200 px de largura útil. Nome, controles, volume e 16 casas alinhados por linha. Separar visualmente grupos de quatro. Cabeçalho de tempos fixo ao rolar. O painel de sons ocupa a lateral apenas enquanto aberto.
- **Celular em pé** — Nome e controles acima das casas. Em 390 px, usar margens de 12 px, oito casas de 42 px com 4 px de intervalo e área vertical de 48 px. Mostrar “Tempos 1–2” e “Tempos 3–4”. Abaixo de 380 px, usar quatro casas por página e seletor de tempo 1 a 4. Nenhuma rolagem lateral da página. A página de edição fica fixa durante a reprodução. Um indicador mostra qual trecho está tocando. Transporte sempre acessível e respeitando a área segura.
- A grade começa com quatro linhas. Volume no celular abre por “Ajustar” junto com Trocar som e Remover. A biblioteca sobe da parte inferior, com busca, Recentes, Percussão, Teclas, Baixo e Efeitos conforme houver conteúdo. Buscar “tique”, “chocalho” e “ganzá” deve encontrar a mesma família. Oferecer também uma madeira seca, pois a descrição do som é ambígua.
- Teclado físico com setas para mover o foco e Enter para alternar. Espaço controla reprodução fora de campos e botões. Leitor de tela anuncia “Ganzá, tempo 2, divisão 3, ligado”. Usar botões com estado pressionado, foco visível, contraste WCAG AA, movimento reduzido e mensagens sem anunciar cada pulso.

## 03 · Construção por versões

Cada etapa termina com uma demonstração no aparelho dele. Os prazos são estimativas para uma pessoa desenvolvendo, com amostras já licenciadas e sem contar espera por feedback. Revisar depois do primeiro teste de áudio.

### V0 • Descoberta e prova de som • 2 a 3 dias

1. Pedir que ele mostre como cria uma base no BandLab. Anotar aparelho, navegador, fone, onde procura o som e termos que usa. Perguntar se prefere tocar pads ao vivo ou desenhar a batida. Não exigir acesso à conta.
2. Mostrar dois desenhos com a mesma tarefa. Um traz a grade aberta, o outro traz uma lista com “Editar batida”. Escolher pelo número de tentativas e pela preferência dele. A grade aberta é a hipótese inicial.
3. Construir uma prova local com surdo e duas opções de tique. Validar toque, repetição por cinco minutos, pausa e retorno de interrupção no celular. Usar as três músicas anteriores apenas como referências de arranjo. Elas foram entregues em mix estéreo e não contêm faixas isoladas disponíveis.
4. **Passa quando** ele identifica a ação de tocar e consegue mudar uma marcação sem explicação. Registrar o aparelho e qualquer atraso percebido. Corrigir a interação antes de ampliar a biblioteca.

### V0.1 • Primeiro beat completo • 5 a 8 dias

- Entregar Tocar, Pausar, Início, velocidade de 50 a 180 BPM, grade de 16 passos, volume, silêncio, Só este, adicionar, trocar, remover, desfazer e salvar no aparelho. Limite inicial de oito faixas por projeto. Ao atingir o limite, oferecer Trocar som.
- Abrir com surdo, ganzá, pandeiro e tamborim. Biblioteca adicional de agogô, repique, madeira e palma. Três padrões editáveis, Samba de roda, Samba de quintal e Samba com balanço de choro. Incluir “Começar vazio”. Bases de fábrica permanecem intactas.
- Primeiro padrão de teste abaixo. Cada grupo vale um pulso, cada X uma batida forte, x uma leve e ponto uma pausa. A edição simples liga ou desliga. A intensidade inicial depende da posição e do instrumento. Validar a levada com o músico.

~~~text
Pulso         1      2      3      4
Surdo         x...   X...   x...   X...
Ganzá         X.x.   X.x.   X.x.   X.x.
Pandeiro      ..x.   .x.x   ..x.   .x.x
Tamborim      ...x   ..x.   .x..   x..x
~~~

- **Passa quando** ele troca o tique, silencia o pandeiro, muda duas casas, ajusta a velocidade, salva e recupera a mesma batida após fechar o navegador. A reprodução continua durante edições.

### V0.2 • Arranjo para o violão • 5 a 8 dias

- Adicionar piano, piano elétrico e baixo. Escolher tom e sequência de acordes por trecho. Mostrar nomes brasileiros com cifras, como Dó (C). Oferecer três sequências revisadas pelo músico e edição de um acorde por compasso. Baixo segue a fundamental e teclas usam acordes curtos em região média.
- Adicionar cartões “Entrada”, “Base” e “Final”. Cada cartão permite duplicar, mover, ativar faixas e definir repetições. Exemplo a 96 BPM em 2/4, com quatro compassos só de percussão, quatro com teclas e dezesseis para tocar violão por cima. Total de 30 segundos. O violão entra aos 10 segundos.
- Controle “Balanço” com prévia e retorno ao original. Efeitos em Ajustar com intensidade de 0 a 100%, começando em zero. Sala curta e eco sincronizado. Incluir viradas e acentos como sons separados.
- Exportar mistura WAV e arquivo de projeto portátil. **Passa quando** o WAV abre em outro aparelho, mantém as entradas previstas e o projeto reimportado soa igual com a mesma biblioteca.

### V0.3 • Tocar e gravar junto • 7 a 12 dias

- Importar áudio local, mostrar forma de onda simples, corte inicial, deslocamento em milissegundos e volumes independentes. Exibir duração e avisar se o áudio ultrapassar o arranjo. Oferecer estender a base por repetições. A primeira entrega exige alinhamento manual e não corrige variações de andamento.
- Gravar após toque explícito e permissão, com contagem de dois compassos, teste de nível, recomendação de fone e monitoração desligada. Parar, ouvir, guardar ou refazer. Preservar a tomada anterior até confirmar. Se houver recusa, manter importação disponível.
- Exportar por faixa com início comum e mesma duração. Por padrão, usar faixas secas e disponibilizar a mistura com efeitos separadamente. Testar reimportação no BandLab.
- **Passa quando** ele grava ou importa um trecho, alinha com o surdo e consegue recuperar a gravação após reabrir. Testar fone com fio e Bluetooth separadamente.

### V1 • Expansão conforme uso observado

Priorizar pads e gravação de batidas se ele tocar na mesa para explicar ritmos. Priorizar favoritos e kits se ele gastar tempo procurando timbres. Priorizar mais blocos e automação de volume se pedir arranjos longos. Acrescentar pagode, partido-alto, bossa nova e samba-rock como pacotes revisados. Só iniciar sincronização entre aparelhos quando houver demanda e um desenho aprovado de privacidade, custos e recuperação.

## 04 · Direção de produção musical

A identidade sonora começa pela marcação de samba. Gravar ou licenciar amostras individuais limpas, com ataques preservados, variações de intensidade e duas ou três tomadas por articulação. Catalogar origem, licença para distribuição dentro do app e atribuição. Uma licença para usar um loop numa música pode não permitir redistribuir o som avulso.

| Camada | Função | Orientação para a primeira mixagem |
|---|---|---|
| Surdo | Sustentar o pulso | Alternar abafado e aberto, acentuar o segundo tempo. |
| Ganzá ou madeira | Marcar o tique | Prévia de duas alternativas, uma contínua e outra seca. Evitar agudos cansativos. |
| Pandeiro | Dar movimento | Separar polegar, tapa e platinelas no kit expandido. |
| Tamborim e agogô | Responder à frase | Poucos acentos, com pausas para o solista. |
| Teclas e baixo | Sustentar os acordes | Pouca movimentação aguda, graves curtos para conviver com o surdo. |

Produzir uma versão seca antes de ligar efeitos. Testar em caixa de celular, fone e mono. Usar uma gravação autorizada de violão para avaliar se os ataques e as frases rápidas continuam claros. Comparar os kits em volumes semelhantes. Manter margem no barramento principal e verificar picos da exportação abaixo de −1 dBFS. Se o pico ultrapassar o teto, aplicar ganho uniforme à mistura e informar o ajuste.

## 05 · Engenharia para desenvolvimento em cloud

**Decisão inicial** — Aplicativo web responsivo em React, TypeScript estrito e Vite. Web Audio API para reprodução, IndexedDB para projetos, Vitest para lógica e Playwright para fluxos. Usar o gerenciador e as convenções existentes se já houver repositório. A nuvem compila, testa e serve arquivos estáticos por HTTPS. O aparelho processa o som. Isso evita que a conexão determine o tempo da música.

### Fronteiras do código

| Pasta sugerida | Responsabilidade e contrato |
|---|---|
| src/domain | Projeto, validação, conversão de tempo e comandos reversíveis. Funções puras sem navegador. |
| src/audio | Motor com preparar, tocar, pausar, parar, prévia, atualizar e liberar. Recebe eventos musicais e devolve posição. |
| src/catalog | Manifestos de kits, busca por apelidos, licenças e padrões. IDs estáveis independentes da tradução. |
| src/storage | Salvar, listar, abrir, duplicar, migrar e excluir. Implementação local substituível. |
| src/ui | Componentes de transporte, linha de som, grade, biblioteca, projetos e avisos. |
| src/export | Renderização offline, codificação WAV e empacotamento. |
| tests e docs | Projetos antigos de teste, matriz de aparelhos, decisões, direitos de áudio e feedback. |

### Modelo mínimo de projeto

Exemplo reduzido de uma faixa. Um pulso vale uma semínima. O bloco inicial de 16 semicolcheias cobre dois compassos de samba em 2/4. Os números da grade indicam pulsos consecutivos. O modelo admite outros tamanhos sem mudar o formato dos eventos.

~~~json
{
  "schemaVersion": 1,
  "id": "meu-samba-01",
  "name": "Meu samba 01",
  "bpm": 96,
  "meter": [2, 4],
  "stepsPerBeat": 4,
  "kitVersion": "roda@1",
  "tracks": [
    {"id":"t1","soundId":"surdo","gain":0.72,"muted":false}
  ],
  "patterns": [
    {"id":"p1","steps":16,"events":[
      {"trackId":"t1","step":0,"velocity":0.55},
      {"trackId":"t1","step":4,"velocity":0.9},
      {"trackId":"t1","step":8,"velocity":0.55},
      {"trackId":"t1","step":12,"velocity":0.9}
    ]}
  ],
  "arrangement": [{"patternId":"p1","repeats":1}]
}
~~~

Guardar posição, prévia, solo temporário e seleção de tela fora do projeto. Validar referências, faixas de valores e IDs antes de carregar. Nas próximas versões, acrescentar acordes, efeitos e referências a gravações por migração testada. Manter a cópia anterior até confirmar a migração. Abrir versões futuras incompatíveis sem sobrescrever. Sons ausentes devem aparecer com nome e opção de substituição.

### Relógio e sinal

1. Criar ou retomar AudioContext no gesto de tocar. Carregar primeiro o kit atual e decodificar uma vez por amostra. Exibir “Preparando sons” e impedir partidas duplicadas. Falha de uma amostra identifica a faixa e oferece nova tentativa.
2. Agendar pelo relógio de áudio. Começar com verificação a cada 25 ms e horizonte de 100 ms. Calcular o instante a partir da origem e do índice absoluto. A 96 BPM cada passo dura 156,25 ms e o ciclo dura 2,5 s. Usar requestAnimationFrame só para o cursor.
3. Criar uma fonte por disparo. Ligar fonte → ganho de intensidade → canal → saída principal. Prévia usa barramento próprio. Aplicar rampas curtas nos volumes. Cancelar fontes futuras ao parar e reagendar mudanças de andamento no pulso seguinte preservando a fase. Retirar nós encerrados.
4. Ao ocultar a página ou perder o áudio, pausar com aviso e permitir retorno por toque. Testar chamadas, bloqueio de tela e troca de saída. Caso o agendamento falhe em aparelhos reais, medir antes de migrar a lógica crítica para AudioWorklet.
5. Compartilhar a função que monta eventos entre reprodução e OfflineAudioContext. Fixar a ordem das variações por projeto para repetir a execução. Na exportação, incluir cauda de efeitos ou oferecer ciclo de duração exata. Estimar memória antes de renderizar gravações longas.

### Dados, implantação e recuperação

- Salvar rascunho após 500 ms sem edição e ao sair do foco quando possível. Mostrar “Salvando”, “Salvo neste aparelho” ou “Falha ao salvar”. Só confirmar depois da transação. Manter histórico de 50 ações na sessão. Se faltar espaço, preservar o estado aberto e oferecer cópia JSON de emergência já na V0.1.
- A troca de navegador, limpeza de dados ou mudança do domínio da prévia pode perder acesso aos projetos. Usar domínio estável no piloto. Na V0.3, incluir as gravações no pacote portátil com manifesto e validar tamanho, tipo e caminhos na importação. Nunca publicar tomadas pessoais no repositório.
- Carregar kit e arquivos do mesmo domínio. Cache com nomes versionados. Na fase offline, instalar service worker apenas depois de testar atualização e recuperação. Não ativar nova versão durante a reprodução.
- Ambiente de desenvolvimento com Node LTS fixado, arquivo de dependências travado e comandos documentados. Em cada alteração, rodar instalação limpa, lint, checagem de tipos, testes, build e testes de navegador. Criar prévia HTTPS privada quando autorizada. Validar manualmente no aparelho antes de promover. Guardar o build anterior e testar retorno com dados compatíveis.
- Sem credenciais no cliente e sem envio de áudio por padrão. Para sincronização futura, prever conta opcional, acesso por proprietário, armazenamento privado, exclusão e cópia em conflito. Medir uso somente com consentimento. O piloto pode usar anotações manuais.

## 06 · Critérios de entrega

| Verificação | Resultado esperado |
|---|---|
| Início em celular | Em teste com cache vazio, medir tempo até a primeira batida. Meta de até 3 s a 10 Mbps, kit inicial de até 2 MB. |
| Precisão | Renderizar 120 ciclos a 96 BPM. Duração exata de 300 s sem cauda. Comparar eventos com a grade usando impulsos de teste. |
| Uso real | Tocar por 10 min com oito faixas, editar e mudar BPM. Nenhuma batida duplicada ou falha audível. Medir separadamente o atraso do toque. |
| Segurança da edição | Trocar de base, cancelar, desfazer remoção, recarregar e simular armazenamento cheio. Nenhuma confirmação falsa de salvamento. |
| Layout | Testar 320, 360, 390, 768 e 1366 px, zoom, foco, leitor de tela e modo paisagem. Verificar Safari no iPhone e Chrome no Android reais. |
| Exportação | Abrir WAV em outro programa, comparar entradas e duração. Importar o pacote em um perfil limpo e conferir cada faixa. |
| Privacidade | Confirmar no painel de rede que não há upload de áudio. Recusar microfone e continuar editando. |

Automatizar matemática musical, migrações, busca, histórico e recuperação. Nos testes de interface, simular o motor para validar estados e manter pelo menos um fluxo com áudio real. Não aceitar captura de tela como prova de funcionamento sonoro.

## 07 · Ciclo de feedback

**Roteiro de 15 minutos.** Deixar que ele execute as tarefas sem apontar botões. Quando ele travar, perguntar “Onde você esperava encontrar isso?”. Registrar a primeira tentativa antes de ajudar.

1. “Coloca um samba pra tocar.” Meta de até 10 segundos.
2. “Quero ouvir só aquele tique-tique. Agora troca por outro.” Meta de até 30 segundos.
3. “Deixa esse som mais baixo e tira uma batida. Desfaz a última mudança.” Meta de até 45 segundos.
4. “Faz uma versão sua, fecha e abre de novo.” Meta de até um minuto.
5. “O que você continuaria fazendo no BandLab?” Anotar a tarefa exata e o motivo.

Repetir com a mesma tarefa no BandLab se ele topar. Alternar a ordem no teste seguinte para reduzir o efeito de prática. As metas são hipóteses. Um único músico orienta a personalização, sem comprovar facilidade para todos.

**Ficha para cada observação** — Data, versão, aparelho, tarefa, frase literal, primeiro toque, tempo, ajuda necessária, impacto, proposta, teste de confirmação e resultado.

Priorizar perda de projeto, som quebrado e bloqueios antes de recursos novos. Se ele procurar o tique em Efeitos, incluir o apelido também nessa busca. Se perguntar por onde começar, revisar o botão principal. Se acertar a tarefa e pedir mais timbres, criar um pacote. Mudar uma hipótese por rodada e repetir a tarefa original antes de fechar o item.

## 08 · Instrução pronta para o agente de construção

> Leia este plano e inspecione o repositório. Comece pela V0. Registre as decisões e as dúvidas que só o músico pode resolver. Se ele ainda não estiver disponível, use a grade aberta como hipótese e construa uma prova reversível. Implemente primeiro um fluxo que realmente toca, edita, para e recupera o padrão. Separe domínio, áudio, interface e armazenamento desde o primeiro commit. Use sons de teste identificados se faltarem amostras licenciadas. Não declare o timbre aprovado sem ouvir com o músico.
>
> Trabalhe em entregas pequenas. Primeiro faça o motor com dois sons e testes de tempo. Depois a tela responsiva com prévia, grade e controles por faixa. Em seguida implemente biblioteca, cópias de bases, histórico e persistência. Por último execute os testes da V0.1 e documente o piloto. Conserve as escolhas reversíveis enquanto aguarda o teste com o usuário.
>
> A cada entrega informe o que funciona, arquivos alterados, como executar, testes realizados, limitações reais e próxima hipótese. Entregue README, código, testes, manifesto de sons, registro de decisões e roteiro de avaliação. Não publique externamente, adicione contas ou avance para gravação antes de validar o núcleo. Use o desenho como referência visual estática. O comportamento descrito no plano orienta a implementação.

# Decisões

O [plano](PLANO.md) é a base. Isto registra o que foi decidido na construção, por que, e como voltar atrás.

## O que a nova direção mudou

Depois da Proposta 01 ficou claro que o usuário de referência é um músico experiente. A regra passou a ser simplicidade para operar com profundidade musical.

| Decisão | Motivo | Como reverter |
|---|---|---|
| Dois níveis na mesma tela. A grade resolve o imediato; **Ajustar** guarda o fino | Pedido explícito, e evita uma segunda tela de mixer | O painel é um componente só, `Adjust.tsx` |
| Balanço, humanização, equalização, sala e eco vieram da V0.2 para a V0.1 | Sem isso a base soa mecânica para quem toca. Acordes, arranjo e exportação ficaram na V0.2 | Zerar os valores em `createTrack` |
| Balanço ligado em 100% por padrão | É o medido em pandeiristas reais, e não um efeito | Tocar duas vezes no controle ou levar a "Reto" |
| A casa mostra altura (força), deslocamento (tempo) e letra (articulação) | Lê-se a frase inteira de relance. A letra cumpre o papel do ponto pedido no plano | Classe `.fill` e `Cell` |
| Cores menos saturadas, e só no que identifica o instrumento | "Sem excesso de cores" | Quatro linhas no topo de `style.css` |
| 15 sons em vez de 8 | A mesma fonte rendia mais, e Samba de quintal pede tantã e repique de mão | Retirar do catálogo |

## Hipóteses em teste

| Hipótese | O que derruba |
|---|---|
| Grade aberta é melhor que lista com "Editar batida" | Ele hesitar ou errar a primeira batida |
| Oito casas por vez no celular bastam | Ele se perder entre Tempos 1–2 e 3–4 |
| Casa nova escolher sozinha a força e a articulação ajuda | Ele corrigir quase toda batida que marca |
| Segurar a casa é um gesto que ele descobre | Ele procurar força só em Ajustar |

## Engenharia

| Decisão | Motivo |
|---|---|
| Nada é publicado | O plano pede. O fluxo que publicava no GitHub Pages saiu junto com o projeto antigo |
| Sem service worker | Fica para a fase offline, depois de testar atualização e volta |
| Salva sozinho; **Salvar** só dá nome | Ninguém perde ideia por esquecer um botão |
| Pausa ao sair da tela, e a tela não apaga enquanto toca | O plano pede a pausa. Com o violão na mão, o celular bloquearia no meio da música |
| Um arquivo FLAC por instrumento, com todas as tomadas | Kit inicial de 0,7 MB em quatro requisições |
| Depois do kit, baixa sozinho o resto da biblioteca (1,2 MB), um som por vez | Antes, se a conexão caísse, todo som ainda não usado ficava mudo. Aconteceu no primeiro teste no PC |
| Teto suave em −1 dBFS na saída | Oito faixas no máximo somam mais do que cabe |

## Dúvidas que só ele resolve

1. O tique dele é o ganzá, o chocalho de madeira ou a madeira?
2. A levada de Samba de roda está no jeito? O pandeiro usa tapa, platinela e polegar na ordem certa?
3. No Samba de quintal, o "um" do tantã e do repique de mão está no lugar?
4. Balanço em 100% soa natural, tímido ou exagerado? E em andamento rápido?
5. Os nomes são os que ele usa? Frente e trás no ganzá, ponta e platinela no pandeiro, corpo no repique.
6. O surdo está na afinação boa, ou ele troca para acompanhar o tom?
7. Ele prefere desenhar a batida ou tocar em pads? Se bater na mesa para explicar, pads viram prioridade.
8. O que ele ainda abriria o BandLab para fazer?

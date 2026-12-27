# Avaliação da V0.1 com o músico

Quinze minutos, no aparelho dele. Não apontar botões. Quando ele travar, perguntar: "Onde você esperava encontrar isso?" Registrar a primeira tentativa antes de ajudar.

## Antes

- Abrir por HTTPS num endereço que não vá mudar: os projetos ficam presos ao endereço.
- Anotar aparelho, navegador e versão, fone com fio, Bluetooth ou alto-falante.
- No iPhone, testar uma vez com a chave no silencioso.

## Roteiro

| | Pedido | Meta |
|---|---|---|
| 1 | "Coloca um samba pra tocar." | 10 s |
| 2 | "Quero ouvir só aquele tique-tique. Agora troca por outro." | 30 s |
| 3 | "Deixa esse som mais baixo e tira uma batida. Desfaz a última mudança." | 45 s |
| 4 | "Faz uma versão sua, fecha e abre de novo." | 1 min |
| 5 | "Deixa o pandeiro do jeito que você tocaria." | sem meta; observar se acha força, articulação e balanço |
| 6 | "O que você continuaria fazendo no BandLab?" | anotar a tarefa exata e o motivo |

Depois, ouvir as três bases com ele e passar pelas [dúvidas](DECISOES.md#dúvidas-que-só-ele-resolve).

## O que olhar no aparelho

Nada disto foi testado em celular de verdade. Os testes automáticos rodam só no Chromium.

- [ ] Toca cinco minutos seguidos sem falha. `batuque.engine.stats().worstGap` abaixo de 0,1.
- [ ] Atraso entre tocar no nome de um som e ouvir. Medir com e sem Bluetooth.
- [ ] Receber uma ligação, bloquear a tela, trocar de fone: pausa, avisa e volta com um toque.
- [ ] Segurar uma casa e arrastar para cima e para baixo não rola a página.
- [ ] O surdo aparece no alto-falante do celular.
- [ ] Safari no iPhone e Chrome no Android: fechar o navegador e recuperar a batida.
- [ ] VoiceOver ou TalkBack lê "Ganzá, tempo 2, divisão 3, ligado".

## Ficha

Uma por observação. Mudar uma hipótese por rodada e repetir a tarefa original antes de fechar.

```text
Data e versão:
Aparelho e saída de som:
Tarefa:
Frase dele, literal:
Primeiro toque (onde foi):
Tempo e ajuda necessária:
Impacto (perde trabalho / trava / incomoda):
Proposta:
Teste de confirmação e resultado:
```

Prioridade: perda de projeto, som quebrado e bloqueio vêm antes de recurso novo.

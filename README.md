# Batuque Studio

Estúdio de ritmo no navegador para quem já é músico: abre, toca um samba e deixa mudar tudo na mesma tela. Instrumentos brasileiros reais, gravados toque a toque.

**Estado: V0.1, em piloto.** Os timbres e as levadas ainda não foram aprovados por ouvido. O roteiro da avaliação está em [docs/AVALIACAO.md](docs/AVALIACAO.md).

## Rodar

Precisa do Node 22.

```bash
npm ci
npm run dev                # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run verificar` | tipos, lint e testes (uns 5 s) |
| `npm run e2e` | build e testes no Chromium, com áudio real (uns 30 s) |
| `npm run build` | site estático em `dist/` |
| `npm run arquivo-unico` | depois do build, junta tudo num HTML que abre sem servidor e sem internet |

Para abrir no celular durante o desenvolvimento, `npm run dev -- --host`. Fora de `localhost`, o navegador só guarda projetos e mantém a tela acesa em HTTPS.

## O que já faz

- Toca, pausa no lugar, volta ao início, de 50 a 180 BPM, com batida para achar o andamento.
- Grade de 16 passos. Tocar liga e desliga, deslizar pinta, segurar ajusta.
- 15 sons com 2 a 5 articulações, camadas de intensidade e tomadas alternadas.
- Por batida: força, articulação, microtempo e subdivisão. Por faixa: volume, panorama, afinação, equalização, sala, eco, balanço, humanização e atraso.
- Três bases editáveis e "Começar vazio". Ouvir uma base não encosta no projeto aberto.
- Busca por nome, apelido ou onomatopeia, e aprende a palavra que não conhecia.
- Salva sozinho no aparelho. Exporta e abre cópia em arquivo.

Ainda não faz: acordes, arranjo por trechos, exportar áudio, gravar ou importar som. A ordem está no [plano](docs/PLANO.md).

## Como está dividido

| Pasta | Responsabilidade |
|---|---|
| `src/domain` | projeto, comandos, histórico, leitura conferida e eventos no tempo. Sem navegador; o lint impede |
| `src/audio` | agendador, amostras, mixer e motor |
| `src/catalog` | sons, apelidos, busca, bases, créditos e `kit.json`, o manifesto das amostras |
| `src/storage` | projetos em IndexedDB, atrás de uma interface trocável |
| `src/app` | `Studio`, que junta domínio, motor e armazenamento |
| `src/ui` | React, só apresentação e gestos |
| `src/export` | renderização offline, com os mesmos eventos e mixer da reprodução |
| `tools/sons` | recorta o kit a partir das gravações originais |

O agendador confere a cada 25 ms e olha 100 ms à frente no relógio de áudio. Troca de andamento entra no começo do próximo tempo, sem perder a fase. No console, `batuque.engine.stats()` mostra estado do áudio, nível de saída, vozes ativas e o maior intervalo entre verificações.

## Sons

Percussão de Ticva, Kayro e Batata, do [BRID](https://zenodo.org/records/14051323) (CC BY 4.0), e palmas e madeira da [VCSL](https://github.com/sgossner/VCSL) (CC0). Origem, tratamento e uma pendência de licença em [docs/SONS.md](docs/SONS.md).

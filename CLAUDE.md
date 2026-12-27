# Batuque Studio — guia de trabalho e política de custo

Estúdio de ritmo no navegador, para um músico experiente. React, TypeScript estrito, Vite, Web Audio, IndexedDB.
Este arquivo é lido no início de toda sessão, para o agente **não gastar tokens redescobrindo o repositório**.

## Mapa (não precisa explorar de novo)

- `src/domain` — projeto, comandos puros, histórico, `parse.ts` (validação e migração), `timeline.ts` (eventos, balanço, humanização).
- `src/audio` — `scheduler.ts` (puro, testável), `mixer.ts`, `samples.ts`, `engine.ts` (contrato `Engine`).
- `src/catalog` — `sounds.ts`, `bases.ts`, `search.ts`, `kit.json` (gerado; não editar à mão).
- `src/app/studio.ts` — estado e ações; a interface só lê `state` e chama métodos.
- `src/ui` — `App`, `Grid` (gestos e cursor), `Adjust`, `Panels`, `Fader`, `style.css`.
- `tests` (vitest, Node) e `e2e` (Playwright, áudio real). `tools/sons` gera o kit.
- `docs/PLANO.md` é a proposta original; **`docs/DECISOES.md` vale quando discordarem**.

## Regras do produto

- Simples de operar, fundo no musical. Nada de emoji, tutorial, tela extra ou cor decorativa.
- Texto em português do Brasil, com as palavras que músico usa.
- Não publicar, não criar conta e não avançar para gravação sem pedido. Nunca dizer que um timbre está aprovado sem o músico ouvir.
- Som novo só com licença que permita redistribuir, registrada em `docs/SONS.md`.
- Mudou o formato do projeto? `SCHEMA_VERSION`, migração em `parse.ts` e teste com arquivo antigo.

## Verificação econômica (ordem obrigatória)

| Nível | Quando | Comando |
|---|---|---|
| 1 | depois de qualquer edição | `npm run verificar:tipos` |
| 2 | módulo alterado | `npx vitest run tests/<arquivo>.test.ts --reporter dot` |
| 3 | antes de commit/push | `npm run verificar` |
| 4 | mexeu em tela, gesto ou áudio | `npm run e2e -- --trace off -g "<teste>"`, e a suíte toda uma vez antes do push |

Nunca reexecutar um teste que já passou no mesmo commit.

## Roteamento de modelo e nível de raciocínio

Escolha pelo **risco de errar**, não pelo tamanho do texto. Se a ação estiver
entre duas linhas, comece na mais barata e só suba se ela falhar uma vez.

| Ação | Modelo | Raciocínio | Por quê |
|---|---|---|---|
| Ler/localizar arquivo, `grep`, listar, resumir saída de comando | Haiku 4.5 | nenhum | trabalho mecânico, erro é barato e visível |
| Rodar tipos/testes e reportar o resultado | Haiku 4.5 | nenhum | a saída do comando é a verdade |
| Edição mecânica: renomear, texto, versão, doc curto, ajuste de lint | Haiku 4.5 | baixo | padrão já existe no arquivo |
| Feature localizada (1–3 arquivos, seguindo padrão existente) | Sonnet 5 | médio | precisa de contexto, não de invenção |
| Correção de CI vermelho / bug reproduzível | Sonnet 5 | médio | 1 ciclo; se não resolver, sobe pra Opus |
| Revisão de código, bug sutil, tempo e agendamento do áudio | Opus 5 | alto | erro aqui só aparece no ouvido |
| Formato do projeto, contrato do motor, decisão de arquitetura | Opus 5 | máximo | custo de reverter é enorme |
| Resposta de conversa, status, plano curto | modelo da sessão | nenhum | não gastar raciocínio em prosa |

Nunca subir de modelo sem um sintoma concreto (teste falhou, revisão apontou,
diagnóstico não fechou). "Parece complexo" não é sintoma.

## Regras de economia de token

1. Ler por faixa (`sed -n '40,90p'`), nunca arquivo inteiro acima de ~300 linhas.
2. Buscar com `grep -n ... | head`, nunca despejar resultados. `kit.json` e os FLAC nunca entram na conversa.
3. Agrupar comandos independentes numa única chamada de shell.
4. Não reler arquivo depois de editar — se a edição falhasse, o comando teria dado erro.
5. Não abrir subagente para o que dá pra fazer direto: cada subagente começa
   do zero e repaga todo o contexto deste arquivo.
6. Não repetir o diff na resposta; dizer o que mudou e onde (`arquivo:linha`).
7. Uma verificação validada antes do push vale mais que três pushes especulativos.
8. Auto-compact fecha a janela em 1M tokens (`.claude/settings.json`,
   chave `autoCompactWindow`). Sessão longa resume sozinha antes de encher.

# Sons do kit `roda@1`

Situação: **em teste**. Nenhum timbre está aprovado até o músico ouvir.

## Origem e licença

| Fonte | Sons | Licença |
|---|---|---|
| [BRID](https://zenodo.org/records/14051323), UFRJ | surdo, tantã, ganzá, chocalho, reco-reco, caixa, pandeiros, repiques, tamborim, agogô e cuíca | CC BY 4.0 |
| [VCSL](https://github.com/sgossner/VCSL), Versilian Studios | palma e madeira | CC0 1.0 |

As duas permitem redistribuir dentro do aplicativo. A CC BY exige crédito e aviso de modificação, que ficam em **Mais → Sobre os sons**.

**Pendência antes de uso comercial.** O registro no Zenodo, dos próprios autores, diz CC BY 4.0. A biblioteca `mirdata` ainda descreve o mesmo acervo como CC BY-NC-SA 4.0. Seguimos o Zenodo, mas vale uma confirmação por escrito com os autores.

Cada tomada em [`src/catalog/kit.json`](../src/catalog/kit.json) guarda de onde veio. `S3-PD3-01-SA@0.752` é o solo S3-PD3-01-SA do BRID, a partir de 0,752 s.

## Como foram feitos

`tools/sons/extrair.py` baixa só os solos usados, acha cada ataque, separa as articulações pelo espectro e pela queda, divide por intensidade e escolhe as tomadas mais isoladas.

- O toque seguinte é retirado do fim de cada recorte. Nos tambores graves sai só o agudo dele, e a ressonância fica.
- O surdo aberto era abafado pela mão do músico perto de 0,6 s. A cauda continua com os parciais medidos do próprio tambor, até 1,3 s.
- O surdo soa em 81 Hz, abaixo do que um celular reproduz, e perdia 20 dB no alto-falante. Recebeu harmônicos até a perda cair para 11 dB. É a única mudança de timbre feita de propósito.
- `lead` é o tempo entre o começo do recorte e o ataque percebido. O ganzá de metal leva uns 35 ms para dar o tique; o motor começa antes para o tique cair na grade.

Para refazer, com Python 3 e `numpy scipy soundfile`:

```bash
git clone --depth 1 https://github.com/sgossner/VCSL /tmp/vcsl
python3 tools/sons/extrair.py /tmp/brid /tmp/vcsl
```

## Balanço

`SAMBA_SWING` saiu dos solos de pandeiro do BRID a 80 BPM: três músicos, um pandeiro de couro e um de nylon cada. Desvio mediano de cada semicolcheia em relação à primeira do tempo, em % de semicolcheia:

| Solo | 2ª | 3ª | 4ª |
|---|---|---|---|
| Ticva, couro | −0,3 | −5,9 | −8,9 |
| Ticva, nylon | +4,5 | −5,3 | −9,1 |
| Kayro, couro | −3,8 | −6,5 | −13,8 |
| Kayro, nylon | −7,1 | −9,7 | −12,7 |
| Batata, couro | −1,9 | −8,7 | −9,2 |
| Batata, nylon | −4,4 | −9,8 | −10,1 |
| **Média usada** | **−2,2** | **−7,6** | **−10,6** |

A 96 BPM a quarta semicolcheia chega 17 ms antes. É medição nossa, ainda não conferida com a literatura sobre microtempo no samba. Vale para 80 BPM; em andamento rápido o desenho pode mudar, e isso não foi medido.

## Bases

| Base | De onde vem |
|---|---|
| Samba de roda | ritmo e força do plano; a articulação de cada toque é escolha nossa |
| Samba de quintal | transcrito de solos do BRID: tantã, repique de mão, pandeiro e tamborim |
| Samba com balanço de choro | pandeiro e reco-reco transcritos; surdo e madeira são arranjo nosso |

O BRID não marca onde fica o "um" nos solos. A posição do tantã e a do repique de mão no compasso são dedução nossa e precisam do ouvido dele.

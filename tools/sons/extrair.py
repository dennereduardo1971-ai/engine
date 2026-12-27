"""Recorta o kit `roda@1` a partir de gravações com licença de redistribuição.

    python3 tools/sons/extrair.py <pasta-de-trabalho> <pasta-vcsl>

Saída: public/sons/roda-1/*.flac (um arquivo por som, com todas as tomadas) e src/catalog/kit.json.
Cada tomada guarda de que gravação e de que instante veio. Requer numpy, scipy e soundfile.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import scipy.signal as sg
import soundfile as sf

from analise import ataques, ataques_gesto, ataques_graves, carregar, filtrar, medir, rms
from brid import baixar

SR = 44100
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PASTA_KIT = 'sons/roda-1'

seco = lambda corte=None, **k: (lambda x, sr: ataques(x, sr, corte, **k))
gesto = lambda corte: (lambda x, sr: ataques_gesto(x, sr, corte))

# e = energia por faixa em dB relativa ao total: <120, 220, 400, 800, 1k6, 3k2, 6k5, >6k5
# tg = tempo de queda do grave (s) · pico em dBFS · gap até a próxima batida (s)
SONS = {
    'surdo': dict(
        arqs=['S3-SU3-02-PA', 'S3-SU3-07-PA', 'S3-SU3-09-VPA', 'S3-SU3-06-SA'], detector=ataques_graves, corte=32, reforco=11,
        arts={
            'aberto': dict(f=lambda h: h['tg'] >= .44 and h['gap'] >= .58 and h['pico'] > -13 and 'V' not in h['arq'], camadas=3, tomadas=2, dur=.95, divisa=300, min=.52, cauda=1.3),
            'abafado': dict(f=lambda h: h['tg'] <= .10 and h['gap'] >= .17 and h['pico'] > -14, camadas=2, tomadas=3, dur=.30, divisa=300, min=.16),
            'mao': dict(f=lambda h: h['tg'] <= .13 and h['gap'] >= .15 and -24 < h['pico'] < -14, camadas=1, tomadas=3, dur=.22, divisa=300, min=.12),
        }),
    'ganza': dict(
        arqs=['S3-SK2-01-SA', 'S3-SK2-02-PA'], detector=gesto(2500), corte=700, gesto=2500,
        arts={
            'frente': dict(f=lambda h: h['q'] >= .55 and h['gap'] >= .13, camadas=2, tomadas=4, dur=.17),
            'tras': dict(f=lambda h: h['q'] <= .45 and h['gap'] >= .13, camadas=2, tomadas=4, dur=.17),
        }),
    'pandeiro': dict(
        arqs=['S3-PD3-01-SA', 'S3-PD3-02-PA', 'S3-PD3-05-CA'], detector=seco(minimo=.08, subida=7, piso=-34), corte=45,
        arts={
            'polegar': dict(f=lambda h: h['eb'][1] > -3.2 and h['tg'] >= .14 and h['gap'] >= .27, camadas=3, tomadas=2, dur=.42, divisa=600, min=.26),
            'abafado': dict(f=lambda h: h['eb'][1] > -6 and h['eb'][3] < -14 and h['tg'] < .10 and h['gap'] >= .17, camadas=2, tomadas=3, dur=.24),
            'tapa': dict(f=lambda h: h['eb'][3] > -6.5 and h['pico'] > -9 and h['gap'] >= .2, camadas=2, tomadas=3, dur=.24),
            'platinela': dict(f=lambda h: h['eb'][7] > -4 and h['eb'][2] < -17 and h['gap'] >= .17, camadas=2, tomadas=4, dur=.18, corte=300, subida=12),
            'ponta': dict(f=lambda h: h['eb'][7] > -5.5 and -16 < h['eb'][2] < -7 and h['gap'] >= .17, camadas=2, tomadas=3, dur=.18, corte=110, subida=12),
        }),
    'pandeiro-couro': dict(
        arqs=['S2-PD2-01-SA', 'S2-PD2-02-PA', 'S2-PD2-05-CA', 'S2-PD2-06-VPA'], detector=seco(minimo=.08, subida=7, piso=-34), corte=38,
        arts={
            'polegar': dict(f=lambda h: h['eb'][0] > -6 and h['tg'] >= .14 and h['gap'] >= .3, camadas=2, tomadas=3, dur=.45, divisa=500, min=.28),
            'abafado': dict(f=lambda h: h['eb'][0] > -9 and h['tg'] < .125 and h['gap'] >= .13, camadas=1, tomadas=3, dur=.24),
            'tapa': dict(f=lambda h: h['eb'][2] > -9 and h['eb'][3] > -16 and h['tg'] < .07 and h['gap'] >= .17, camadas=2, tomadas=3, dur=.24),
            'platinela': dict(f=lambda h: h['eb'][7] > -3.5 and h['eb'][1] < -22 and h['gap'] >= .15, camadas=2, tomadas=4, dur=.18, corte=300, subida=12),
        }),
    'tamborim': dict(
        arqs=['S3-TB2-01-SA', 'S3-TB2-02-PA', 'S3-TB2-04-VPA'], detector=seco(), corte=220,
        arts={
            'baqueta': dict(f=lambda h: h['pico'] > -11 and h['gap'] >= .24, camadas=3, tomadas=3, dur=.16),
            'dedo': dict(f=lambda h: h['pico'] < -13 and h['eb'][4] > -10 and h['gap'] >= .13, camadas=1, tomadas=4, dur=.13),
        }),
    'agogo': dict(
        arqs=['S3-AG1-03-SE', 'S3-AG1-04-VPA'], detector=seco(), corte=320,
        arts={
            'grave': dict(f=lambda h: -22 < h['eb'][3] < -8 and h['gap'] >= .3, camadas=2, tomadas=3, dur=.42),
            'agudo': dict(f=lambda h: h['eb'][3] < -30 and h['gap'] >= .3, camadas=2, tomadas=3, dur=.42),
        }),
    'repique': dict(
        arqs=['S2-RP2-01-SA', 'S2-RP2-02-PA', 'S2-RP2-04-VSE', 'S2-RP2-03-SE'], detector=seco(), corte=110,
        arts={
            'baqueta': dict(f=lambda h: h['eb'][3] > -4.5 and h['eb'][1] < -26 and h['pico'] > -14 and h['gap'] >= .16, camadas=3, tomadas=2, dur=.3),
            'mao': dict(f=lambda h: h['eb'][2] > -6 and h['eb'][1] > -25 and h['gap'] >= .15, camadas=2, tomadas=3, dur=.24),
            'aro': dict(f=lambda h: h['eb'][4] > -5 and h['eb'][2] < -18 and h['gap'] >= .15, camadas=2, tomadas=3, dur=.2),
        }),
    'repique-mao': dict(
        arqs=['S2-RP1-01-SA', 'S2-RP1-02-PA', 'S2-RP1-04-VPA'], detector=seco(), corte=70,
        arts={
            'aberto': dict(f=lambda h: h['eb'][1] > -5.5 and h['eb'][3] < -19 and h['tg'] >= .055 and h['gap'] >= .2, camadas=2, tomadas=3, dur=.32, divisa=700, min=.18),
            'tapa': dict(f=lambda h: h['eb'][3] > -6 and h['eb'][6] < -14 and h['pico'] > -14 and h['gap'] >= .17, camadas=2, tomadas=3, dur=.22),
            'corpo': dict(f=lambda h: h['eb'][6] > -10 and h['pico'] < -16 and h['gap'] >= .13, camadas=1, tomadas=4, dur=.13, corte=300),
        }),
    'tanta': dict(
        arqs=['S2-TT3-01-SA', 'S2-TT3-02-PA'], detector=ataques_graves, corte=38,
        arts={
            'grave': dict(f=lambda h: h['eb'][0] > -3.6 and h['tg'] >= .15 and h['gap'] >= .32, camadas=2, tomadas=3, dur=.55, divisa=400, min=.3),
            'tapa': dict(f=lambda h: h['eb'][2] > -4.5 and h['tg'] < .06 and h['gap'] >= .17, camadas=2, tomadas=3, dur=.22),
            'corpo': dict(f=lambda h: h['eb'][3] > -6 and h['eb'][0] < -14 and h['gap'] >= .14, camadas=1, tomadas=3, dur=.14, corte=200),
        }),
    'caixa': dict(
        arqs=['S3-CX1-02-PA', 'S3-CX1-03-SE', 'S3-CX1-01-SA'], detector=seco(minimo=.08), corte=120,
        arts={
            'acento': dict(f=lambda h: h['pico'] > -7 and h['gap'] >= .165, camadas=2, tomadas=4, dur=.24, subida=10),
            'leve': dict(f=lambda h: -20 < h['pico'] < -10 and h['gap'] >= .165, camadas=2, tomadas=4, dur=.2, min=.15, subida=5),
        }),
    'reco-reco': dict(
        arqs=['S2-RR3-01-SA', 'S2-RR3-02-PA'], detector=gesto(1500), corte=450, gesto=1500,
        arts={
            'ida': dict(f=lambda h: h['q'] >= .55 and h['gap'] >= .15, camadas=2, tomadas=3, dur=.18),
            'volta': dict(f=lambda h: h['q'] <= .45 and h['gap'] >= .15, camadas=2, tomadas=3, dur=.18),
        }),
    'chocalho': dict(
        arqs=['S1-SK1-01-SA', 'S1-SK1-02-PA'], detector=gesto(2500), corte=700, gesto=2500,
        arts={
            'frente': dict(f=lambda h: h['q'] >= .55 and h['gap'] >= .13, camadas=2, tomadas=4, dur=.14),
            'tras': dict(f=lambda h: h['q'] <= .45 and h['gap'] >= .13, camadas=2, tomadas=4, dur=.14),
        }),
    'cuica': dict(
        arqs=['S2-CU3-01-SA', 'S2-CU3-02-PA', 'S2-CU3-04-VPA'], detector=gesto(230), corte=150, gesto=230,
        arts={
            'grave': dict(f=lambda h: 265 < h['fp'] < 315 and h['gap'] >= .15, camadas=2, tomadas=2, dur=.24),
            'aguda': dict(f=lambda h: 750 < h['fp'] < 840 and h['gap'] >= .15, camadas=2, tomadas=2, dur=.24),
        }),
    'palma': dict(vcsl='Idiophones/Struck Idiophones/Claps', corte=180, arts={
        'roda': dict(arqs=[['Clap_rr1', 'Clap_rr2', 'Clap_rr3', 'Clap_rr4', 'Clap_rr5', 'Clap_rr6']], dur=.32),
        'solo': dict(arqs=[['SoloClap_vl1', 'SoloClap_vl2'], ['SoloClap_vl3', 'SoloClap_vl4']], dur=.28),
    }),
    'madeira': dict(vcsl='Idiophones/Struck Idiophones/Woodblock', corte=260, arts={
        'seca': dict(arqs=[['wood_click_pp_rr1', 'wood_click_pp_rr2', 'wood_click_pp_rr3'], ['wood_click_mp'], ['wood_click_f_rr1', 'wood_click_f_rr2', 'wood_click_ff']], dur=.2),
        'aguda': dict(arqs=[['wood_click3_vl1'], ['wood_click3_vl2']], dur=.2),
    }),
}


def sem_corte(x):
    a = np.abs(x) > .985
    return not (a[:-2] & a[1:-1] & a[2:]).any()


def forca_percebida(x):
    """Maior energia em 50 ms, com o grave e o extremo agudo pesando menos, como o ouvido."""
    y = filtrar(x, SR, 60, None, causal=True) + .6 * filtrar(x, SR, 1500, 9000, causal=True)
    y = np.concatenate([y, np.zeros(int(.06 * SR))])
    return 20 * np.log10(rms(y, int(.05 * SR), int(.002 * SR)).max())


def reataque(x, subida=6, depois=.035):
    """Amostra em que outro toque começa dentro do recorte, ou None."""
    d = 20 * np.log10(rms(x, int(.003 * SR), int(.001 * SR)))
    pico = int(np.argmax(d[:90]))
    for i in range(max(int(depois * 1000), pico + 12), len(d)):
        if d[i] - d[max(pico, i - 30):i - 1].min() > subida and d[i] > d.max() - 50:
            return max(0, int((i - 7) * .001 * SR))
    return None


def reataque_grave(x):
    """O mesmo para a cauda grave, com janela maior que um ciclo da onda."""
    d = 20 * np.log10(rms(x, int(.030 * SR), int(.002 * SR)))
    pico = int(np.argmax(d[:60]))
    for i in range(max(45, pico + 15), len(d)):
        if d[i] - d[max(pico, i - 40):i].min() > 2 and d[i] > d.max() - 40:
            return int(max(0, i - 6) * .002 * SR)
    return None


def avanco(x, corte, grave=False):
    """Do começo do recorte até o ataque percebido.

    -6 dB do pico do envelope: medido nos solos do Ticva, é o ponto que ele põe no clique (3 a 5 ms).
    Nos tambores graves o corpo demora a encher, então conta desde -12 dB.
    """
    y = filtrar(x, SR, corte, None) if corte else x
    w = int((.006 if corte else .0015) * SR)
    e = rms(np.concatenate([np.zeros(w), y]), w, 8)
    return np.nonzero(e >= e.max() * (.25 if grave else .5))[0][0] * 8 / SR


def aparar(x, ini, fim, divisa, corte, subida):
    """Devolve (sinal, fim) sem o toque seguinte.

    Com `divisa`, só o agudo do toque seguinte é silenciado e a cauda grave continua inteira.
    """
    if not divisa:
        a = max(0, ini - 4000)
        r = reataque(filtrar(x[a:fim], SR, corte, None)[ini - a:], subida)
        return x, fim if r is None else ini + r
    a, b = max(0, ini - 4000), min(len(x), fim + 4000)
    alto = filtrar(x[a:b], SR, divisa, None)
    r = reataque(alto[ini - a:fim - a], subida)
    if r is None:
        g = reataque_grave(x[ini:fim])
        return x, fim if g is None else ini + g
    porta = np.ones(b - a)
    k, m = ini - a + r, int(.012 * SR)
    porta[k - m:k] = np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    porta[k:] = 0
    y = x.copy()
    y[a:b] = x[a:b] - alto + alto * porta
    r = reataque_grave(y[ini:fim])
    return y, fim if r is None else ini + r


def recortar(x, ini, fim, corte, suave):
    r = filtrar(x[max(0, ini - 2000):fim], SR, corte, None, causal=True)[min(ini, 2000):].copy()
    a = int((.003 if suave else .0007) * SR)
    r[:a] *= np.linspace(0, 1, a)
    b = min(int(.09 * SR), int(len(r) * .38))
    r[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return r


def prolongar(x, ate, ini=.14, fim=.46):
    """Continua a ressonância de onde a mão do músico a abafou.

    Entre `ini` e `fim` a pele soa livre: dali saem frequência e queda de cada parcial (matrix pencil),
    e a cauda segue com eles, em fase, perdendo força até `ate` segundos.
    """
    d = 30
    sr = SR / d
    y = sg.resample_poly(x[:int(fim * SR) + 4000], 1, d)
    s = y[int(ini * sr):int(fim * sr)]
    m = len(s) // 2
    H = np.lib.stride_tricks.sliding_window_view(s, m + 1)
    V = np.linalg.svd(H, full_matrices=False)[2][:10].T
    z = np.linalg.eigvals(np.linalg.pinv(V[:-1]) @ V[1:])
    p = np.log(z) * sr
    p = p[(np.abs(p.imag) > 2 * np.pi * 45) & (np.abs(p.imag) < 2 * np.pi * 320) & (p.real > -60) & (p.real < 0)]
    t = np.arange(int(ini * SR), int(fim * SR)) / SR - fim
    a = np.linalg.lstsq(np.exp(np.outer(t, p)), filtrar(x, SR, None, 420)[int(ini * SR):int(fim * SR)].astype(complex), rcond=None)[0]
    u = np.arange(int(ate * SR)) / SR - fim
    cauda = np.real(np.exp(np.outer(np.maximum(u, -.1), p)) @ a) * np.exp(-np.maximum(u, 0) * 4.2)
    c = np.clip((u + .06) / .06, 0, 1)
    r = np.zeros(len(u))
    k = min(len(u), len(x))
    r[:k] = x[:k]
    r = r * np.cos(c * np.pi / 2) ** 2 + cauda * np.sin(c * np.pi / 2) ** 2
    b = int(.12 * SR)
    r[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return r


def celular(x):
    """Aproxima um alto-falante de celular: quase nada abaixo de 200 Hz."""
    return filtrar(filtrar(x, SR, 200, None, causal=True), SR, None, 12000, causal=True)


def reforcar(x, folga):
    """Soma harmônicos do grave até o som ficar `folga` dB abaixo do nível cheio no celular.

    O surdo de primeira vive em 65 Hz, que o celular não reproduz; sem isso ele desaparece.
    """
    g = filtrar(x, SR, None, 170, causal=True)
    g = g / (np.abs(g).max() + 1e-9)
    h = np.tanh(3 * g) + .5 * np.tanh(3 * g) ** 2
    h = filtrar(filtrar(h - h.mean(), SR, 120, None, causal=True), SR, None, 900, causal=True) * np.abs(x).max()
    h *= np.minimum(1, np.arange(len(h)) / (.004 * SR)) * np.minimum(1, np.arange(len(h))[::-1] / (.03 * SR))
    lo, hi = 0., 2.
    for _ in range(18):
        m = (lo + hi) / 2
        y = x + m * h
        lo, hi = (m, hi) if forca_percebida(celular(y)) < forca_percebida(y) - folga else (lo, m)
    return x + lo * h


def escolher(cands, camadas, tomadas):
    """Divide por intensidade e, em cada camada, pega as tomadas mais isoladas e mais típicas."""
    cands = sorted(cands, key=lambda h: h['pico'])
    centro = np.median([h['eb'] for h in cands], 0)
    saida = []
    for c in range(camadas):
        fatia = cands[len(cands) * c // camadas:len(cands) * (c + 1) // camadas]
        nota = lambda h: np.abs(np.maximum(h['eb'], -40) - np.maximum(centro, -40)).mean() + .12 * max(0, h['pre'] + 60) - 6 * min(h['gap'], .8)
        saida.append(sorted(fatia, key=nota)[:tomadas])
    return saida


def do_brid(nome, s, wavs):
    audio, hits = {}, []
    for a in s['arqs']:
        x, sr = carregar(f'{wavs}/{a}.wav')
        assert sr == SR
        audio[a] = x
        hh = medir(a, x, sr, s['detector'](x, sr))
        if 'gesto' in s:
            y = filtrar(x, sr, s['gesto'], None)
            for h in hh:
                t = y[h['o']:h['o'] + int(min(h['gap'], .2) * sr)]
                h['niv'] = 20 * np.log10(rms(t, 220, 44).max())
                j = t[:int(.12 * sr)] * np.hanning(len(t[:int(.12 * sr)]))
                h['fp'] = np.fft.rfftfreq(len(j), 1 / sr)[np.abs(np.fft.rfft(j)).argmax()]
            ordem = np.argsort(np.argsort([h['niv'] for h in hh]))
            for h, q in zip(hh, ordem):
                h['q'] = q / max(1, len(hh) - 1)
                h['pico'] = h['niv']
        hits += hh
    arts = {}
    for art, c in s['arts'].items():
        ok = [h for h in hits if h['pre'] < (-12 if nome == 'cuica' else -24) and c['f'](h) and sem_corte(audio[h['arq']][h['o']:h['o'] + int(.06 * SR)])]
        assert len(ok) >= c['camadas'] * c['tomadas'], f'{nome}/{art}: só {len(ok)} candidatas'
        for h in ok:
            x = audio[h['arq']]
            h['ini'] = max(0, h['o'] - int((.004 if 'gesto' in s else .0015) * SR))
            fim = min(h['o'] + int(min(h['gap'] - .008, c['dur']) * SR), len(x))
            h['som'], h['fim'] = (x, fim) if s.get('gesto', 0) > 1000 else aparar(x, h['ini'], fim, c.get('divisa'), c.get('corte', s['corte']), c.get('subida', 7))
            h['gap'] = (h['fim'] - h['ini']) / SR
            if h['som'] is not x:
                h['som'], h['de'] = h['som'][max(0, h['ini'] - 2000):h['fim']].copy(), max(0, h['ini'] - 2000)
        ok = [h for h in ok if h['gap'] >= c.get('min', .1)]
        assert len(ok) >= c['camadas'] * c['tomadas'], f'{nome}/{art}: só {len(ok)} limpas'
        camadas = []
        for cam in escolher(ok, c['camadas'], c['tomadas']):
            t = []
            for h in cam:
                de = h.get('de', 0)
                t.append((recortar(h['som'], h['ini'] - de, h['fim'] - de, c.get('corte', s['corte']), 'gesto' in s), f"{h['arq']}@{h['ini'] / SR:.3f}", h['pico']))
            camadas.append(t)
        arts[art] = (camadas, len(ok))
    return arts


def do_vcsl(nome, s, vcsl):
    arts = {}
    for art, c in s['arts'].items():
        camadas = []
        for cam in c['arqs']:
            t = []
            for a in cam:
                x, sr = carregar(f"{vcsl}/{s['vcsl']}/{a}.wav")
                if sr != SR:
                    from math import gcd
                    x = sg.resample_poly(x, SR // gcd(SR, sr), sr // gcd(SR, sr))
                e = rms(x, 44, 22)
                ini = max(0, np.nonzero(e > e.max() * .04)[0][0] * 22 - int(.0015 * SR))
                t.append((recortar(x, ini, min(len(x), ini + int(c['dur'] * SR)), s['corte'], False), a, 20 * np.log10(np.abs(x).max())))
            camadas.append(t)
        arts[art] = (camadas, sum(map(len, camadas)))
    return arts


def extrair(tarefa):
    nome, trabalho, vcsl = tarefa
    s = SONS[nome]
    return do_vcsl(nome, s, vcsl) if 'vcsl' in s else do_brid(nome, s, f'{trabalho}/wav')


def main(trabalho, vcsl):
    baixar(sorted({a for s in SONS.values() for a in s.get('arqs', [])}), f'{trabalho}/wav')
    with ProcessPoolExecutor() as ex:
        prontos = dict(zip(SONS, ex.map(extrair, [(n, trabalho, vcsl) for n in SONS])))
    saida = f'{RAIZ}/public/{PASTA_KIT}'
    os.makedirs(saida, exist_ok=True)
    os.makedirs(f'{RAIZ}/src/catalog', exist_ok=True)
    kit = {}
    for nome, s in SONS.items():
        arts = prontos[nome]
        nivel = {a: np.median([t[2] for t in cams[-1]]) for a, (cams, _) in arts.items()}
        topo = max(nivel.values())
        folha, pos, reg = [], 0, {}
        for art, (cams, n) in arts.items():
            natural = (nivel[art] - topo) * .55          # articulação leve continua leve, mas utilizável
            reg[art] = []
            for cam in cams:
                linha = []
                for x, origem, _ in cam:
                    if 'cauda' in s['arts'][art]:
                        x = prolongar(x, s['arts'][art]['cauda'])
                    if 'reforco' in s:
                        x = reforcar(x, s['reforco'])
                    alvo = -16 + natural
                    x = x * 10 ** ((-1.5 - 20 * np.log10(np.abs(x).max())) / 20)
                    ganho = 10 ** ((alvo - forca_percebida(x)) / 20)
                    linha.append(dict(at=round(pos / SR, 5), dur=round(len(x) / SR, 4), lead=round(avanco(x, s.get('gesto'), s.get('detector') is ataques_graves), 4), gain=round(ganho, 3), src=origem))
                    folha += [x, np.zeros(int(.012 * SR))]
                    pos += len(x) + int(.012 * SR)
                reg[art].append(linha)
        arq = f'{saida}/{nome}.flac'
        sf.write(arq, np.concatenate(folha), SR, format='FLAC', subtype='PCM_16')
        kit[nome] = dict(file=f'{PASTA_KIT}/{nome}.flac', bytes=os.path.getsize(arq), source='vcsl' if 'vcsl' in s else 'brid', articulations=reg)
        print(f"{nome:15s} {os.path.getsize(arq) / 1024:6.0f} KB  {pos / SR:5.1f} s  " + '  '.join(f'{a}:{n}→{sum(map(len, c))}' for a, (c, n) in arts.items()))
    with open(f'{RAIZ}/src/catalog/kit.json', 'w') as f:
        json.dump(dict(version='roda@1', sampleRate=SR, sounds=kit), f, ensure_ascii=False, separators=(',', ':'))
    base = sum(kit[k]['bytes'] for k in ('surdo', 'ganza', 'pandeiro', 'tamborim'))
    print(f"kit inicial: {base / 1e6:.2f} MB · total: {sum(k['bytes'] for k in kit.values()) / 1e6:.2f} MB")


if __name__ == '__main__':
    main(*sys.argv[1:3])

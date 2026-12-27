"""Detecção de ataques e medidas usadas para separar articulações."""
import numpy as np
import scipy.signal as sg
import soundfile as sf

FAIXAS = [(None, 120), (120, 220), (220, 400), (400, 800), (800, 1600), (1600, 3200), (3200, 6500), (6500, None)]


def carregar(caminho):
    x, sr = sf.read(caminho, always_2d=True)
    return x.mean(1), sr


def filtrar(x, sr, lo, hi, causal=False):
    if lo is None:
        s = sg.butter(4, hi, 'low', fs=sr, output='sos')
    elif hi is None:
        s = sg.butter(4, lo, 'high', fs=sr, output='sos')
    else:
        s = sg.butter(3, [lo, hi], 'band', fs=sr, output='sos')
    return sg.sosfilt(s, x) if causal else sg.sosfiltfilt(s, x)


def rms(x, w, h):
    c = np.concatenate([[0], np.cumsum(x * x)])
    i = np.arange(0, len(x) - w, h)
    return np.sqrt((c[i + w] - c[i]) / w + 1e-14)


def ataques(x, sr, corte=None, minimo=.08, subida=9, piso=-36):
    """Ataques secos: sobe do vale anterior e recua até onde a subida começa."""
    y = filtrar(x, sr, corte, None) if corte else x
    h, w = int(sr * .001), int(sr * .004)
    d = 20 * np.log10(rms(y, w, h))
    topo, achados, ultimo = d.max(), [], -1e9
    vale = np.array([d[max(0, i - 25):max(1, i - 3)].min() if i > 4 else d[0] for i in range(len(d))])
    for i in range(3, len(d) - 3):
        if d[i] <= topo + piso or d[i] - vale[i] <= subida or d[i] != d[max(0, i - 12):i + 13].max():
            continue
        if (i - ultimo) * h / sr < minimo:
            if achados and d[i] > d[achados[-1]] + 6:
                achados[-1] = ultimo = i
            continue
        achados.append(i)
        ultimo = i
    r = []
    for i in achados:
        j = i
        while j > 0 and i - j < 30 and d[j] > max(vale[i] + 3, d[i] - 28):
            j -= 1
        r.append(j * h + w // 2)
    return np.array(sorted(set(r)))


def ataques_graves(x, sr):
    """Surdo e tantã: o envelope é suavizado para não confundir ciclo da onda com batida."""
    a = np.abs(sg.hilbert(filtrar(x, sr, 45, 900)))
    w, h = int(.022 * sr), int(.002 * sr)
    jan = np.hanning(w)
    e = 20 * np.log10(np.convolve(a, jan / jan.sum(), 'same')[::h] + 1e-7)
    agudo = rms(filtrar(x, sr, 350, None), int(.004 * sr), h)
    topo, achados, ultimo = e.max(), [], -99
    for i in range(30, len(e) - 15):
        if e[i] > topo - 34 and e[i] - e[max(0, i - 25):i - 6].min() > 6 and e[i] == e[max(0, i - 20):i + 21].max() and (i - ultimo) * h / sr > .11:
            ultimo, j0 = i, max(0, i - 28)
            dif = np.diff(20 * np.log10(agudo[j0:i + 2] + 1e-7))
            achados.append(max(0, (j0 + int(np.argmax(dif))) * h - int(.001 * sr)))
    return np.array(sorted(set(achados)))


def ataques_gesto(x, sr, corte, minimo=.11, fundo=12):
    """Ganzá, reco-reco e cuíca: cada gesto vai de vale a vale do envelope."""
    y = filtrar(x, sr, corte, None)
    h, w = int(.002 * sr), int(.012 * sr)
    d = 20 * np.log10(rms(y, w, h))
    d = np.convolve(d, np.hanning(9) / np.hanning(9).sum(), 'same')
    topo, r = d.max(), []
    k = int(minimo / .002)
    picos = [i for i in range(5, len(d) - 5) if d[i] > topo - 30 and d[i] == d[max(0, i - k // 2):i + k // 2 + 1].max()]
    for a, i in enumerate(picos):
        ini = picos[a - 1] if a else max(0, i - 120)
        v = ini + int(np.argmin(d[ini:i + 1]))
        if d[i] - d[v] < fundo:
            continue
        lim = max(d[v] + 2, d[i] - 34)
        j = i
        while j > v and d[j] > lim:
            j -= 1
        r.append(j * h + w // 2)
    return np.array(sorted(set(r)))


def queda(e, db, passo):
    """Tempo até o envelope cair `db` a partir do pico."""
    i = int(np.argmax(e[:max(3, int(.06 / passo))]))
    j = np.nonzero(e[i:] < e[i] * 10 ** (-db / 20))[0]
    return j[0] * passo if len(j) else (len(e) - i) * passo


def medir(nome, x, sr, inicios):
    bandas = [filtrar(x, sr, a, b) for a, b in FAIXAS]
    r = []
    for k, o in enumerate(inicios):
        prox = inicios[k + 1] if k + 1 < len(inicios) else len(x)
        fim = min(prox - int(.004 * sr), o + int(.08 * sr))
        if fim - o < int(.03 * sr):
            continue
        pico = np.abs(x[o:o + int(.06 * sr)]).max()
        pre = np.sqrt(np.mean(x[max(0, o - int(.014 * sr)):max(1, o - int(.003 * sr))] ** 2) + 1e-14)
        tot = 10 * np.log10(np.mean(x[o:fim] ** 2) + 1e-14)
        eb = np.array([10 * np.log10(np.mean(b[o:fim] ** 2) + 1e-14) for b in bandas]) - tot
        grave = rms(sum(bandas[:3])[o:prox], int(.012 * sr), int(.002 * sr))
        r.append(dict(arq=nome, o=int(o), gap=(prox - o) / sr, pico=20 * np.log10(pico + 1e-9),
                      pre=20 * np.log10(pre / (pico + 1e-9) + 1e-9), eb=eb, tg=queda(grave, 20, .002) if len(grave) > 5 else 0))
    return r

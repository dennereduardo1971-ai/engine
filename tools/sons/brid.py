"""Baixa os solos do BRID usados no kit (Zenodo 14051323, CC BY 4.0), um arquivo por requisição.

O zip inteiro tem 944 MB; aqui só vêm os trechos necessários, por faixa HTTP.
"""
import concurrent.futures as cf, io, os, re, struct, time, urllib.request, zipfile, zlib

URL = 'https://zenodo.org/api/records/14051323/files/audio.zip/content'


def _faixa(ini, fim):
    r = urllib.request.Request(URL, headers={'Range': f'bytes={ini}-{fim}'})
    with urllib.request.urlopen(r, timeout=120) as h:
        return h.read(), h.headers['Content-Range']


class _Remoto(io.RawIOBase):
    def __init__(self):
        self.pos, self.tam = 0, int(_faixa(0, 0)[1].split('/')[1])

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos

    def seek(self, o, w=0):
        self.pos = (o, self.pos + o, self.tam + o)[w]
        return self.pos

    def readinto(self, b):
        n = min(len(b), self.tam - self.pos)
        if n <= 0:
            return 0
        d = _faixa(self.pos, self.pos + n - 1)[0]
        b[:len(d)] = d
        self.pos += len(d)
        return len(d)


def baixar(nomes, pasta):
    os.makedirs(pasta, exist_ok=True)
    falta = [n for n in nomes if not os.path.exists(f'{pasta}/{n}.wav')]
    if not falta:
        return
    with zipfile.ZipFile(io.BufferedReader(_Remoto(), 1 << 20)) as z:
        itens = {re.sub(r'^.*\] ', '', i.filename)[:-4]: i for i in z.infolist() if i.filename.endswith('.wav')}

    def um(nome):
        i = itens[nome]
        for tentativa in range(5):
            try:
                d = _faixa(i.header_offset, i.header_offset + i.compress_size + 1024)[0]
                a, b = struct.unpack('<HH', d[26:30])
                c = d[30 + a + b:30 + a + b + i.compress_size]
                w = zlib.decompress(c, -15) if i.compress_type == 8 else c
                if len(w) != i.file_size:
                    raise IOError('tamanho inesperado')
                with open(f'{pasta}/{nome}.wav', 'wb') as f:
                    f.write(w)
                return
            except Exception:
                if tentativa == 4:
                    raise
                time.sleep(2 + 3 * tentativa)

    with cf.ThreadPoolExecutor(10) as ex:
        list(ex.map(um, falta))

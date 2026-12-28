#!/usr/bin/env python3
"""
Gera os bitmaps da marca a partir de `app/src/tema/marca.ts`.

Por que existe: o PRD pede white-label num arquivo so. `marca.ts` manda no app
inteiro, mas o launcher, a loja e o favicon exigem BITMAP, e um PNG nao importa
TypeScript. Em vez de manter cor e nome a mao em dois lugares, este script LE
`marca.ts` e redesenha os PNGs. Trocar a marca do nutricionista continua sendo
editar um arquivo so; depois roda-se:

    python3 app/assets/marca/gerar_icones.py

O desenho e o mesmo de `src/ui/logo-marca.tsx` (a folha de dois arcos com a
nervura aberta), reimplementado aqui com as mesmas curvas de Bezier. Original:
nenhum traco veio de marca, logo, fonte paga ou ilustracao de terceiros.

Depende so de Pillow, que NAO entra no app: e ferramenta de autor, roda fora do
bundle. Por isso nao ha pedido de dependencia no BOARD por causa dele.
"""

import re
from pathlib import Path
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]      # app/
ASSETS = RAIZ / "assets"
MARCA_TS = RAIZ / "src" / "tema" / "marca.ts"

SS = 4  # supersampling: desenha 4x e reduz, que e o antialias do pobre e basta


def ler_marca() -> dict:
    texto = MARCA_TS.read_text(encoding="utf-8")

    def campo(nome: str) -> str:
        m = re.search(rf"{nome}:\s*'([^']+)'", texto)
        if not m:
            raise SystemExit(f"marca.ts: campo '{nome}' nao encontrado")
        return m.group(1)

    return {
        "nome": campo("nome"),
        "corPrincipal": campo("corPrincipal"),
        "corPrincipalEscuro": campo("corPrincipalEscuro"),
        "corAcento": campo("corAcento"),
        "descricao": campo("descricao"),
    }


def hexa(c: str) -> tuple:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def cubica(p0, p1, p2, p3, passos=48):
    pts = []
    for i in range(passos + 1):
        t = i / passos
        u = 1 - t
        x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


# A folha, no mesmo sistema de 32x32 do SVG de `logo-marca.tsx`.
CORPO = [
    ((26, 5), (26, 16), (19.5, 23), (11.5, 23)),
    ((11.5, 23), (8, 23), (5.5, 21.5), (4.5, 20)),
    ((4.5, 20), (9, 20), (13, 17.5), (15.5, 13.5)),
    ((15.5, 13.5), (18.5, 8.5), (22, 5.8), (26, 5)),
]
# A nervura para um pouco antes do SVG (que vai ate y=27): no icone cheio o
# rabinho que sobrava parecia um traco solto, nao um talo.
NERVURA = ((22.6, 9.4), (18.6, 12.4), (15.2, 16.2), (12.0, 20.2))


# Caixa real do desenho dentro do viewBox 32x32. O SVG nao e centrado (a folha
# ocupa x 4.5..26, y 5..23); centrar pela CAIXA, e nao pelo viewBox, e o que
# impede o icone de nascer torto no launcher.
CAIXA = (4.5, 5.0, 26.0, 23.0)


def desenhar_folha(d: ImageDraw.ImageDraw, cx, cy, lado, cor,
                   opacidade_nervura=0.55, cor_nervura=None):
    """Desenha a folha centrada em (cx, cy), ocupando `lado` pixels no maior eixo."""
    larg = CAIXA[2] - CAIXA[0]
    alt = CAIXA[3] - CAIXA[1]
    k = lado / max(larg, alt)
    ox = cx - (CAIXA[0] + larg / 2) * k
    oy = cy - (CAIXA[1] + alt / 2) * k

    def p(ponto):
        return (ox + ponto[0] * k, oy + ponto[1] * k)

    poligono = []
    for seg in CORPO:
        poligono += cubica(*[p(q) for q in seg])
    d.polygon(poligono, fill=cor + (255,))

    if opacidade_nervura > 0:
        # No bitmap a nervura fica DENTRO da folha e na cor do fundo: vira um
        # vinco. No SVG ela e da cor da folha e escapa pela ponta, o que em
        # 48 px viraria um risco solto.
        nervura = cubica(*[p(q) for q in NERVURA])
        tinta = (cor_nervura or cor) + (int(255 * opacidade_nervura),)
        grossura = max(1, int(1.15 * k))
        d.line(nervura, fill=tinta, width=grossura, joint="curve")
        # Pontas arredondadas: `ImageDraw.line` corta reto, e um vinco de ponta
        # quadrada parece um risco, nao uma nervura.
        for x, y in (nervura[0], nervura[-1]):
            r = grossura / 2
            d.ellipse((x - r, y - r, x + r, y + r), fill=tinta)


def gradiente(tam, topo, base):
    """Lavagem vertical simples — a 'aurora' do tema, em bitmap."""
    img = Image.new("RGB", (1, tam[1]))
    for y in range(tam[1]):
        t = y / max(1, tam[1] - 1)
        img.putpixel((0, y), tuple(int(topo[i] + (base[i] - topo[i]) * t) for i in range(3)))
    return img.resize(tam).convert("RGBA")


def tela(tam, fundo=None):
    return Image.new("RGBA", (tam[0] * SS, tam[1] * SS), fundo or (0, 0, 0, 0))


def salvar(img, caminho, tam):
    img.resize(tam, Image.LANCZOS).save(caminho)
    print(f"  {caminho.relative_to(RAIZ)}  {tam[0]}x{tam[1]}")


def main():
    m = ler_marca()
    verde = hexa(m["corPrincipal"])
    verdeClaro = hexa(m["corPrincipalEscuro"])
    branco = (255, 255, 255)

    print(f"marca: {m['nome']}  {m['corPrincipal']}")

    # 1. Icone da loja/launcher (iOS e web): fundo cheio, folha branca.
    base = gradiente((1024 * SS, 1024 * SS), verdeClaro, verde)
    d = ImageDraw.Draw(base)
    desenhar_folha(d, 512 * SS, 512 * SS, 560 * SS, branco, 0.5, verde)
    salvar(base, ASSETS / "icon.png", (1024, 1024))

    # 2. Favicon: o mesmo, pequeno. Folha maior, porque 48 px perdoa pouco.
    fav = gradiente((256 * SS, 256 * SS), verdeClaro, verde)
    d = ImageDraw.Draw(fav)
    desenhar_folha(d, 128 * SS, 128 * SS, 160 * SS, branco, 0.5, verde)
    salvar(fav, ASSETS / "favicon.png", (48, 48))

    # 3. Android adaptativo — primeiro plano. A folha cabe na zona segura
    #    (circulo central de 66%): 1024 * 0.66 = 676, e usamos 520.
    fg = tela((1024, 1024))
    d = ImageDraw.Draw(fg)
    desenhar_folha(d, 512 * SS, 512 * SS, 520 * SS, branco, 0.5, verde)
    salvar(fg, ASSETS / "android-icon-foreground.png", (1024, 1024))

    # 4. Android monocromatico (tema dinamico): so a silhueta, sem nervura.
    mono = tela((1024, 1024))
    d = ImageDraw.Draw(mono)
    desenhar_folha(d, 512 * SS, 512 * SS, 520 * SS, (0, 0, 0), 0.0)
    salvar(mono, ASSETS / "android-icon-monochrome.png", (1024, 1024))

    # 5. Splash: folha NA COR DA MARCA sobre transparente. O fundo do splash
    #    vem de app.json e muda com o tema; por isso o PNG nao traz fundo.
    sp = tela((512, 512))
    d = ImageDraw.Draw(sp)
    desenhar_folha(d, 256 * SS, 256 * SS, 300 * SS, verde, 0.0)
    salvar(sp, ASSETS / "splash-icon.png", (512, 512))

    # 6. Splash do tema escuro: a mesma folha no verde clareado.
    spn = tela((512, 512))
    d = ImageDraw.Draw(spn)
    desenhar_folha(d, 256 * SS, 256 * SS, 300 * SS, verdeClaro, 0.0)
    salvar(spn, ASSETS / "splash-icon-escuro.png", (512, 512))

    # 7. Grafico de destaque da loja (1024x500). Texto em Inter (SIL OFL).
    loja = gradiente((1024 * SS, 500 * SS), verdeClaro, verde)
    d = ImageDraw.Draw(loja)
    desenhar_folha(d, 250 * SS, 250 * SS, 300 * SS, branco, 0.5, verde)
    try:
        from PIL import ImageFont
        fonte_nome = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-Bold.otf", 78 * SS)
        fonte_linha = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-Regular.otf", 26 * SS)
        d.text((430 * SS, 196 * SS), m["nome"], font=fonte_nome, fill=branco + (255,))
        linha = m["descricao"]
        if len(linha) > 46:
            linha = "Nutricionista e paciente, no mesmo lugar."
        d.text((434 * SS, 290 * SS), linha, font=fonte_linha, fill=branco + (225,))
    except OSError:
        print("  (Inter nao encontrada: grafico da loja sai sem texto)")
    salvar(loja, ASSETS / "loja" / "grafico-destaque.png", (1024, 500))


if __name__ == "__main__":
    main()

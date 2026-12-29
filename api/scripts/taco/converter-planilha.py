#!/usr/bin/env python3
"""
Converte a planilha oficial da TACO em JSON para `npm run import:foods`.

    python3 scripts/taco/converter-planilha.py Taco-4a-Edicao.xlsx \
        data/foods/taco-4a-edicao.json

Por que Python e não Node: ler .xlsx em Node exigiria uma dependência nova na
API só para uma conversão que acontece uma vez por edição da tabela. Este é um
script de AUTOR (como o `gerar_icones.py` do designer): o que entra no produto
é o JSON gerado, que fica versionado e revisável linha a linha.

Por que a planilha e não o PDF: extrair tabela de PDF troca dígito, e aqui o
número vira conselho nutricional na tela de um paciente.

Fonte (licença verificada — ver docs/DECISOES.md §24):
  NEPA-UNICAMP. Tabela brasileira de composição de alimentos. 4. ed. rev. e
  ampl. Campinas: NEPA-UNICAMP, 2011.
  https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/Taco-4a-Edicao.xlsx
"""
import json
import sys
from pathlib import Path

import openpyxl

# Colunas da aba "CMVCol taco3" (as três linhas de cabeçalho são puladas).
COL_NUMERO, COL_NOME, COL_UMIDADE, COL_KCAL = 0, 1, 2, 3
COL_PROTEINA, COL_LIPIDEOS, COL_CARBO, COL_FIBRA = 5, 6, 8, 9

# "NA" = não analisado; "Tr" = traço (abaixo do limite de detecção);
# "*" = valor não disponível. Traço vira 0; não analisado vira ausente.
AUSENTE = {"na", "*", "", "-"}
TRACO = {"tr"}

# Textos da faixa de cabeçalho, que a planilha repete a cada página. Nenhum
# deles é nome de grupo; sem esta lista eles viram rótulo na tela do paciente.
CABECALHOS = {"Número do", "Alimento", "Descrição dos alimentos", "Umidade", "Energia"}

# Os 15 grupos da 4ª edição. Serve de conferência: se a planilha mudar de
# formato e o conversor voltar a ler cabeçalho como grupo, o script reprova em
# vez de gravar rótulo errado — era preciso contar, não olhar por amostragem.
GRUPOS_OFICIAIS = {
    "Cereais e derivados",
    "Verduras, hortaliças e derivados",
    "Frutas e derivados",
    "Gorduras e óleos",
    "Pescados e frutos do mar",
    "Carnes e derivados",
    "Leite e derivados",
    "Bebidas (alcoólicas e não alcoólicas)",
    "Ovos e derivados",
    "Produtos açucarados",
    "Miscelâneas",
    "Outros alimentos industrializados",
    "Alimentos preparados",
    "Leguminosas e derivados",
    "Nozes e sementes",
}


# Os 73 alimentos do subconjunto de partida foram digitados com um nome
# ligeiramente diferente do que está na planilha oficial ("Ovo, galinha" x
# "Ovo, de galinha"). O nome é a chave do upsert, então sem este de-para os
# sinônimos curados à mão ficariam presos na linha antiga e a busca pioraria
# justamente nos alimentos mais registrados.
APELIDOS = {
    "farinha de mandioca, torrada": "Farinha, de mandioca, torrada",
    "cuscuz, milho, cozido com sal": "Cuscuz, de milho, cozido com sal",
    "carne, bovina, contrafilé, grelhado": "Carne, bovina, contra-filé, sem gordura, grelhado",
    "carne, bovina, patinho, grelhado": "Carne, bovina, patinho, sem gordura, grelhado",
    "carne, suína, lombo, assado": "Porco, lombo, assado",
    "linguiça, porco, frita": "Lingüiça, porco, frita",
    "ovo, galinha, inteiro, cozido": "Ovo, de galinha, inteiro, cozido/10minutos",
    "ovo, galinha, inteiro, frito": "Ovo, de galinha, inteiro, frito",
    "requeijão, cremoso": "Queijo, requeijão, cremoso",
    "maçã, fuji, crua, com casca": "Maçã, Fuji, com casca, crua",
    "abóbora, cabotiá, cozida": "Abóbora, cabotian, cozida",
    "batata-doce, cozida": "Batata, doce, cozida",
    "margarina, com sal, 65% de lipídeos": "Margarina, com óleo hidrogenado, com sal (65% de lipídeos)",
    "amendoim, cru": "Amendoim, grão, cru",
    "doce de leite, cremoso": "Doce, de leite, cremoso",
    "bolo, de chocolate": "Bolo, pronto, chocolate",
    "suco, de laranja, natural": "Laranja, baía, suco",
    "cerveja, pilsen": "Cerveja, pilsen 2",
    "pão, trigo, forma, branco": "Pão, trigo, forma, integral",
}

def numero(valor):
    """Devolve float, 0.0 para traço, ou None quando não foi analisado."""
    if valor is None:
        return None
    if isinstance(valor, (int, float)):
        return float(valor)
    texto = str(valor).strip().lower()
    if texto in TRACO:
        return 0.0
    if texto in AUSENTE:
        return None
    try:
        return float(texto.replace(",", "."))
    except ValueError:
        return None


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    planilha, saida = Path(sys.argv[1]), Path(sys.argv[2])

    # Sinônimos curados à mão no subconjunto de partida. O upsert grava os
    # sinônimos do arquivo, então sem este merge a importação completa
    # APAGARIA o que foi ajustado à mão ("arroz branco", "feijão") e pioraria
    # a busca — mais alimentos e pior casamento.
    curados = {}
    subconjunto = saida.parent / "taco-subset.json"
    if subconjunto.exists():
        for item in json.loads(subconjunto.read_text(encoding="utf-8"))["alimentos"]:
            if not item.get("synonyms"):
                continue
            nome = item["name"].strip().lower()
            curados[APELIDOS.get(nome, item["name"]).strip().lower()] = item["synonyms"]

    wb = openpyxl.load_workbook(planilha, data_only=True, read_only=True)
    ws = wb["CMVCol taco3"]

    alimentos, grupo, descartados, incompletos = [], None, [], []
    for linha in ws.iter_rows(min_row=4, values_only=True):
        numero_alimento = linha[COL_NUMERO]
        nome = " ".join((linha[COL_NOME] or "").split()) if isinstance(linha[COL_NOME], str) else ""
        if numero_alimento is None and not nome:
            continue
        # Linha de grupo: a primeira coluna tem texto e TODAS as outras estão
        # vazias. A versão anterior exigia só "primeira coluna com texto, nome
        # vazio", e com isso engolia o cabeçalho que a planilha repete a cada
        # página ("Número do" / "Alimento" / "Umidade" / "Energia"): 363 dos
        # 590 alimentos saíram com groupName = "Número do". Achado R16.
        if not nome and isinstance(numero_alimento, str):
            resto_vazio = all(
                celula is None or (isinstance(celula, str) and not celula.strip())
                for celula in linha[1:]
            )
            if resto_vazio and numero_alimento.strip() not in CABECALHOS:
                grupo = numero_alimento.strip()
            continue
        if not nome:
            continue

        if nome.lower().startswith("descrição dos alimento"):
            continue  # cabeçalho repetido a cada página da planilha
        if not str(numero_alimento).strip().isdigit():
            descartados.append(f"{nome[:60]} (linha sem número de alimento: nota de rodapé)")
            continue

        if len(nome) < 3:
            # Acontece de verdade: o alimento 540 da planilha oficial tem o
            # nome gravado como "L". Sem nome não dá para casar com nada, e
            # inventar o nome de uma linha nutricional é pior que perdê-la.
            descartados.append(f"{numero_alimento} (nome ilegível na planilha: {nome!r})")
            continue

        kcal = numero(linha[COL_KCAL])
        if kcal is None:
            descartados.append(f"{numero_alimento} {nome} (energia não analisada)")
            continue

        proteina = numero(linha[COL_PROTEINA])
        lipideos = numero(linha[COL_LIPIDEOS])
        carbo = numero(linha[COL_CARBO])
        fibra = numero(linha[COL_FIBRA])
        # Energia presente e macro "NA": é o caso dos óleos e da aguardente,
        # em que a TACO não analisou o que sabidamente é zero (óleo não tem
        # proteína nem carboidrato). Entra como 0 e vai para a lista de
        # incompletos, que o script imprime — não some em silêncio.
        incompleto = [
            campo
            for campo, valor in (("proteína", proteina), ("lipídeos", lipideos), ("carboidrato", carbo))
            if valor is None
        ]
        if incompleto:
            incompletos.append(f"{numero_alimento} {nome} (sem {', '.join(incompleto)}; gravado como 0)")
        proteina = proteina or 0.0
        lipideos = lipideos or 0.0
        carbo = carbo or 0.0

        alimentos.append(
            {
                "source": "taco",
                "sourceCode": str(numero_alimento).strip(),
                "name": nome,
                "groupName": grupo,
                "kcal": round(kcal),
                "proteinG": round(proteina, 1),
                "carbG": round(carbo, 1),
                "fatG": round(lipideos, 1),
                "fiberG": None if fibra is None else round(fibra, 1),
                "synonyms": curados.get(nome.lower(), []),
            }
        )

    # (source, name) é a chave do upsert: nome repetido na planilha viraria
    # sobrescrita silenciosa.
    vistos = {}
    unicos = []
    for alimento in alimentos:
        chave = alimento["name"].lower()
        if chave in vistos:
            descartados.append(f'{alimento["sourceCode"]} {alimento["name"]} (nome repetido)')
            continue
        vistos[chave] = True
        unicos.append(alimento)

    saida.write_text(
        json.dumps(
            {
                "_fonte": "TACO - Tabela Brasileira de Composicao de Alimentos, 4a edicao revista e ampliada, NEPA/UNICAMP, 2011",
                "_citacao": "NEPA-UNICAMP. Tabela brasileira de composicao de alimentos. 4. ed. rev. e ampl. Campinas: NEPA-UNICAMP, 2011.",
                "_licenca": "Reproducao total ou parcial permitida desde que citada a fonte (pagina 4 da obra). Ver docs/DECISOES.md 24.",
                "_planilha": "https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/Taco-4a-Edicao.xlsx",
                "_unidade": "por 100 g da parte comestivel",
                "_gerado_por": "scripts/taco/converter-planilha.py",
                "alimentos": unicos,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )

    # Segundo arquivo: os alimentos do subconjunto de partida que a 4ª edição
    # NÃO tem (macarrão cozido, leite líquido, muçarela, tilápia, grão-de-bico
    # cozido). Sem eles o app perderia alimentos do dia a dia, e com eles
    # inteiros haveria duas linhas para o mesmo alimento ("Ovo, galinha..." e
    # "Ovo, de galinha..."), que competiriam na busca. Então: fica só o que
    # preenche buraco de verdade. Ver docs/DECISOES.md §25.
    if subconjunto.exists():
        oficiais = {a["name"].strip().lower() for a in unicos}
        complementos = []
        for item in json.loads(subconjunto.read_text(encoding="utf-8"))["alimentos"]:
            nome = item["name"].strip().lower()
            if nome in oficiais or nome in APELIDOS:
                continue
            complementos.append({**{"source": "taco"}, **item})
        destino = saida.parent / "complementos.json"
        destino.write_text(
            json.dumps(
                {
                    "_o_que_e": "Alimentos do dia a dia que a TACO 4a edicao nao traz com valor utilizavel.",
                    "_origem": "Digitados a mao em rodada anterior a partir da TACO e de tabelas equivalentes; os de leite liquido, iogurte de fruta e coco verde aparecem na planilha oficial com '*' (analises em reavaliacao), sem valor de energia.",
                    "_pendencia": "Conferir item a item contra a TBCA (USP) antes de considerar esta lista auditada. Ver docs/DECISOES.md 25.",
                    "alimentos": complementos,
                },
                ensure_ascii=False,
                indent=1,
            )
            + "\n",
            encoding="utf-8",
        )
        print(f"{len(complementos)} complementos gravados em {destino}")

    # Conferência de grupo (R16): conta, não amostra.
    from collections import Counter

    contagem = Counter(a["groupName"] or "" for a in unicos)
    print("grupos:")
    for nome_grupo, quantos in contagem.most_common():
        marca = "" if nome_grupo in GRUPOS_OFICIAIS else "  <-- FORA DOS 15 GRUPOS OFICIAIS"
        print(f"  {quantos:4d}  {nome_grupo or '(sem grupo)'}{marca}")
    estranhos = sum(q for g, q in contagem.items() if g and g not in GRUPOS_OFICIAIS)
    sem_grupo = contagem.get("", 0)
    print(f"com grupo oficial: {len(unicos) - estranhos - sem_grupo}/{len(unicos)}")
    if estranhos:
        print(f"ERRO: {estranhos} alimento(s) com grupo fora da lista oficial.")
        return 1

    print(f"{len(unicos)} alimentos gravados em {saida}")
    print(f"sinônimos curados reaproveitados: {sum(1 for a in unicos if a['synonyms'])}")
    if incompletos:
        print(f"{len(incompletos)} alimento(s) com macronutriente não analisado:")
        for item in incompletos:
            print(f"  - {item}")
    if descartados:
        print(f"{len(descartados)} linha(s) descartada(s):")
        for item in descartados:
            print(f"  - {item}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

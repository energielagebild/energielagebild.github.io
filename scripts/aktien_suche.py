"""Verzeichnis für die Unternehmenssuche: alle Aktien, die an Xetra oder an der Börse Frankfurt gehandelt werden, aus allen Branchen.

Quelle sind die Listen „All tradable instruments“ der Deutschen Börse. Ergebnis ist data/aktien_suche.json mit
[Kürzel bei Yahoo, Name, Land (ISIN), weitere Suchwörter]. Die Liste nennt Namen nur in Großbuchstaben und gekürzt: aus_grossschrift()
und LANG machen sie lesbar, für bekannte Firmen stehen die richtigen Namen in NAMEN.
update.py ruft lauf() höchstens einmal in der Woche auf."""
import csv, io, json, re, unicodedata

SEITE = "https://www.cashmarket.deutsche-boerse.com"
LISTEN = [("DE", "/cash-en/trading/Tradable-Instruments-Xetra/Downloads", "xetr"), ("F", "/cash-en/trading/Tradable-Instruments-Xetra/Downloads/frankfurt-downloads", "xfra")]

FORM = re.compile(r"(?i)(?:,? \(?(?:Aktiengesellschaft|AG|SE|GmbH|KGaA|Co\.?|KG|SCA|plc|Inc\.?|Incorporated|Corporation|Corp\.?|Ltd\.?|Limited|Company|S\.?A\.?|S\.p\.A\.?|SpA|N\.?V\.?|ASA|AB|A/S|Oyj|Société Européenne|Société anonyme|\(publ\)|&)\)?)+$")
# Zusätze der Börse hinter dem Namen: Aktienart, Nennwert, Stückelung
ZUSATZ = re.compile(r"(?i)\s(?:O\.\s?N\.?|INH|NAM|NA\b|VNA|VZO|VZ\b|ST\b|ON$|EO|DL|LS|SF|SK|NK|DK|YN|HD|YC|AD|CL\.?\s?[A-Z]\b|REG\.?|AKT|[A-Z]?\d*[.,/]\d|-\w{1,3}-|\().*$")
KURZ = {"AG", "SE", "SA", "NV", "AB", "ASA", "PLC", "USA", "UK", "II", "III", "IV", "ETF", "REIT", "IT", "AI", "TV", "HK", "DR", "ADR", "GDR", "BHP", "IBM", "LG", "NTT", "KDDI", "TDK"}
EXTRA = {"VOW3": "VW", "VOW": "VW", "MUV2": "Munich Re", "ABEA": "Google", "FB2A": "Facebook Instagram", "DHL": "Deutsche Post", "BMW": "BMW", "MBG": "Daimler", "HNR1": "Hannover Re", "FRA": "Flughafen Frankfurt", "UTDI": "GMX Web.de", "TKA": "Stahl", "PHI1": "Philips"}
# Kürzel (ohne Endung an Xetra) -> Name, wo die Börse abkürzt oder Umlaute fehlen
NAMEN = {
    "1YQA": "SIG Group", "2HRA": "H&R", "3330": "Rostra AGC", "37C": "CNH Industrial", "3SQ1": "AHT Syngas", "5NR": "Nanobiotix", "4SP": "Spie",
    "6RL": "Stadler Rail", "AACA": "Aalberts", "AAQ1": "aap Implantate", "ACT0": "AlzChem", "ACWN": "A.S. Création", "ACX": "bet-at-home",
    "ADI1": "Adecco", "ADJ": "Adler Group", "ADV": "Adtran Networks", "AFR0": "Air France-KLM", "AGB2": "Agrana", "AHOG": "Ahold Delhaize",
    "ASME": "ASML", "AUS": "AT&S", "AVS": "ASM International", "AXA": "AXA", "AYJ": "Valneva", "BAS": "BASF", "BC8": "Bechtle", "BEZ": "Berentzen",
    "BMW": "Bayerische Motoren Werke (BMW)", "BSI": "BE Semiconductor", "BST": "Bastei Lübbe", "BVB": "Borussia Dortmund", "BYW6": "BayWa",
    "BYW": "BayWa Namensaktie", "CEC": "Ceconomy", "CWC": "Cewe", "DAM": "Data Modul", "DB1": "Deutsche Börse", "DBAN": "Deutsche Beteiligungs AG",
    "DEQ": "Deutsche EuroShop", "DFTK": "Deutsche Forfait", "DGR": "Deutsche Grundstücksauktionen", "DKG": "Deutsche Konsum REIT",
    "DMRE": "Demire Deutsche Mittelstand Real Estate", "DQW": "ams-Osram", "DRW3": "Drägerwerk Vorzugsaktie", "DRW8": "Drägerwerk Stammaktie",
    "DTD2": "B+S Banksysteme", "DTE": "Deutsche Telekom", "DTG": "Daimler Truck", "DUE": "Dürr", "DWS": "DWS", "EBO": "Erste Group Bank",
    "EDL": "Edel", "EFF0": "Deutsche Effecten- und Wechsel-Beteiligung", "EIN": "Einhell", "ELG": "Elmos Semiconductor", "ESL": "EssilorLuxottica",
    "EUZ": "Eckert & Ziegler", "FC9": "FCR Immobilien", "FEV": "Fortec Elektronik", "FME": "Fresenius Medical Care", "FRA": "Fraport",
    "FRE": "Fresenius", "FTK": "flatexDegiro", "G1A": "GEA Group", "GOB": "Saint-Gobain", "HBH": "Hornbach", "HDD": "Heidelberger Druckmaschinen",
    "HEN": "Henkel Stammaktie", "HEN3": "Henkel Vorzugsaktie", "HFG": "HelloFresh", "HLE": "Hella", "HNL": "Hönle", "HNR1": "Hannover Rück",
    "INN1": "ING", "INS": "Instone Real Estate", "INX": "IMCD", "ITN": "Intertainment", "IUR": "KAP", "IVU": "IVU Traffic Technologies",
    "KNIA": "Kühne + Nagel", "KTA": "Knaus Tabbert", "LEG": "LEG Immobilien", "LIK": "Limes Schlosskliniken", "LOR": "L'Oréal",
    "LPK": "LPKF Laser & Electronics", "LSPN": "Lindt & Sprüngli", "M3V": "MeVis Medical Solutions", "MAK": "Maternus-Kliniken",
    "MBG": "Mercedes-Benz Group", "MBK": "Merkur Privatbank", "MLL": "Müller – Die lila Logistik", "MOH": "LVMH", "MTX": "MTU Aero Engines",
    "MUB": "Mühlbauer", "MUM": "Mensch und Maschine", "MUV2": "Münchener Rück", "MWB0": "mwb fairtrade", "NC5A": "Norcom", "NESR": "Nestlé",
    "O3P": "Österreichische Post", "O4B": "OVB Holding", "OBCK": "Ottobock", "OHB": "OHB", "OR8": "Sopra Steria", "P2H": "Partners Group",
    "P911": "Porsche AG", "PAH3": "Porsche Automobil Holding", "PBB": "Deutsche Pfandbriefbank", "PHI1": "Philips", "PSM": "ProSiebenSat.1",
    "PWO": "PWO", "QB7": "Quirin Privatbank", "RAW": "Raiffeisen Bank International", "RHK": "Rhön-Klinikum", "RITN": "Richemont", "S4M": "Vusion",
    "SAP": "SAP", "SAX": "Ströer", "SCE": "Schweizer Electronic", "SF3": "STS Group", "SFQ": "SAF-Holland", "SGE": "Société Générale",
    "SGM": "STMicroelectronics", "SHF": "SNP Schneider-Neureither", "SHL": "Siemens Healthineers", "SKB": "Koenig & Bauer", "SMHN": "Süss Microtec",
    "SMWN": "SM Wirtschaftsberatung", "SNG": "Singulus", "STO3": "Sto", "SVE": "Shareholder Value Beteiligungen", "SZU": "Südzucker",
    "TEG": "TAG Immobilien", "TGTA": "11880 Solutions", "TKMS": "TKMS", "TMV": "TeamViewer", "TPE": "PVA TePla", "TUI1": "TUI",
    "TUIA": "TUI Namensaktie", "UTDI": "United Internet", "UUU": "3U Holding", "UZAA": "Flughafen Zürich", "VAS": "Voestalpine",
    "VIB3": "Villeroy & Boch", "VIH1": "VIB Vermögen", "VVV3": "Ökoworld", "WUW": "Wüstenrot & Württembergische", "XCA": "Crédit Agricole",
    "YSN": "Secunet", "ZFIN": "Zurich Insurance", "ZX6": "DSM-Firmenich", "0UB": "UBS", "1BR1": "Unibail-Rodamco-Westfield", "58H": "Campari",
    "56S1": "Sartorius Stedim Biotech", "7U7": "OVHcloud", "9TG": "Gaztransport & Technigaz", "BIKE": "Bike24", "CGM": "Capgemini",
    "DAU0": "Dassault Aviation", "DSYA": "Dassault Systèmes", "KPN": "KPN", "PO1": "POB", "RTV": "Your Family Entertainment", "VG80": "Ascory Bank",
    "BLH.F": "Bremer Lagerhaus-Gesellschaft", "BMM.F": "Brüder Mannesmann", "FHW.F": "Fernheizwerk Neukölln",
    "HVB.F": "Üstra Hannoversche Verkehrsbetriebe", "MBH3.F": "Maschinenfabrik Berthold Hermle", "MUT.F": "Mineralbrunnen Überkingen",
    "S6P.F": "Spielvereinigung Unterhaching", "SSH.F": "Südwestdeutsche Salzwerke", "OEL.F": "ADM Hamburg", "SMB.F": "Schwälbchen Molkerei",
    "TIS0.F": "Tiscon", "SPT6.F": "Beta Systems Software", "DRE2.F": "Deutsche Real Estate", "MSH.F": "Wasgau",
}
# Firmen der festen Liste, deren Name in der Liste der Börse anders lautet
SCHON_DA = {"VVD", "SND", "ENL", "GZF", "VWSB", "ENI", "REP", "GAN", "RE21", "AOR", "UEI", "SNM", "AEU", "703", "D2MN", "1ZB", "F3A", "GZ5.F", "PKY1.F", "D9F2.F", "EDP.F", "EDW.F", "EAM.F",
            "6PG.F", "E4S.F", "4LG.F", "EN30.F", "PC6.F", "CXGH.F", "7X5.F", "BY6.F"}
# Übliche Abkürzungen der Börse
LANG = {"HLDG": "Holding", "HLDGS": "Holdings", "GRP": "Group", "GR": "Group", "INTL": "International", "INTERNAT": "International", "CORP": "Corp.", "PHARMAC": "Pharmaceuticals", "PHARM": "Pharmaceuticals",
        "THERAPEUT": "Therapeutics", "THER": "Therapeutics", "TECH": "Technologies", "TECHN": "Technologies", "TECHNOL": "Technologies", "SOFTW": "Software", "FINL": "Financial", "FIN": "Financial", "DT": "Deutsche",
        "RES": "Resources", "MNG": "Mining", "MNGMT": "Management", "MGMT": "Management", "BK": "Bank", "IMMOB": "Immobilien", "EL": "Electric", "ELEC": "Electric", "MED": "Medical", "COMM": "Communications", "COM": "Communications", "SEMICOND": "Semiconductor", "SYS": "Systems", "SYST": "Systems", "NETW": "Networks", "PROP": "Properties", "MOT": "Motor", "IND": "Industries", "INDS": "Industries", "INSUR": "Insurance", "SVCS": "Services", "SERV": "Services", "ENVIRONNE": "Environnement"}


def ohne_form(n):
    n = re.sub(r"^The ", "", re.sub(r"\s{2,}\S*$", "", n.strip()))
    return FORM.sub("", n).strip(" ,&") or n


def aus_grossschrift(n):
    """„TOYOTA MOTOR CORP.“ -> „Toyota Motor“"""
    n = re.sub(r"\s+", " ", n)
    n = re.sub(r"\s(?:S\.\s?P\.\s?A|S\.\s?A|N\.\s?V|A\.\s?G|S\.\s?E)\b\.?(?:\s.*)?$", "", n)  # S.p.A., S.A., N.V. und alles dahinter
    n = re.sub(r"[\s.]?(?:EO|DL|LS|SF|SK|NK|DK|YN|HD|HK|YC|AD|ZY|IS|KD|SD|BA|RP|RC|MN|LTD)?\s?-?\s?[,.]\d.*$", "", n)  # Nennwert
    n = re.sub(r"(?:\s|\.)CL\.?\s?([A-C])\b.*$", r" \1", n)
    n = ZUSATZ.sub("", n).strip() or n
    n = re.sub(r"\b([A-Z]+)\.(?=[A-Z ]|$)|\b(HLDGS?|GRP|INTL|BK|FINL|MNG|TECHS)\b", lambda m: LANG.get(m[1] or m[2], m[0].rstrip(".") + ("." if m[1] else "")) + " ", n)
    n = re.sub(r"\s+", " ", n).strip()
    teil = lambda t: t if t in KURZ or not t.isupper() else t[:1] + t[1:].lower()
    wort = lambda w: w if w in KURZ or not re.search(r"[AEIOUY]", w) else "".join(teil(t) for t in re.split(r"([-.+&/])", w))
    return ohne_form(" ".join(wort(w) for w in n.split(" ")))


def glatt(n):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", n.lower().replace("ß", "ss")).encode("ascii", "ignore").decode())


def liste(get, endung, seite, name):
    m = re.search(rf'/resource/blob/[^"]*{name}[^"]*allTradableInstruments\.csv', get(SEITE + seite).decode("utf-8", "replace"))
    if not m:
        raise ValueError(f"Liste {name} nicht gefunden")
    zeilen = get(SEITE + m[0], timeout=90).decode("utf-8-sig", "replace").splitlines()
    kopf = next(i for i, z in enumerate(zeilen) if "ISIN" in z and "Mnemonic" in z)
    return [r for r in csv.DictReader(io.StringIO("\n".join(zeilen[kopf:])), delimiter=";")
            if r["Instrument Type"] == "CS" and r["Instrument Status"] == "Active" and r["Mnemonic"]]


def lauf(get, eigene, pfad, stand):
    """eigene = Kürzel und Namen der festen Liste AKTIEN, sie stehen auf der Seite schon oben"""
    gesehen, roh = set(), []
    for endung, seite, name in LISTEN:
        for r in liste(get, endung, seite, name):
            if r["ISIN"] not in gesehen and not re.search(r"\bCDR", r["Instrument"]) and not (endung == "F" and re.search(r"\b(?:ADR|ADS|SDR|PRF|PFD)", r["Instrument"])):
                gesehen.add(r["ISIN"])
                roh.append((f"{r['Mnemonic']}.{endung}", r["Instrument"], r["ISIN"][:2]))
    if len(roh) < 5000:
        raise ValueError(f"nur {len(roh)} Aktien in den Listen")
    eigen = {glatt(n) for _, n in eigene} | {glatt(ohne_form(n)) for _, n in eigene}
    sym_eigen = {s for s, _ in eigene}
    aus, da = [], {}
    for sym, inst, land in roh:
        kurz = sym[:-3] if sym.endswith(".DE") else sym
        if sym in sym_eigen or kurz in SCHON_DA:
            continue
        name = NAMEN.get(kurz) or aus_grossschrift(inst)
        g = glatt(re.sub(r"(?i) (sp\.? ?)?[ag]drs?\b.*", "", name))
        if g in eigen or len(g) < 2:
            continue
        if g in da:  # dieselbe Firma mit zweiter Aktienart
            if re.search(r"\b[AG]DR", inst) or sym.endswith(".F"):
                continue
            art = lambda i: "Vorzugsaktie" if re.search(r"\bVZO?\b", i) else "Stammaktie" if re.search(r"\bVZO?\b", inst + da[g][1]) else ""
            a, b = art(da[g][1]), art(inst)
            if a and b and a != b and not name.endswith("aktie"):
                da[g][0][1] = f"{name} {a}"
                name = f"{name} {b}"
            else:
                continue
        z = [sym, name, land]
        if EXTRA.get(sym.split(".")[0]) and sym.endswith(".DE"):
            z.append(EXTRA[sym.split(".")[0]])
        aus.append(z)
        da.setdefault(g, (z, inst))
    aus.sort(key=lambda z: (not z[0].endswith(".DE"), z[0]))
    with open(pfad, "w", encoding="utf-8") as f:
        json.dump({"stand": stand, "quelle": "Deutsche Börse, handelbare Aktien an Xetra und Börse Frankfurt", "firmen": aus}, f, ensure_ascii=False, separators=(",", ":"))
    return len(aus)

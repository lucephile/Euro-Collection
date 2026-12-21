"""
Convertit un CSV de descriptions de pièces (sets Euro) en SQL.

Usage :  python descriptions_csv_to_sql.py mon_fichier.csv
Produit : import_piece_descriptions.sql  (à exécuter dans Supabase, après
          add_piece_descriptions.sql)

Colonnes attendues (en-tête obligatoire) :
  pays_slug ; serie_numero ; serie_libelle (ignorée) ; valeur ; description

  - pays_slug    : allemagne, belgique, pays-bas, saint-marin ...
  - serie_numero : 1, 2, 3 ... (1re série, 2e série ...)
  - valeur       : 1c 2c 5c 10c 20c 50c 1e 2e
                   OU plusieurs séparées par | (ex : 1c|2c|5c)
                   OU * pour les 8 valeurs de la série
  - description  : texte libre. Une description vide est ignorée.
Séparateur ; ou , détecté automatiquement. Encodage UTF-8 (avec ou sans BOM).
Une même pièce décrite deux fois : la dernière ligne l'emporte (avertissement).
"""
import csv
import io
import sys

SERIES_COUNT = {"allemagne": 1, "andorre": 1, "autriche": 1, "belgique": 4, "bulgarie": 1, "chypre": 1, "croatie": 1, "espagne": 3, "estonie": 1, "finlande": 2, "france": 2, "grece": 1, "irlande": 1, "italie": 1, "lettonie": 1, "lituanie": 1, "luxembourg": 2, "malte": 1, "monaco": 3, "pays-bas": 2, "portugal": 1, "saint-marin": 2, "slovaquie": 1, "slovenie": 1, "vatican": 6}
VALUES = ["1c", "2c", "5c", "10c", "20c", "50c", "1e", "2e"]


def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


def main(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        text = f.read()
    delim = ";" if text.split("\n", 1)[0].count(";") >= text.split("\n", 1)[0].count(",") else ","
    reader = csv.DictReader(io.StringIO(text, newline=""), delimiter=delim)
    needed = {"pays_slug", "serie_numero", "valeur", "description"}
    if not needed.issubset(set(reader.fieldnames or [])):
        sys.exit(f"En-tête invalide. Colonnes trouvées : {reader.fieldnames}. Attendues : {sorted(needed)}")

    wanted, warnings = {}, []
    for line_no, row in enumerate(reader, start=2):
        desc = " ".join((row["description"] or "").split())  # saut de ligne/espaces multiples -> 1 espace
        if not desc:
            continue
        if desc.endswith(","):
            desc = desc.rstrip(", ").rstrip()
            warnings.append(f"ligne {line_no}: virgule finale retirée de la description")
        slug = row["pays_slug"].strip().lower()
        if slug not in SERIES_COUNT:
            warnings.append(f"ligne {line_no}: pays inconnu '{slug}' (ignorée)")
            continue
        try:
            n = int(row["serie_numero"])
        except ValueError:
            warnings.append(f"ligne {line_no}: serie_numero invalide '{row['serie_numero']}' (ignorée)")
            continue
        if not 1 <= n <= SERIES_COUNT[slug]:
            warnings.append(f"ligne {line_no}: {slug} n'a que {SERIES_COUNT[slug]} série(s), pas la n°{n} (ignorée)")
            continue
        spec = row["valeur"].strip().lower()
        values = VALUES if spec == "*" else [v.strip() for v in spec.split("|")]
        for v in values:
            if v not in VALUES:
                warnings.append(f"ligne {line_no}: valeur inconnue '{v}' (ignorée)")
                continue
            key = (slug, n, v)
            if key in wanted:
                warnings.append(f"ligne {line_no}: {slug} série {n} {v} déjà décrite, remplacée")
            wanted[key] = desc

    with open("import_piece_descriptions.sql", "w", encoding="utf-8") as out:
        out.write("-- Généré par descriptions_csv_to_sql.py\n\n")
        for (slug, n, v), desc in sorted(wanted.items()):
            out.write(
                "update pieces p set description = " + sql_str(desc) + "\n"
                "from coin_series cs join countries c on c.id = cs.country_id\n"
                f"where p.series_id = cs.id and c.slug = {sql_str(slug)} "
                f"and cs.sort_order = {n - 1} and p.value = {sql_str(v)};\n"
            )
        out.write("\n-- Vérification : nombre de pièces décrites\n")
        out.write("select count(*) as pieces_decrites from pieces where description is not null;\n")

    print(f"{len(wanted)} pièce(s) décrite(s) -> import_piece_descriptions.sql")
    for w in warnings:
        print("  /!\\", w)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage : python descriptions_csv_to_sql.py fichier.csv")
    main(sys.argv[1])

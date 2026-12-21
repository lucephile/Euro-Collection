"""
Télécharge les images des 20 nouvelles pièces commémoratives (2026-2027) et
les range selon la convention du repo euro-coin-images :
    commemoratives/{annee}/{pays}-{n}.webp

Utilisation (dans le Codespace du repo euro-coin-images, à la RACINE du repo) :
  1. pip install requests
  2. python download_new_images.py
  3. git add . && git commit -m "Nouvelles images 2026-2027" && git push

NB : plusieurs pièces n'ont pas encore de visuel officiel — la source renvoie
une image générique "à venir" (identique pour toutes). Quand le vrai visuel
sera disponible, remplace simplement le fichier au même chemin sur GitHub
puis purge l'URL sur jsDelivr (comme pour les autres images).
"""
import os
import time
import requests

BASE = "https://monnaies-euros.com/images/"
AVENIR = "2euros_comme_avenir.webp"

IMAGES = [
    # 2026
    ("2026/belgique-2",    "2euros_comme_Belgique2_2026.webp"),
    ("2026/croatie-2",     "2euros_comme_Croatie2_2026.webp"),
    ("2026/irlande-2",     "2euros_comme_Irlande2_2026.webp"),
    ("2026/lettonie-1",    "2euros_comme_Lettonie_2026.webp"),
    ("2026/lituanie-2",    "2euros_comme_Lituanie2_2026.webp"),
    ("2026/portugal-2",    "2euros_comme_Portugal2_2026.webp"),
    ("2026/saint-marin-2", "2euros_comme_SaintMarin2_2026.webp"),
    ("2026/vatican-1",     AVENIR),
    ("2026/vatican-2",     AVENIR),
    # 2027
    ("2027/allemagne-2",   AVENIR),
    ("2027/autriche-1",    "2euros_comme_Autriche_Beethoven_2027.webp"),
    ("2027/bulgarie-1",    AVENIR),
    ("2027/bulgarie-2",    AVENIR),
    ("2027/estonie-1",     "2euros_comme_Estonie_Hiiumaa_2027.webp"),
    ("2027/estonie-2",     "2euros_comme_Estonie_Veterans_2027.webp"),
    ("2027/lituanie-1",    AVENIR),
    ("2027/lituanie-2",    AVENIR),
    ("2027/slovaquie-1",   AVENIR),
    ("2027/slovaquie-2",   AVENIR),
    ("2027/slovenie-1",    "2euros_comme_Slovenie_Gosnik_2027.webp"),
]

ok, failed = 0, []
for rel, src in IMAGES:
    dest = os.path.join("commemoratives", rel + ".webp")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    try:
        r = requests.get(BASE + src, timeout=20, headers={"User-Agent": "Mozilla/5.0"})
        r.raise_for_status()
        with open(dest, "wb") as f:
            f.write(r.content)
        ok += 1
    except Exception as e:
        failed.append((rel, src, str(e)))
    time.sleep(0.2)

print(f"{ok}/{len(IMAGES)} images téléchargées.")
for rel, src, err in failed:
    print(f"  ECHEC {rel} <- {src} : {err}")

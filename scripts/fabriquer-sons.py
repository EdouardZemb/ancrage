"""Fabrique les sons d'un cours (lot E1, ADR-0017), sur le poste, sans rien envoyer à un tiers.

usage : python -I scripts/fabriquer-sons.py <travail.json> <dossier de contenu> <voix.onnx>…

`travail.json` vient de `corepack pnpm contenus:sons <travail.json> --contenu <dossier>` : les sons à
fabriquer, avec le texte à dire et le nom de sa voix, et ceux à retirer. Les voix sont celles de Piper :
`de_DE-thorsten-high` (données CC0) et, pour un cours de langue, `fr_FR-siwis-medium` (données CC BY
4.0), dans sa version réentraînée fin 2026 : son `MODEL_CARD`, à garder à côté, nomme `hifi_tts_92`
(ADR-0017), `en_US-ljspeech-high` (domaine public) et, pour ouvrir un dialogue, `de_DE-kerstin-medium`
(données CC0) ou `en_US-norman-medium` (domaine public). Chacune se donne par son fichier, que nomme la voix, son
`.onnx.json` à côté. Il faut `piper-tts` (pip) et `ffmpeg`.

Un son est un MP3 mono à 24 kHz et 32 kbit/s constants, sans en-tête Xing, sans étiquette et sans
réservoir : 96 octets par trame de 24 ms, qui se mettent bout à bout sur le téléphone
(`src/domaine/ecoute/montage.ts`). Changer la voix ou un réglage demande de changer `VOIX` dans
`src/domaine/ecoute/sons.ts`.
"""

import json
import multiprocessing
import pathlib
import re
import subprocess
import sys

import numpy as np
from piper import PiperVoice, SynthesisConfig

LENTEUR = 1.1
# Un mot anglais seul se redit, de plus en plus lentement, tant qu'il dure moins que cela.
LENTEURS_D_UN_MOT_ANGLAIS = (1.5, 1.5, 2.0, 2.0, 2.5, 2.5)
DUREE_D_UN_MOT_S = 0.3
NIVEAU = 0.9
# Le silence que la voix laisse en tête et en fin est rogné : le montage pose les siens.
SEUIL = 0.01
MARGE_S = 0.05
TRAME = 96
VOIX_A_FICHE = "fr_FR-siwis-medium"
VOIX_QUI_OUVRE_EN_ANGLAIS = "en_US-norman-medium"
EN_TETE = bytes([0xFF, 0xF3, 0x44])

modeles = {}
ouvertes = {}


def preparer(chemins):
    modeles.update(chemins)


def ouvrir(nom):
    if nom in ouvertes:
        return ouvertes[nom]
    import onnxruntime

    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 1
    modele = modeles[nom]
    voix = PiperVoice.load(modele)
    voix.session = onnxruntime.InferenceSession(
        modele, sess_options=options, providers=["CPUExecutionProvider"]
    )
    ouvertes[nom] = voix
    return voix


def diction(texte, nom):
    """Ce que la voix reçoit, et ses lenteurs, de la première prise à la dernière. Les voix anglaises disent
    mal un mot seul entre deux points : celle des cartes l'avale (« for », deux dixièmes de seconde), celle
    qui ouvre un dialogue le traîne trois secondes. La virgule aide les deux."""
    if nom.startswith("en_") and re.fullmatch(r"[^\s.!?]+[.!?]", texte):
        ouvre = nom == VOIX_QUI_OUVRE_EN_ANGLAIS
        return texte[:-1] + ",", (LENTEUR,) if ouvre else LENTEURS_D_UN_MOT_ANGLAIS
    if nom == VOIX_QUI_OUVRE_EN_ANGLAIS:
        return re.sub(r"^([^\s.!?]+)[.!] ", r"\1, ", texte), (LENTEUR,)
    return texte, (LENTEUR,)


def une_prise(voix, texte, lenteur):
    """Le son d'un texte, sans le silence que la voix laisse en tête et en fin, et ses deux bouts."""
    morceaux = voix.synthesize(texte, SynthesisConfig(length_scale=lenteur))
    son = np.concatenate([morceau.audio_float_array for morceau in morceaux])
    fort = np.flatnonzero(np.abs(son) > SEUIL)
    return (son, fort[0], fort[-1]) if fort.size > 0 else (son, 0, 0)


def dire(voix, texte, lenteurs):
    cadence = voix.config.sample_rate
    duree = -1
    for lenteur in lenteurs:
        prise = une_prise(voix, texte, lenteur)
        if prise[2] - prise[1] > duree:
            son, debut, fin = prise
            duree = fin - debut
        if duree >= DUREE_D_UN_MOT_S * cadence:
            break
    if duree == 0:
        raise ValueError("son vide")
    marge = int(cadence * MARGE_S)
    son = son[max(0, debut - marge) : fin + 2 * marge]
    return son / np.abs(son).max() * NIVEAU


def en_mp3(voix, son):
    pcm = (son * 32767).astype("<i2").tobytes()
    commande = ["ffmpeg", "-v", "error", "-f", "s16le", "-ac", "1"]
    commande += ["-ar", str(voix.config.sample_rate), "-i", "-", "-ar", "24000"]
    commande += ["-c:a", "libmp3lame", "-b:a", "32k", "-reservoir", "0"]
    commande += ["-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"]
    mp3 = subprocess.run(commande, input=pcm, capture_output=True, check=True).stdout
    trames = [mp3[i : i + TRAME] for i in range(0, len(mp3), TRAME)]
    if not trames or any(len(t) != TRAME or t[:3] != EN_TETE for t in trames):
        raise ValueError("trames inattendues : le son ne se mettrait pas bout à bout")
    return mp3


def fabriquer(tache):
    chemin, texte, nom = tache
    voix = ouvrir(nom)
    mp3 = en_mp3(voix, dire(voix, *diction(texte, nom)))
    cible = pathlib.Path(chemin)
    cible.parent.mkdir(exist_ok=True)
    provisoire = cible.with_suffix(".partiel")
    provisoire.write_bytes(mp3)
    provisoire.replace(cible)
    return len(mp3)


def exiger_la_voix_libre(chemins):
    """Deux versions de la voix française ont le même nom : seule sa fiche dit la bonne (ADR-0017)."""
    if VOIX_A_FICHE not in chemins:
        return
    fiche = pathlib.Path(chemins[VOIX_A_FICHE]).with_name("MODEL_CARD")
    if not fiche.exists() or "hifi_tts_92" not in fiche.read_text(encoding="utf-8"):
        sys.exit(f"{VOIX_A_FICHE} : mettre à côté son MODEL_CARD, qui nomme hifi_tts_92 (ADR-0017)")


def main(fichier, contenu, *fichiers_de_voix):
    travail = json.loads(pathlib.Path(fichier).read_text(encoding="utf-8"))
    racine = pathlib.Path(contenu)
    if any("voix" not in t for t in travail["fabriquer"]):
        sys.exit("travail d'une version précédente, sans voix : relancer contenus:sons")
    chemins = {pathlib.Path(f).stem: f for f in fichiers_de_voix}
    absentes = {t["voix"] for t in travail["fabriquer"]} - chemins.keys()
    if absentes:
        sys.exit(f"voix à donner : {', '.join(sorted(absentes))}")
    exiger_la_voix_libre(chemins)
    taches = [(str(racine / t["son"]), t["texte"], t["voix"]) for t in travail["fabriquer"]]
    # Un travail coupé se reprend : ce qui est déjà là n'est pas refait.
    taches = [t for t in taches if not pathlib.Path(t[0]).exists()]
    octets = 0
    with multiprocessing.Pool(initializer=preparer, initargs=(chemins,)) as groupe:
        for rang, taille in enumerate(groupe.imap_unordered(fabriquer, taches), 1):
            octets += taille
            if rang % 200 == 0:
                print(f"{rang}/{len(taches)}", flush=True)
    for chemin in travail["retirer"]:
        (racine / chemin).unlink(missing_ok=True)
    print(f"{len(taches)} sons fabriqués, {octets} octets ; {len(travail['retirer'])} retirés.")


if __name__ == "__main__":
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])

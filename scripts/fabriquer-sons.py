"""Fabrique les sons d'un cours (lot E1, ADR-0017), sur le poste, sans rien envoyer à un tiers.

usage : python -I scripts/fabriquer-sons.py <travail.json> <dossier de contenu> <voix.onnx>

`travail.json` vient de `corepack pnpm contenus:sons <travail.json> --contenu <dossier>` : les sons à
fabriquer, avec le texte que la voix dit, et ceux à retirer. La voix est `de_DE-thorsten-high` de
Piper (données CC0), avec son `.onnx.json` à côté. Il faut `piper-tts` (pip) et `ffmpeg`.

Un son est un MP3 mono à 24 kHz et 32 kbit/s constants, sans en-tête Xing, sans étiquette et sans
réservoir : 96 octets par trame de 24 ms, qui se mettent bout à bout sur le téléphone
(`src/domaine/ecoute/montage.ts`). Changer la voix ou un réglage demande de changer `VOIX` dans
`src/domaine/ecoute/sons.ts`.
"""

import json
import multiprocessing
import pathlib
import subprocess
import sys

import numpy as np
from piper import PiperVoice, SynthesisConfig

LENTEUR = 1.1
NIVEAU = 0.9
# Le silence que la voix laisse en tête et en fin est rogné : le montage pose les siens.
SEUIL = 0.01
MARGE_S = 0.05
TRAME = 96
EN_TETE = bytes([0xFF, 0xF3, 0x44])

voix = None


def ouvrir(modele):
    global voix
    import onnxruntime

    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 1
    voix = PiperVoice.load(modele)
    voix.session = onnxruntime.InferenceSession(
        modele, sess_options=options, providers=["CPUExecutionProvider"]
    )


def dire(texte):
    morceaux = voix.synthesize(texte, SynthesisConfig(length_scale=LENTEUR))
    son = np.concatenate([morceau.audio_float_array for morceau in morceaux])
    fort = np.flatnonzero(np.abs(son) > SEUIL)
    if fort.size == 0:
        raise ValueError("son vide")
    marge = int(voix.config.sample_rate * MARGE_S)
    son = son[max(0, fort[0] - marge) : fort[-1] + 2 * marge]
    return son / np.abs(son).max() * NIVEAU


def en_mp3(son):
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
    chemin, texte = tache
    mp3 = en_mp3(dire(texte))
    cible = pathlib.Path(chemin)
    cible.parent.mkdir(exist_ok=True)
    provisoire = cible.with_suffix(".partiel")
    provisoire.write_bytes(mp3)
    provisoire.replace(cible)
    return len(mp3)


def main(fichier, contenu, modele):
    travail = json.loads(pathlib.Path(fichier).read_text(encoding="utf-8"))
    racine = pathlib.Path(contenu)
    taches = [(str(racine / t["son"]), t["texte"]) for t in travail["fabriquer"]]
    # Un travail coupé se reprend : ce qui est déjà là n'est pas refait.
    taches = [t for t in taches if not pathlib.Path(t[0]).exists()]
    octets = 0
    with multiprocessing.Pool(initializer=ouvrir, initargs=(modele,)) as groupe:
        for rang, taille in enumerate(groupe.imap_unordered(fabriquer, taches), 1):
            octets += taille
            if rang % 200 == 0:
                print(f"{rang}/{len(taches)}", flush=True)
    for chemin in travail["retirer"]:
        (racine / chemin).unlink(missing_ok=True)
    print(f"{len(taches)} sons fabriqués, {octets} octets ; {len(travail['retirer'])} retirés.")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])

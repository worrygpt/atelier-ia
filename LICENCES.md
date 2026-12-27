# Fichiers tiers de l'appli

| Fichier | Origine | Licence |
|---|---|---|
| Os 3D (`os-main`, `os-corps`), présents dans l'historique du dépôt, plus utilisés par la page | BodyParts3D, © The Database Center for Life Science. Modifié : os allégés, lissés, recentrés et regroupés | CC BY-SA 2.1 Japan |
| Émotions (`emotions`) | EmotiEffLib `enet_b0_8_va_mtl` (`sb-ai-lab/EmotiEffLib`), poids convertis en demi-précision | Apache-2.0 (code et modèles du dépôt) |
| Mains, visage, corps (`mp-*`) et bibliothèque `mediapipe` | Google MediaPipe Tasks Vision 0.10.14 | Apache-2.0 |
| `ort`, `ort-gpu`, `moteur` | npm `onnxruntime-web` 1.17.3 et 1.23.2 | MIT |
| Objets (`objets-*`) | D-FINE-S (Peterande/D-FINE), conversion `onnx-community/dfine_s_obj2coco-ONNX`, deux opérations remplacées par leur équivalent, poids en demi-précision | Apache-2.0 |
| Deuxième avis (`avis*`) | TinyCLIP ViT-8M-16 (Microsoft), conversion `onnx-community`, partie image seule, compressée | MIT |
| Inter | npm `@fontsource-variable/inter` | SIL OFL 1.1 |

Filtre anti-tremblement : méthode « One Euro » (Casiez, Roussel, Vogel, 2012), réécrite ici.

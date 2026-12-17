# Wave Assistant's voices

Windows only comes with two or three speaking voices, and they sound alike. So Wave Assistant has its own:
nine real, different voices you can listen to and pick in **Settings → Wave Assistant → Wave's voices**
(computer app 1.6.9 and newer).

How it works:

- `voices.txt` lists the voices. The workflow **Wave Assistant voices** (`.github/workflows/voices.yml`) puts each
  voice file, plus the small speech engine, on this repository's Releases page under the tag **`voices`**.
  It runs by itself when `voices.txt` or the workflow changes, and can be run by hand from the Actions tab.
- The computer app fetches a voice from there when you press **Get** (about 63 MB a voice; the speech engine,
  about 30 MB, comes with the first one), keeps it in Wave's data folder and then needs no internet for it.
- The speaking itself happens inside Wave, in a background thread. Nothing you say or play is sent anywhere.
- `samples/` holds a three-second recording of every voice (made with the same engine), so a voice can be heard
  before it is fetched.

## Where the voices come from

They are voices of the open-source [Piper](https://github.com/rhasspy/piper) project (MIT licence), taken from the
[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) copies of the Piper voice files.

| In Wave | Piper voice | Licence of the recordings it was made from |
|---|---|---|
| Kristin | `en_US-kristin-medium` | public domain (LibriVox) |
| Linda | `en_US-ljspeech-medium` | public domain (LJ Speech) |
| Cori | `en_GB-cori-medium` | public domain (LibriVox) |
| Alba | `en_GB-alba-medium` | CC BY 4.0 — CSTR, University of Edinburgh (datashare.ed.ac.uk/handle/10283/3270) |
| Joe | `en_US-joe-medium` | CC0 (NabuCasa voice datasets) |
| John | `en_US-john-medium` | public domain (LibriVox) |
| Bryce | `en_US-bryce-medium` | public domain |
| Norman | `en_US-norman-medium` | public domain (LibriVox) |
| Nathan | `en_GB-northern_english_male-medium` | CC BY-SA 4.0 (openslr.org/83) |

Each voice's own `MODEL_CARD` is published next to it on the release.

## The speech engine

- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.18.0 — MIT licence (`ort.wasm.min.js`, `ort-wasm-simd.wasm`)
- [piper-phonemize](https://github.com/rhasspy/piper-phonemize) built for the web by
  [diffusion-studio/piper-wasm](https://github.com/diffusion-studio/piper-wasm) 1.0.0 — MIT licence. It contains
  [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0), which turns text into speech sounds
  (`piper_phonemize.js`, `.wasm`, `.data`). The source code of all of these is at the links above.

Both are taken unchanged from their npm packages by the workflow.

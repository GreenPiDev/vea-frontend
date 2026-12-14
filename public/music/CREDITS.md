# Sergi fon müziği

Tüm kayıtlar Wikimedia Commons'taki Musopen kayıtlarıdır; lisansları CC0 / kamu malı (public domain).
Ses seviyesi eşitlenip (`loudnorm I=-20`) 128 kbps MP3'e dönüştürüldü (Safari/iOS Ogg Vorbis çalmıyor).

| Dosya | Eser | Kaynak | Lisans |
|---|---|---|---|
| `chopin-nocturne-op9-no2.mp3` | Chopin — Nocturne Op. 9 No. 2 (Peter Johnston) | https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_No._2_in_E_Flat_Major,_Op._9.ogg | CC0 |
| `bach-goldberg-aria.mp3` | J. S. Bach — Goldberg Variations, Aria (Musopen) | https://commons.wikimedia.org/wiki/File:Bach,_Goldberg_Variations,_Aria_(Musopen_version).ogg | CC0 |
| `schumann-traumerei.mp3` | Schumann — Kinderszenen Op. 15, VII. Träumerei | https://commons.wikimedia.org/wiki/File:Robert_Schumann_-_scenes_from_childhood,_op._15_-_vii._dreaming.ogg | Public domain |
| `beethoven-pathetique-adagio.mp3` | Beethoven — Sonata No. 8 "Pathétique", II. Adagio cantabile | https://commons.wikimedia.org/wiki/File:Beethoven,_Sonata_No._8_in_C_Minor_Pathetique,_Op._13_-_II._Adagio_cantabile.ogg | CC0 |

Yeni parça eklerken: lisansı CC0/kamu malı olduğunu doğrula, aynı ffmpeg ayarlarıyla dönüştür, bu tabloya ve
`src/lib/ambientMusic.ts`'teki `AMBIENT_TRACKS` listesine ekle.

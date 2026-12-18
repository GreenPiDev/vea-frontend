# Premium Salonlar Planı

Hedef: 2026-12-18'de kullanıcının gönderdiği dört referanstaki mimariyi ve ışığı, gezilebilir sahnede, telefon ve
bilgisayarı yormadan kurabilmek. Blender yok: bütün geometri kodla üretilir, küratör panelden ayarlar.

**Kullanım:** "`sergi-premium-salonlar.md` Adım N'i uygula." Adımlar sırayla yapılır. Her görsel adımın sonunda
kullanıcı ekranda bakıp onaylar. Durum (2026-12-18): **Adım 0-6b onaylandı.** `/dev/rooms/isiklik` için
kullanıcı "komple kusursuz" dedi: ayarları referanstır, hazır salona birebir taşınır, sorulmadan değiştirilmez.
**Adım 8 yazıldı, panelde onay bekliyor** (`/dashboard/organization/exhibition-templates/new`). Canlıya çıkarken önce
vea-api, sonra vea-frontend yayınlanmalı. **Adım 9 onaylandı; terasa çıkış (açık sürgülü kapı) eklendi, onay bekliyor**
(`/dev/rooms/cephe`, panelde "Cam Cephe" hazır salonu). Kalan: Adım 7 (sıçrayan ışık, isteğe bağlı). Kullanıcı kararları: siyah, tavana bitişik ray
(beyaz ve sarkıt beğenilmedi); güneş kısık; buzlu camdan da yumuşak kafes gölgesi düşer. FPS sorunsuz (Adım 5 öncesi).

Bilinen eksikler: doğrudan güneş kuyu duvarına vurmuyor. Serbest duvarlar mobilya ve tablolardaki (canlı) ışığı
gölgelemiyor, yalnızca zemin/duvar/tavanı; güneşi ise her yerde kesiyor. Serbest duvarın eserleri raydan değil,
kendi tablo lambasından aydınlanır (kullanıcı kararı). **Hiçbir duvar pürüzsüz yapılmaz** (kullanıcı kararı). GLSL gün ışığı CPU formülünün 1/2π'si (`windowEdge`, windowLight.ts);
görünüm buna göre onaylandığı için düzeltilmedi.

## Referanslar

- **A: Işıklık Salon.** Koyu panelli beton duvar, kavisli kademeli tavan, buzlu kareli cam tavan, siyah ray
  spotları, kalın siyah kenarlı tuvaller, ortada siyah mermer/meşe platform, açık meşe parke.
- **B: Eğik Cephe.** Boydan boya eğik cam cephe, çelik kolonlar, eğik beton perde, teras ve dağ manzarası,
  antrasit duvar, panjurlu çatı ışıklığı, alçak güneş.
- **C: Lacivert Salon.** Lacivert duvar, derin beyaz kuyulu üçgen kafes çatı, zeminde kafes gölgesi, çelik
  çerçeveli beyaz serbest duvarlar, ahşap banklar.
- **D: Beyaz Müze.** C'nin kırık beyaz hali: duvarlarda ince koyu derzler, koyu süpürgelik, sarkıt raylı spotlar.

## Değişmez kurallar

- `sergi-gercekcilestirme.md` ve `CLAUDE.md` kuralları geçerli: sis, SSAO, gölge haritası ve kaynağı görünmeyen
  ışık yok. three.js ışığı eklenmez.
- Ağır hesap oda açılırken **bir kez** yapılıp dokuya yazılır. Kare başına yeni döngü eklenmez.
- Yeni alanlar opsiyonel. Alan yoksa oda bugünkü haliyle aynı görünür ve yeni shader kodu derlenmez.
- Saf hesaplar test edilir. Yalnızca göz ayarı olan değişikliklere test yazılmaz.
- Tarayıcı testi kullanıcıya sorulmadan başlatılmaz.

### Performans bütçesi (hedef; ölçülmüş değer değil)

| Ölçü | Sınır |
|---|---|
| Masaüstü | 60 FPS |
| Telefon | Aynı boyuttaki mevcut odadan yavaş olmamalı |
| Ek çizim çağrısı | Tavan ≤ 4, ray spotları ≤ 3, serbest duvarlar: duvar başına 1 + çerçevelere toplam 1 |
| Yeni indirme | Salon başına ≤ 1,5 MB |
| Hareketsiz ziyaretçi | Bugünkü gibi yeni kare çizilmez |

Adım 1'den önce mevcut bir odanın FPS'i ve çizim çağrısı kaydedilir; her adım onunla karşılaştırılır.

## Adım 0: Geliştirme önizlemesi

Panel hazır olmadan sonucu görmek için yalnızca `import.meta.env.DEV` altında açılan `/dev/rooms/:id`. A, C, D
odalarının verisi ayrı bir modülde durur, production paketine girmez. `__fixtures__` import edilmez.

Adresler: `/dev/rooms/isiklik` (A), `/dev/rooms/lacivert` (C), `/dev/rooms/beyaz` (D). Veri `src/dev/devRooms.ts`.

## Adım 1: Yükseltilmiş tavan ve ışıklık geometrisi

- Yeni saf modül `skylight.ts`: oda ölçüsü + ayar → `RoomLayout.skylight`.
- **`wallHeight` kenar bandının (alçak tavanın) yüksekliği olarak kalır**, orta bölüm onun üstüne yükselir. Eser,
  etiket, çarpışma ve yürüme hesapları böylece değişmez.
- Ayarlar: kenar bandı genişliği, yükselme, geçiş (`cove` kavisli / `well` dik kuyu), cam (`frosted` / `sky`),
  kafes (`grid` / `triangle` / `louver`), aralık ve renk.
- Tavan düzlemi ortası delik bir banda dönüşür. Kavis `profileSweep.ts` ile süpürülür; kafes tek geometride birleşir.
- `frosted`: ışıksız, hafif mavimsi yüzey, panorama indirmez. `sky`: mevcut pencere camı ve panorama.
- Tavan lambaları ışıklığın içine düşemez. `RoomEnvironment.tsx`'e ışıklık yansıması eklenir.

## Adım 2: Işıklıktan yumuşak ışık

- `windowLight.ts`'in çokgen ışık formülü yatay yüzeyde de geçerli. Işıklık bir alan ışığı olur.
- Kenar bandının gölgesi için oda içini aydınlatan yayıcı, camın kendisi değil **bandın hizasındaki açıklık** alınır.
  Duvarın üstü loş, aşağısı aydınlık olur. Kavis/kuyu yüzeyi ışığı doğrudan camdan alır.
- Günışığı atlası bugün yalnızca pencereli odada kuruluyor (`GalleryRoom.tsx`); koşul "pencere veya ışıklık" olur.
- Ayarlar `sceneLighting.ts`'te. Eser, çevresindeki duvardan belirgin parlak kalmalı.

**→ Kullanıcı kontrolü: A'nın tavanı.**

## Adım 3: Kafes gölgeli güneş

- `sunLight.ts` açıklığı dikey kabul ediyor (`h.y / height`). İkinci eksen normal ve `uAxis`'ten türetilerek
  yatay ışıklık da desteklenir; mevcut pencerelerin sonucu testle sabit tutulur.
- Maske gerçek kafes geometrisinden üretilir, gölge ile görünen kafes hep aynı olur.
- Işın ayrıca band hizasındaki açıklıktan geçmeli, yoksa kuyu duvarı güneşi kesmez.
- 256² maske büyük ışıklıkta ince çıtayı kaçırabilir; gerekirse ışıklığa birden çok atlas karesi verilir.
- C/D için yüksek güneşli bir panorama gerekir. Mevcutların güneş açısı yetmezse Poly Haven'dan CC0 olanı eklenir.

## Adım 4: Ray spotları

- Şablon seçimi `artworkLighting`: `pictureLamp` (bugünkü, varsayılan) / `track` (tavana bitişik) /
  `pendantTrack` (sarkıt). Renk: siyah / beyaz.
- Ray eser asılı duvarlara paralel gider, her esere bir spot düşer. Gövdeler `StaticInstances` ile çizilir.
- `pictureLight.ts` ışığı eser düzleminde tasarlanan pencereye göre hesaplıyor; lamba konumu değişince eser üstündeki
  ışık korunur. Ray için eserin üstünde görünen yumuşak hale ayrıca tasarlanır.
- Uzak lambanın etki kutusu büyür: esere düşen komşu lamba sayısı (bugün en çok bir komşu) ve bake atlası boyutu
  kontrol edilir.

**→ Kullanıcı kontrolü: A ve D'nin ışığı.**

## Adım 5: Serbest duvarlar

- `roomShape.partitions[]`: konum, yön (X/Z), uzunluk, yükseklik, kalınlık, yüzey rengi, çelik kenar.
- `galleryLayout.ts`'te duvar ve çarpışma kutusu olur; rota planlayıcı etrafından dolaşır.
- İki yüze de eser asılır: `partition:<id>@a` / `@b`. `positionData.wallRunId` serbest metin olduğundan eser
  tarafında backend değişikliği beklenmiyor.
- Işık: güneş için `sunOccluders.ts` kutusu olur (masaüstü 16, telefon 8 yuva; duvarlar mobilyadan önce gelir).
  Lamba ve ışıklık için görünürlük testi **yalnızca bake shader'ına** eklenir, kare başına maliyeti olmaz.
- Üzerinde eser olan duvar silinemez veya küçültülemez; `lockedShapeViolated` genişletilir.

**→ Kullanıcı kontrolü: C.**

## Adım 6: Malzeme ve detaylar

- **Duvar derzi:** panel genişliği, derz kalınlığı ve rengi; duvar shader'ında çizilir, doku indirmez. Uzakta
  titrememesi için piksel ayak izine göre yumuşar.
- **Koyu beton:** mevcut `Concrete033`'e renk çarpanı. Bugün doku seçilince renk yok sayılıyor; açık bir "dokuyu
  renklendir" ayarı eklenir, eski şablonlar etkilenmez.
- **Tuval:** kenar rengi (ham / siyah) ve kalınlık (3 / 8 cm). Gölge, ışık ve seçim hesabı kalınlığı tek yerden okur.
- **Süpürgelik rengi:** otomatik veya seçilen renk.
- **Platform ve kavisli ahşap bank:** kodla üretilir, boyutu ayarlanır; çarpışma ve temas gölgesi mevcut mobilya
  sisteminden gelir. Siyah mermer için bir CC0 doku eklenir.

## Adım 6b: Işıklık tavanının dokusu (kullanıcı notu, 2026-12-18 — yapıldı, onay bekliyor)

Yükseltilmiş tavan (kuyu/kavis yüzeyleri ve kafes kirişleri) dokusuz, dümdüz görünüyor. Bu yüzeyler ışığı köşe
renklerinde taşıyan tek bir mesh (`skylightGeometry.ts`); alçak bandın sıva taraması onlara da verilecek, kirişlere de
hafif bir yüzey değişimi. Aynı turda: alçak bant, hemen yanındaki kuyuya göre fazla koyu ve kahverengi duruyor.

## Adım 7: Sıçrayan ışık

Referansların sıcaklığı büyük ölçüde zeminden duvarlara dönen ışıktan geliyor; bizde duvar ve zemin bunu almıyor.
Oda açılırken yüzeyler kaba parçalara bölünür, tek sıçrama hesaplanıp mevcut atlasa eklenir. Kare başına maliyet yok.
Yalnızca ışıklıklı odalarda açılır. Adım 6'dan sonra, yüzey renkleri kesinleşince yapılır. Etkisi yetersizse bırakılır.

## Adım 8: Panel, backend ve hazır salonlar

- `vea-api` `RectangleRoomShapeDto`: `skylight`, `artworkLighting`, `partitions`, `wallPanels`, tuval ve süpürgelik
  ayarları. `roomShape` JSON olduğundan migration beklenmiyor. Sınırlar iki repoda elle senkron tutulur.
- `ExhibitionTemplateForm.tsx`: "Tavan ve ışıklık", "Eser aydınlatması", "Serbest duvarlar" bölümleri. Krokide
  ışıklık ve serbest duvarlar görünür. Metinler aynı anda `tr` ve `en`.
- **Hazır salon galerisi:** Işıklık / Lacivert / Beyaz Müze. Tek tıkla formu doldurur, sonra her şey düzenlenebilir.

**→ A, C ve D burada küratörün kullanımına açılır.**

## Adım 9: Eğik cam cephe (B)

En zor parça; diğerlerinden bağımsız, en sona bırakıldı. Bir duvarın tamamını kaplayan yeni cephe tipi: eğik cam,
çelik kolonlar, cam tutucular, beton perde, zemin ızgarası. Pencere sistemi duvarı dik varsaydığı için cam, ışık,
güneş maskesi ve çarpışma eğimli düzleme genişletilir. Cepheye eser asılmaz. Teras balkon sistemini kullanır; dağ
manzarası için CC0 panorama gerekir. Panjurlu çatı Adım 1'deki `louver` kafesidir.

## İlk sürümün dışında

- Çizilen (L vb.) odalarda ve asma katlı odalarda ışıklık.
- D'deki gibi kapıdan ikinci bir odaya geçiş: çok odalı sergi ayrı bir iş.
- React Native uygulaması (kullanıcı kararı, 2026-12-18). Telefon tarayıcısı kapsamda.

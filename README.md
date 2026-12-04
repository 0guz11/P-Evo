# P-Evo

**P-Evo** (Personal Evolution) kişisel gelişim için bir Windows masaüstü uygulaması. Günlük alışkanlıklarını takip edersin, her güne birkaç cümle yazarsın, konu konu notlar tutarsın ve ilerlemeni grafiklerle görürsün. Veriler tamamen kendi bilgisayarında durur, internet bağlantısı gerekmez.

![Bugün ekranı](docs/bugun.png)

## Özellikler

- **Bugün:** Alışkanlıklar sabah, gün içi ve akşam diye gruplanır. Bir alışkanlık "yaptım / yapmadım" tikiyle ya da sayıyla (sayfa, dakika gibi) kaydedilir. Seriler, enerji ve ruh hali puanları ve o günün yazısı da bu ekranda. Takvimden ya da oklarla geçmiş günlere gidilebilir.
- **Alanlar:** Beden, Zihin, Düzen, Finans gibi geliştirmek istediğin alanlar. Her alanın hedefi ve alışkanlıkları burada.
- **İlerleme:** Son 24 haftanın günlük ısı haritası, haftalık tablo, alanların dengesi ve tamamlama oranları.
- **Kütüphane:** Konu → Kategori → Not yapısında notlar. Başlık, kalın yazı, madde ve tik atılabilir yapılacaklar. Resimler ve videolar yazının arasına, imlecin olduğu yere eklenir; her birinin kendi açıklaması ve boyutu (küçük / orta / tam) olur. Geniş görünümle not tüm ekranı kaplar. Resimler yakınlaştırılabilir, sürüklenebilir ve tam ekran açılabilir.
- **Haftalık değerlendirme:** Haftanın sonunda üç kısa soru ve gelecek haftanın odak alanı. Tüm haftalar arşivde saklanır.
- **Açık ve koyu tema**, tik atınca küçük animasyonlar, gün tamamlanınca konfeti.

![Kütüphane (koyu tema)](docs/kutuphane.png)

## İndirme

Hazır programı [Releases](../../releases) sayfasından indir. Zip'in içindeki tek **P-Evo.exe** dosyasına çift tıklaman yeterli, kurulum gerekmez.

> Program imzasız olduğu için Windows ilk açılışta "Windows bilgisayarınızı korudu" uyarısı gösterebilir. **Ek bilgi → Yine de çalıştır** ile açılır.

## Veriler nerede?

Tüm veriler **Belgeler\P-Evo** klasöründe tutulur:

| Dosya / klasör | İçerik |
| --- | --- |
| `p-evo-veriler.json` | Tüm kayıtlar (alışkanlıklar, günler, notlar, değerlendirmeler) |
| `gunluk.md` | Günlük yazıları ve haftalık değerlendirmeler, okunabilir metin olarak |
| `kutuphane.md` | Kütüphane notları, okunabilir metin olarak |
| `resimler\` | Notlara eklenen resimler |
| `videolar\` | Notlara eklenen videolar (mp4, webm, mov) |
| `yedekler\` | Her gün otomatik alınan yedekler (son 30 gün) |

Her değişiklik anında kaydedilir. Başka bir bilgisayara geçerken **Belgeler\P-Evo** klasörünü kopyalaman yeterli. Bu depoda kişisel veri bulunmaz, sadece programın kaynak kodu var.

## Kaynak koddan çalıştırma

Gerekenler: [Node.js](https://nodejs.org) 20 veya üstü.

```bash
git clone https://github.com/0guz11/P-Evo.git
cd P-Evo
npm install
npm start
```

## Exe olarak derleme

Windows'ta:

```bash
npm install
npm run dist
```

Tek dosyalık program `dist\P-Evo.exe` olarak oluşur. Derleme [electron-builder](https://www.electron.build) ile yapılır, ayarlar `package.json` içindeki `build` bölümünde.

## Proje yapısı

```
app/
  index.html     Arayüzün tamamı (HTML, CSS ve JavaScript tek dosyada)
  main.js        Electron ana süreci: pencere, dosya kaydı, yedekler, resimler
  preload.js     Arayüz ile ana süreç arasındaki güvenli köprü
  fonts/         Inter ve Space Grotesk yazı tipleri (SIL Open Font License)
  icon.png       Pencere simgesi
build/
  icon.ico       Exe simgesi
docs/            README ekran görüntüleri
package.json     Bağımlılıklar, komutlar ve derleme ayarları
```

## Teknik notlar

- [Electron](https://www.electronjs.org) 33 üzerinde çalışır. Arayüz framework kullanmadan, sade HTML, CSS ve JavaScript ile yazıldı.
- Arayüz `contextIsolation` ve `sandbox` açık şekilde çalışır. Dosya işlemleri sadece `preload.js` üzerinden ana süreçte yapılır.
- Veriler önce geçici dosyaya yazılıp sonra yerine taşınır, böylece yazma sırasında oluşabilecek bozulmaların önüne geçilir. Ana dosya okunamazsa en son sağlam yedek otomatik yüklenir.
- Resimler `pevo-img://`, videolar `pevo-vid://` adlı özel protokollerle, sadece kendi klasörlerinden yüklenir. Büyük resimler otomatik küçültülür; videolar olduğu gibi kopyalanır ve ileri sarma için parça parça (range) okunur.

## Yazı tipleri

Inter ve Space Grotesk yazı tipleri [SIL Open Font License 1.1](https://openfontlicense.org) ile dağıtılır. Lisans metinleri `app/fonts` klasöründe.

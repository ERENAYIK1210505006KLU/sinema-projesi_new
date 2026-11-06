# Sinema Bilet Otomasyonu

Küçük bir sinemanın film, salon, seans ve bilet satış işlemlerini yöneten web uygulaması. Bilet satışının yanında büfe ürünlerinin satışı, lobideki ziyaretçi ekranı ve basit bir ön muhasebe (gider kaydı, gelir–gider özeti) de bulunur.

- **Backend:** C# / ASP.NET Core Web API (.NET 8), Entity Framework Core (Code First), SQLite
- **Frontend:** HTML, CSS ve saf JavaScript (fetch API), framework yok
- **Giriş:** Şifreler BCrypt ile hash'lenir; oturum, HttpOnly çerez ile tutulur

## Gereksinimler

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- Bir tarayıcı (Chrome, Safari, Edge…)

Ayrıca veritabanı kurmanız gerekmez: SQLite dosyası (`backend/sinema.db`) ilk çalıştırmada otomatik oluşur.

## Çalıştırma

```bash
cd backend
dotnet run
```

Ardından tarayıcıda **http://localhost:5280** adresini açın. Backend, `frontend` klasöründeki sayfaları da kendisi sunar, ayrı bir sunucu gerekmez.

### Giriş bilgileri

Görevli hesabının bilgileri iki yerden okunur:

| Bilgi | Nerede | Depoya girer mi? |
|---|---|---|
| Kullanıcı adı, ad soyad | `backend/appsettings.json` → `SeedUser` | Evet |
| Şifre | .NET **User Secrets** → `SeedUser:Password` | **Hayır** (bilgisayarınızda, proje klasörünün dışında saklanır) |

Projeyi ilk kez çalıştırmadan önce şifreyi bir kez tanımlayın:

```bash
cd backend
dotnet user-secrets set "SeedUser:Password" "kendi-şifreniz"
```

Şifre tanımlanmamışsa uygulama açılmaz ve ne yapılması gerektiğini söyleyen bir hata verir. Şifreyi değiştirmek için aynı komutu yeni şifreyle çalıştırıp uygulamayı yeniden başlatmanız yeterlidir. Uygulama her açılışta hesabı bu bilgilere göre günceller. Hesabın Id'si değişmediği için daha önce satılan biletler aynı görevliye bağlı kalır.

### İlk çalıştırmada olanlar

1. Bekleyen migration'lar uygulanır, veritabanı yoksa oluşturulur.
2. Görevli hesabı eklenir (veya güncellenir).
3. Film türleri eklenir.
4. Veritabanı boşsa örnek veri eklenir: 3 film, 2 salon, 5 seans (yarından itibaren).

## Swagger ile API testi

**http://localhost:5280/swagger** adresini açın.

Ziyaretçi programı (`/api/visitor/program`) dışındaki bütün uç noktalar giriş gerektirir. Önce `POST /api/auth/login` isteğini görevli hesabının bilgileriyle çalıştırın:

```json
{ "username": "kullanıcı adı", "password": "şifre" }
```

Tarayıcı oturum çerezini saklar. Bundan sonra diğer istekler Swagger'dan çalışır.

## Klasör yapısı

```
backend/
  Controllers/   API uç noktaları (Auth, Movies, Genres, Halls, Sessions, Tickets, Reports,
                 Products, ProductSales, Expenses, Accounting, Visitor) ve DateRange yardımcısı
  Models/        Veritabanı tabloları (Movie, Genre, Hall, Session, Ticket, User,
                 Product, ProductSale, Expense) ve ExpenseCategories (sabit gider kategorileri)
  DTOs/          İstek ve cevap modelleri (doğrulama kuralları burada)
  Data/          AppDbContext (ilişkiler, benzersiz indeksler) ve DbInitializer (seed)
  Migrations/    EF Core migration dosyaları
frontend/
  api.js         Backend'e giden bütün istekler
  auth.js        Oturum kontrolü ve yan menü
  format.js      Tarih, para, koltuk ve afiş yardımcıları
  style.css      Bütün sayfaların stilleri
  fonts/         Yerel yazı tipleri (internet olmadan da çalışır)
  *.html/*.js    Sayfalar (aşağıdaki tabloya bakınız)
```

## Sayfalar

| Sayfa | İçerik |
|---|---|
| `login.html` | Giriş; giriş yapmadan ziyaretçi ekranına bağlantı |
| `index.html` | Bugünün seansları ve "Bilet Al" |
| `movies.html` | Film ekle, düzenle, sil; afiş (adres veya dosya), yeni tür ekleme |
| `halls.html` | Salon ekle ve listele, koltuk planı önizlemesi |
| `sessions.html` | Seans ekle, tarihe göre filtrele, sil |
| `ticket.html` | Sinema düzeninde koltuk seçip bilet satma |
| `success.html` | İşlem tamamlandı: bilet bilgileri, yazdır |
| `tickets.html` | Satılan biletler ve iptal |
| `products.html` | Büfe ürünleri (mısır, içecek…): ekle, düzenle, sil, stok durumu, hızlı satış, bugünkü satışlar |
| `report.html` | Günlük rapor: bilet ve ürün cirosu, film ve ürün bazında döküm |
| `accounting.html` | Muhasebe: tarih aralığında gelir, gider, net kâr/zarar; gider ekle, düzenle, sil; kategori dağılımı; günlük özet |
| `visitor.html` | Ziyaretçi (lobi) ekranı: **giriş gerektirmez**; bugünün kalan seansları, fiyat ve boş koltuk sayısı; her dakika yenilenir |

## API uç noktaları

| Metot | Adres | Açıklama |
|---|---|---|
| POST | `/api/auth/login` | Giriş |
| GET | `/api/auth/me` | Oturumdaki kullanıcı |
| POST | `/api/auth/logout` | Çıkış |
| GET, POST | `/api/genres` | Film türleri, yeni tür ekle |
| GET, POST | `/api/movies` | Filmleri listele, film ekle |
| GET, PUT, DELETE | `/api/movies/{id}` | Tek film, güncelle, sil |
| POST | `/api/movies/{id}/poster` | Afiş dosyası yükle |
| GET, POST | `/api/halls` | Salonları listele, salon ekle |
| GET | `/api/sessions?date=2026-11-01` | Seanslar (tarih isteğe bağlı) |
| POST | `/api/sessions` | Seans ekle |
| GET, DELETE | `/api/sessions/{id}` | Tek seans, sil |
| GET | `/api/sessions/{id}/seats` | Koltuklar ve dolu/boş durumu |
| GET, POST | `/api/tickets` | Biletleri listele, bilet sat |
| GET, DELETE | `/api/tickets/{id}` | Tek bilet, iptal |
| GET, POST | `/api/products` | Ürünleri listele, ürün ekle |
| GET, PUT, DELETE | `/api/products/{id}` | Tek ürün, güncelle, sil |
| GET, POST | `/api/product-sales?date=2026-11-03` | Günün ürün satışları, ürün sat |
| DELETE | `/api/product-sales/{id}` | Ürün satışını iptal et (stok geri eklenir) |
| GET | `/api/reports/daily?date=2026-11-01` | Günlük rapor: bilet ve ürün satışları, ciro |
| GET, POST | `/api/expenses?from=2026-11-01&to=2026-11-30` | Aralıktaki giderler, gider ekle |
| GET | `/api/expenses/categories` | İzin verilen gider kategorileri |
| GET, PUT, DELETE | `/api/expenses/{id}` | Tek gider, güncelle, sil |
| GET | `/api/accounting/summary?from=2026-11-01&to=2026-11-30` | Gelir, gider, net kâr, kâr marjı, kategori ve gün bazında döküm |
| GET | `/api/visitor/program?date=2026-11-05` | Ziyaretçi ekranı programı (**giriş gerektirmez**, tarih isteğe bağlı) |

`from` ve `to` verilmezse içinde bulunulan ay kullanılır.

## İş kuralları

Bütün kurallar backend'de kontrol edilir. Kural bozulursa API, açıklayıcı bir mesajla `400 Bad Request` döner.

**Bilet ve seans**

1. Aynı seansta aynı koltuk ikinci kez satılamaz. Bunu hem kod hem de veritabanındaki benzersiz indeks engeller.
2. Koltuk, salonun sıra ve koltuk sayısı sınırları içinde olmalıdır.
3. Geçmiş veya başlamış bir seansa bilet satılamaz.
4. Aynı salonda süreleri çakışan iki seans oluşturulamaz. Film süresi değiştirilirken de bu kontrol yapılır.
5. Bileti satılmış bir seans silinemez.
6. Seansı olan bir film silinemez.
7. Film, salon ve müşteri adı boş olamaz. Fiyat ve süre 0'dan büyük olmalıdır.
8. Biletin fiyatı satış anında saklanır; seans fiyatı sonradan değişse de rapor doğru kalır.

**Ürünler**

9. Aynı isimde iki ürün olamaz.
10. Stoktan fazla ürün satılamaz; satışta stok düşer, iptalde geri eklenir (tek işlemde kaydedilir).
11. Satışı yapılmış ürün silinemez; satışa kapatmak için stoğu 0 yapılır.

**Muhasebe**

12. Gider kategorisi sabit listeden biri olmalıdır (Kira, Personel, Elektrik/su/doğalgaz, Film kirası, Ürün alımı, Bakım ve onarım, Reklam, Diğer).
13. Gelecek tarihli gider kaydedilemez.
14. Özet için bitiş tarihi başlangıçtan önce olamaz; en fazla 1 yıllık özet alınabilir.
15. Gelir ayrıca girilmez; bilet ve ürün satışlarından otomatik hesaplanır.

**Güvenlik**

16. Hatalı girişte mesaj, kullanıcı adının mı şifrenin mi yanlış olduğunu söylemez.
17. Şifreler veritabanında yalnızca BCrypt hash'i olarak saklanır.
18. Satışı yapan ve gideri kaydeden görevli istekten değil oturumdan alınır.
19. Herkese açık tek adres olan ziyaretçi programı müşteri adı, satan görevli veya ciro gibi iç bilgileri göndermez.

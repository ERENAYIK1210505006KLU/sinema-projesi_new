# Sinema Bilet Otomasyonu

Küçük bir sinemanın film, salon, seans ve bilet satış işlemlerini yöneten web uygulaması.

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

| Bilgi | Değer |
|---|---|
| Kullanıcı adı | `gorevli` |
| Şifre | `Sinema123!` |

İlk çalıştırmada uygulama şunları kendisi yapar:

1. Migration'ları uygular ve veritabanını oluşturur.
2. `gorevli` kullanıcısını ekler.
3. Film türlerini ekler.
4. Örnek veri ekler: 3 film, 2 salon, 5 seans (yarından itibaren).

## Swagger ile API testi

**http://localhost:5280/swagger** adresini açın.

Bütün uç noktalar giriş gerektirir. Önce `POST /api/auth/login` isteğini şu gövdeyle çalıştırın:

```json
{ "username": "gorevli", "password": "Sinema123!" }
```

Tarayıcı oturum çerezini saklar. Bundan sonra diğer istekler Swagger'dan çalışır.

## Klasör yapısı

```
backend/
  Controllers/   API uç noktaları (Auth, Movies, Genres, Halls, Sessions, Tickets, Reports)
  Models/        Veritabanı tabloları (Movie, Genre, Hall, Session, Ticket, User)
  DTOs/          İstek ve cevap modelleri (doğrulama kuralları burada)
  Data/          AppDbContext (ilişkiler, benzersiz indeksler) ve DbInitializer (seed)
  Migrations/    EF Core migration dosyaları
frontend/
  api.js         Backend'e giden bütün istekler
  auth.js        Oturum kontrolü ve üst menü
  format.js      Tarih, para ve koltuk yazımı yardımcıları
  *.html/*.js    Sayfalar: login, index, movies, halls, sessions, ticket, success, tickets, report
```

## Sayfalar

| Sayfa | İçerik |
|---|---|
| `login.html` | Giriş |
| `index.html` | Bugünün seansları ve "Bilet Al" |
| `movies.html` | Film ekle, düzenle, sil |
| `halls.html` | Salon ekle ve listele |
| `sessions.html` | Seans ekle, tarihe göre filtrele, sil |
| `ticket.html` | Sinema düzeninde koltuk seçip bilet satma |
| `success.html` | İşlem Tamamlandı: bilet bilgileri, yazdır |
| `tickets.html` | Satılan biletler ve iptal |
| `report.html` | Günlük bilet adedi ve ciro |

## API uç noktaları

| Metot | Adres | Açıklama |
|---|---|---|
| POST | `/api/auth/login` | Giriş |
| GET | `/api/auth/me` | Oturumdaki kullanıcı |
| POST | `/api/auth/logout` | Çıkış |
| GET | `/api/genres` | Film türleri |
| GET, POST | `/api/movies` | Filmleri listele, film ekle |
| GET, PUT, DELETE | `/api/movies/{id}` | Tek film, güncelle, sil |
| GET, POST | `/api/halls` | Salonları listele, salon ekle |
| GET | `/api/sessions?date=2026-11-01` | Seanslar (tarih isteğe bağlı) |
| POST | `/api/sessions` | Seans ekle |
| GET, DELETE | `/api/sessions/{id}` | Tek seans, sil |
| GET | `/api/sessions/{id}/seats` | Koltuklar ve dolu/boş durumu |
| GET, POST | `/api/tickets` | Biletleri listele, bilet sat |
| GET, DELETE | `/api/tickets/{id}` | Tek bilet, iptal |
| GET | `/api/reports/daily?date=2026-11-01` | Günlük bilet adedi ve ciro |

## İş kuralları

Bütün kurallar backend'de kontrol edilir. Kural bozulursa API, açıklayıcı bir mesajla `400 Bad Request` döner.

1. Aynı seansta aynı koltuk ikinci kez satılamaz. Bunu hem kod hem de veritabanındaki benzersiz indeks engeller.
2. Koltuk, salonun sıra ve koltuk sayısı sınırları içinde olmalıdır.
3. Geçmiş veya başlamış bir seansa bilet satılamaz.
4. Aynı salonda süreleri çakışan iki seans oluşturulamaz.
5. Bileti satılmış bir seans silinemez.
6. Seansı olan bir film silinemez.
7. Film, salon ve müşteri adı boş olamaz. Fiyat ve süre 0'dan büyük olmalıdır.
8. Hatalı girişte mesaj, kullanıcı adının mı şifrenin mi yanlış olduğunu söylemez.
9. Şifreler veritabanında yalnızca BCrypt hash'i olarak saklanır.

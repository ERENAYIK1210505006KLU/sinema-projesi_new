namespace Sinema.Api.Models;

// İZİN VERİLEN GİDER KATEGORİLERİ
// Kategoriyi serbest metin bırakırsak "Kira", "kira", "KİRA " gibi farklı yazımlar
// raporda ayrı ayrı görünür. Bu yüzden sabit bir liste kullanıyoruz.
// Arayüzdeki seçim kutusu da bu listeyi GET /api/expenses/categories adresinden alır,
// böylece liste tek bir yerde tutulmuş olur.
public static class ExpenseCategories
{
    public static readonly string[] All =
    {
        "Kira",
        "Personel",
        "Elektrik, su, doğalgaz",
        "Film kirası",
        "Ürün alımı",
        "Bakım ve onarım",
        "Reklam",
        "Diğer"
    };

    public static bool IsValid(string category) => All.Contains(category);
}

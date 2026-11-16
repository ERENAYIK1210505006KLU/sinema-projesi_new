namespace Sinema.Api.Models;

// ÖDEME / İADE YÖNTEMLERİ
//   Card   → kart ile ödeme; iade karta yapılır (görevli bankadan yapar, İadeler ekranından kapatır)
//   Wallet → sinema bakiyesi (cüzdan) ile ödeme; iade anında bakiyeye eklenir
public static class PaymentMethods
{
    public const string Card = "Card";
    public const string Wallet = "Wallet";

    public static bool IsValid(string? method) => method is Card or Wallet;
}

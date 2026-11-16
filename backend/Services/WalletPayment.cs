namespace Sinema.Api.Services;

// SİNEMA BAKİYESİ (CÜZDAN) KURALLARI
// Müşteriyi bakiyeyle ödemeye teşvik etmek için: bakiyeyle yapılan her alışverişte
// toplam tutardan sabit 100 TL indirim yapılır (kupon kodu gerekmez).
// Örn. 600 TL'lik bilet bakiyeyle 500 TL, 300 TL'lik bilet 200 TL olur. Toplam 0'ın altına inmez.
public static class WalletPayment
{
    public const decimal Discount = 100m;
}

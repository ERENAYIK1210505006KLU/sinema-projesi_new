namespace Sinema.Api.DTOs;

    // API'nin hata yanıtlarında kullanılacak ortak yapıyı tanımladık.
public class ErrorResponse
{
    // Message alanı, hatanın açıklamasını taşır.
    public string Message { get; set; } = string.Empty;
}
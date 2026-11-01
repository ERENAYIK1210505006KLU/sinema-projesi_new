using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;


public class CreateSessionRequest
{
    [Range(1, int.MaxValue,
        ErrorMessage = "Geçerli bir film numarası girilmelidir.")]
    public int MovieId { get; set; }

    [Range(1, int.MaxValue,
        ErrorMessage = "Geçerli bir salon numarası girilmelidir.")]
    public int HallId { get; set; }

    [Required(ErrorMessage = "Seans tarihi ve saati zorunludur.")]
    public DateTime? StartTime { get; set; }

    [Range(typeof(decimal), "0.01", "79228162514264337593543950335",
    
    // hata veriyor diye ekledim bunu sınır değerini bilgisayarın bölge ayarından bağımsız okutuyor
    ParseLimitsInInvariantCulture = true,
    ErrorMessage = "Bilet fiyatı 0'dan büyük olmalıdır.")]
public decimal Price { get; set; }

}
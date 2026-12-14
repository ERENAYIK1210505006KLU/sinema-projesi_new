using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;
    // burası hangi seansa, hangi koltuğa, kimin adına 
    // ve hangi görevli tarafından bilet satılacağını belirtir.
public class CreateTicketRequest
{
    [Range(1, int.MaxValue,
        ErrorMessage = "Geçerli bir seans numarası girilmelidir.")]
    public int SessionId { get; set; }

    [Required(ErrorMessage = "Koltuk sırası zorunludur.")]
    [RegularExpression("^[A-Za-z]$",
        ErrorMessage = "Koltuk sırası A ile Z arasında tek harf olmalıdır.")]
    public string SeatRow { get; set; } = string.Empty;

    [Range(1, int.MaxValue,
        ErrorMessage = "Koltuk numarası 0'dan büyük olmalıdır.")]
    public int SeatNumber { get; set; }

    [Required(ErrorMessage = "Müşteri adı zorunludur.")]
    public string CustomerName { get; set; } = string.Empty;

    // Gişede öğrenci tarifesi: görevli öğrenci kartını kontrol edip işaretler (%15 indirim)
    public bool IsStudent { get; set; }
}

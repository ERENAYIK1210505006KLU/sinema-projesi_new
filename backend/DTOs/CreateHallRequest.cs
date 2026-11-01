using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;


// salon oluşturma isteği
public class CreateHallRequest
{
    [Required(ErrorMessage = "Salon adı zorunludur.")]

    public string Name { get; set; } = string.Empty;

    [Range(1, 26,
        ErrorMessage = "Sıra sayısı 1 ile 26 arasında olmalıdır.")]
    public int RowCount { get; set; }

    [Range(1, int.MaxValue,
        ErrorMessage = "Her sıradaki koltuk sayısı 0'dan büyük olmalıdır.")]
    public int SeatsPerRow { get; set; }
}
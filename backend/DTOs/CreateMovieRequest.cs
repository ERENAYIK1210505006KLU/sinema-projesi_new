using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

public class CreateMovieRequest
{
    [Required(ErrorMessage = "Film adı zorunludur.")]
    public string Title { get; set; } = string.Empty;

    // filmin adı yerine tür numarasını alıyourz
    [Range(1, int.MaxValue,
    ErrorMessage = "Geçerli bir film türü seçiniz.")]
    public int GenreId { get; set; }

    // film süresinin en az 1 dk olması range saglıyor
    [Range(1, int.MaxValue,
        ErrorMessage = "Film süresi 0'dan büyük olmalıdır.")]
    public int DurationMinutes { get; set; }

    public string? Description { get; set; }

    public string? Yapimci{get; set;}

    // Afiş adresi (isteğe bağlı). Biçim kontrolü controller'da yapılır.
    [MaxLength(500, ErrorMessage = "Afiş adresi en fazla 500 karakter olabilir.")]
    public string? PosterUrl { get; set; }


}
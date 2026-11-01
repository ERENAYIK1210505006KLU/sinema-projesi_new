using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// Film formunda "Diğer" seçilip yeni bir tür yazıldığında gönderilir.
public class CreateGenreRequest
{
    [Required(ErrorMessage = "Tür adı zorunludur.")]
    [MaxLength(50, ErrorMessage = "Tür adı en fazla 50 karakter olabilir.")]
    public string Name { get; set; } = string.Empty;
}

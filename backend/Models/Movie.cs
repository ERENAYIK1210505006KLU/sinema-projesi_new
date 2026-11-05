namespace Sinema.Api.Models;

public class Movie
{
    //Filmin Id sini tutuyoz
    public int Id { get; set; }

    //Film ismi 
    public string Title { get; set; } = string.Empty;


    public int GenreId { get; set; }

    //dakika olarak süreyi tutuyoz
    public int DurationMinutes { get; set; }

    //isteğe göre açıklama yazabiliriz ? boş olabileceği anlamına gelliyor.
    public string? Description { get; set; }

    //İsteğe göre yapımcı yazabiliriz.
    public string? Yapimci{get; set;}

    // Afiş resminin adresi. İki türlü olabilir:
    //   - internetteki bir resim: https://.../ezel.jpg
    //   - bilgisayardan yüklenen dosya: /uploads/posters/3f2a...jpg
    // Boş bırakılırsa ekranda film adından oluşan bir afiş gösterilir.
    public string? PosterUrl { get; set; }


    

}
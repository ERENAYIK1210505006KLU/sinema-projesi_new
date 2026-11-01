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

    

}
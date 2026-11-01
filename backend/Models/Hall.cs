namespace Sinema.Api.Models;

public class Hall
{
    public int Id { get; set; }

    // salon adı 
    public string Name { get; set; } = string.Empty;

    //koltuk sırası sayısı(yukarıdan aşağı gibi düşün mesela 6 tane var bunlarda da 10 koltuk var diyelim o şekil)
    public int RowCount { get; set; }

    //her sıradaki koltuk sayısı (yukarıda dediğim 10 koltuk bu işte )
    public int SeatsPerRow { get; set; }
}
namespace Sinema.Api.Models;

public class User
{
    public int Id { get; set; }

    //Girişte Kullanılacak kullanıcı adı örn: erenayiks
    public string Username { get; set; } = string.Empty;

    //şifrenin hashlenmiş hali 
    public string PasswordHash { get; set; } = string.Empty;

    // menüde gösterilecek ad soyad örn : Eren Ayık
    public string FullName { get; set; } = string.Empty;
}
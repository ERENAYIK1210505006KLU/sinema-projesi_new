namespace Sinema.Api.DTOs;

public class SeatResponse
{
    public string SeatRow { get; set; } = string.Empty;

    public int SeatNumber { get; set; }

    public bool IsSold { get; set; }

    // en arkadaki 2 sıradaki (A ve B) VIP koltuk (online satılmaz, sadece gişeden)
    public bool IsVip { get; set; }
}
namespace Sinema.Api.DTOs;

public class SeatResponse
{
    public string SeatRow { get; set; } = string.Empty;

    public int SeatNumber { get; set; }

    public bool IsSold { get; set; }
}
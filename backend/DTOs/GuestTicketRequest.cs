using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// MİSAFİR BİLET SORGULAMA / İPTAL İSTEĞİ (cancel.html)
// Bilet numarası tek başına yetmez: başkasının bilet numarasını gören biri onu iptal edemesin diye
// bileti alırken yazılan e-posta adresi de istenir. İkisi birden tutmazsa bilet bulunamaz.
public class GuestTicketRequest
{
    [Required(ErrorMessage = "Bilet numarası zorunludur.")]
    [MaxLength(20, ErrorMessage = "Bilet numarası en fazla 20 karakter olabilir.")]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "E-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    public string Email { get; set; } = string.Empty;
}

using Sinema.Api.Data;
using Sinema.Api.Models;

namespace Sinema.Api.Services;

// İŞLEM KAYDI YARDIMCISI
//* Controller'lar personelin yaptığı işlemi kaydetmek için bu metodu çağırır.
//* Burada SaveChangesAsync ÇAĞRILMAZ: kayıt, satış/iptal işlemiyle birlikte aynı
//* SaveChangesAsync içinde yazılır. Böylece satış kaydedilip işlem kaydı yazılmadan
//* kalma (veya tersi) durumu olmaz.
public static class ActivityLog
{
    public static void Add(AppDbContext context, int userId, string action,
        string description, decimal amount)
    {
        context.StaffActivities.Add(new StaffActivity
        {
            UserId = userId,
            Action = action,
            Description = description,
            Amount = amount,
            CreatedAt = DateTime.Now
        });
    }
}

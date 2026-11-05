namespace Sinema.Api.Controllers;

// TARİH ARALIĞI YARDIMCISI
// Giderler ve muhasebe özeti aynı "from / to" mantığını kullandığı için
// ortak kodu tek bir yerde tuttuk.
//   - İkisi de boşsa: içinde bulunduğumuz ayın ilk ve son günü
//   - Sadece biri boşsa: boş olan, dolu olanla aynı gün kabul edilir
// Dönen tarihler saatsizdir (00:00). "to" günü de aralığa dahildir.
public static class DateRange
{
    public static (DateTime Start, DateTime End) Resolve(DateTime? fromDate, DateTime? toDate)
    {
        if (fromDate is null && toDate is null)
        {
            var today = DateTime.Today;
            var firstDay = new DateTime(today.Year, today.Month, 1);
            return (firstDay, firstDay.AddMonths(1).AddDays(-1));
        }

        var start = (fromDate ?? toDate!.Value).Date;
        var end = (toDate ?? fromDate!.Value).Date;

        return (start, end);
    }
}

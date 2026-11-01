using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sinema.Api.Migrations
{
    // Tickets tablosuna SalePrice (satış fiyatı) kolonunu ekler.
    // Daha önce satılmış biletlerin fiyatını, bağlı oldukları seansın fiyatından doldurur.
    /// <inheritdoc />
    public partial class AddSalePriceToTicket : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "SalePrice",
                table: "Tickets",
                type: "TEXT",
                nullable: false,
                defaultValue: 0m);

            // Eski biletler 0 TL görünmesin diye seansın fiyatını kopyalıyoruz.
            migrationBuilder.Sql(@"
                UPDATE Tickets
                SET SalePrice = (
                    SELECT Sessions.Price
                    FROM Sessions
                    WHERE Sessions.Id = Tickets.SessionId
                );");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SalePrice",
                table: "Tickets");
        }
    }
}

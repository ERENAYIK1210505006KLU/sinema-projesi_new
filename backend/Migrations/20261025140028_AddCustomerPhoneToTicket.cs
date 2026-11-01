using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sinema.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerPhoneToTicket : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CustomerPhone",
                table: "Tickets",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CustomerPhone",
                table: "Tickets");
        }
    }
}

using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sinema.Api.Migrations
{
    // Users tablosuna Role (rol) sütununu ekler.
    // Var olan kullanıcılar "Staff" (görevli) olarak işaretlenir;
    // ayarlardaki hesabı DbInitializer açılışta "Admin" yapar.
    /// <inheritdoc />
    public partial class AddRoleToUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Role",
                table: "Users",
                type: "TEXT",
                nullable: false,
                defaultValue: "Staff");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Role",
                table: "Users");
        }
    }
}

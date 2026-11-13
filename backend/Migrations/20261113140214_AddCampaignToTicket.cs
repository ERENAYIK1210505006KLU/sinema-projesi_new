using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sinema.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCampaignToTicket : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CampaignId",
                table: "Tickets",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Tickets_CampaignId",
                table: "Tickets",
                column: "CampaignId");

            migrationBuilder.AddForeignKey(
                name: "FK_Tickets_Campaigns_CampaignId",
                table: "Tickets",
                column: "CampaignId",
                principalTable: "Campaigns",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Tickets_Campaigns_CampaignId",
                table: "Tickets");

            migrationBuilder.DropIndex(
                name: "IX_Tickets_CampaignId",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "CampaignId",
                table: "Tickets");
        }
    }
}

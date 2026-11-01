using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sinema.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddGenresAndMovieGenreId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "GenreId",
                table: "Movies",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Genres",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Name = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Genres", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Movies_GenreId",
                table: "Movies",
                column: "GenreId");

            migrationBuilder.AddForeignKey(
                name: "FK_Movies_Genres_GenreId",
                table: "Movies",
                column: "GenreId",
                principalTable: "Genres",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

                migrationBuilder.Sql(@"
    INSERT INTO Genres (Name)
    SELECT DISTINCT TRIM(Genre)
    FROM Movies
    WHERE Genre IS NOT NULL
      AND TRIM(Genre) <> '';
");

migrationBuilder.Sql(@"
    INSERT INTO Genres (Name)
    SELECT 'Belirtilmemiş'
    WHERE NOT EXISTS (
        SELECT 1
        FROM Genres
        WHERE Name = 'Belirtilmemiş'
    );
");

migrationBuilder.Sql(@"
    UPDATE Movies
    SET GenreId = (
        SELECT Id
        FROM Genres
        WHERE Name = CASE
            WHEN Movies.Genre IS NULL
              OR TRIM(Movies.Genre) = ''
            THEN 'Belirtilmemiş'
            ELSE TRIM(Movies.Genre)
        END
        ORDER BY Id
        LIMIT 1
    );
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Movies_Genres_GenreId",
                table: "Movies");

            migrationBuilder.DropTable(
                name: "Genres");

            migrationBuilder.DropIndex(
                name: "IX_Movies_GenreId",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "GenreId",
                table: "Movies");
        }
    }
}

using EchoesShop.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace EchoesShop.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser>(options)
{
    public DbSet<EchoesPackage> Packages => Set<EchoesPackage>();
    public DbSet<GameServer> GameServers => Set<GameServer>();
    public DbSet<ShopOrder> Orders => Set<ShopOrder>();
    public DbSet<OrderReceipt> Receipts => Set<OrderReceipt>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<EchoesPackage>().HasData(
            new EchoesPackage { Id=1, Echoes=60, Bonus=6, PriceVnd=22000 },
            new EchoesPackage { Id=2, Echoes=185, Bonus=18, PriceVnd=67000 },
            new EchoesPackage { Id=3, Echoes=305, Bonus=30, PriceVnd=111000 },
            new EchoesPackage { Id=4, Echoes=690, Bonus=69, PriceVnd=221000 },
            new EchoesPackage { Id=5, Echoes=2025, Bonus=202, PriceVnd=668000 },
            new EchoesPackage { Id=6, Echoes=3330, Bonus=333, PriceVnd=1107000 },
            new EchoesPackage { Id=7, Echoes=6590, Bonus=659, PriceVnd=2178000 }
        );
        builder.Entity<GameServer>().HasData(
            new GameServer { Id=1, Name="Asia" },
            new GameServer { Id=2, Name="Europe-America" },
            new GameServer { Id=3, Name="Japan" }
        );
        builder.Entity<ShopOrder>().HasIndex(x => x.OrderCode).IsUnique();
        builder.Entity<ShopOrder>().Property(x => x.TotalAmountVnd).HasColumnType("bigint");
        builder.Entity<OrderReceipt>().HasIndex(x => x.OrderId).IsUnique();
    }
}

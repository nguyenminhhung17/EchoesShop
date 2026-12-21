using Microsoft.AspNetCore.Identity;

namespace EchoesShop.Api.Models;

public class AppUser : IdentityUser
{
    public string DisplayName { get; set; } = "";
    public bool IsAdmin { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class EchoesPackage
{
    public int Id { get; set; }
    public int Echoes { get; set; }
    public int Bonus { get; set; }
    public long PriceVnd { get; set; }
    public bool IsActive { get; set; } = true;
}

public class GameServer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public bool IsActive { get; set; } = true;
}

public enum OrderStatus { AwaitingPayment, Paid, Processing, Completed, Rejected }

public class ShopOrder
{
    public long Id { get; set; }
    public string OrderCode { get; set; } = Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();
    public string UserId { get; set; } = "";
    public AppUser? User { get; set; }
    public string GameUid { get; set; } = "";
    public int GameServerId { get; set; }
    public GameServer? GameServer { get; set; }
    public int PackageId { get; set; }
    public EchoesPackage? Package { get; set; }
    public long TotalAmountVnd { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.AwaitingPayment;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    public OrderReceipt? Receipt { get; set; }
}

public class OrderReceipt
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public ShopOrder? Order { get; set; }
    public string StoredFileName { get; set; } = "";
    public string OriginalFileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long SizeBytes { get; set; }
    public string UploadedByUserId { get; set; } = "";
    public DateTime UploadedAtUtc { get; set; } = DateTime.UtcNow;
}

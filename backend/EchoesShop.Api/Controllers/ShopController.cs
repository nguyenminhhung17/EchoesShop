using System.Security.Claims;
using EchoesShop.Api.Data;
using EchoesShop.Api.Models;
using EchoesShop.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace EchoesShop.Api.Controllers;

[ApiController, Route("api")]
public class ShopController(AppDbContext db, ReceiptStorage receiptStorage) : ControllerBase
{
    [HttpGet("packages")]
    public async Task<IActionResult> Packages() =>
        Ok(await db.Packages.Where(x => x.IsActive).OrderBy(x => x.Id).ToListAsync());

    [HttpGet("servers")]
    public async Task<IActionResult> Servers() =>
        Ok(await db.GameServers.Where(x => x.IsActive).OrderBy(x => x.Id).ToListAsync());

    public record CreateOrderRequest(string GameUid, int GameServerId, int PackageId, bool HasVerifiedAgeInGame);

    [Authorize, EnableRateLimiting("orders"), HttpPost("orders")]
    public async Task<IActionResult> CreateOrder(CreateOrderRequest request)
    {
        if (!request.HasVerifiedAgeInGame)
            return BadRequest(new { message = "Vui lòng hoàn tất xác minh tuổi 18+ trong Identity V trước khi mua." });

        var gameUid = request.GameUid?.Trim() ?? "";
        if (gameUid.Length is 0 or > 40 || gameUid.Any(character => character is < '0' or > '9'))
            return BadRequest(new { message = "UID chỉ được chứa chữ số và tối đa 40 ký tự." });

        var package = await db.Packages.SingleOrDefaultAsync(x => x.Id == request.PackageId && x.IsActive);
        var server = await db.GameServers.SingleOrDefaultAsync(x => x.Id == request.GameServerId && x.IsActive);
        if (package is null || server is null) return BadRequest(new { message = "Gói Echoes hoặc Server không hợp lệ." });

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var now = DateTime.UtcNow;
        var latestOrderUtc = await db.Orders
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => (DateTime?)x.CreatedAtUtc)
            .FirstOrDefaultAsync();
        if (latestOrderUtc is not null)
        {
            var secondsUntilAllowed = 30 - (now - latestOrderUtc.Value).TotalSeconds;
            if (secondsUntilAllowed > 0)
                return StatusCode(StatusCodes.Status429TooManyRequests, new
                {
                    message = $"Bạn vừa tạo đơn. Vui lòng đợi {Math.Ceiling(secondsUntilAllowed)} giây trước khi tạo đơn tiếp theo."
                });
        }

        var awaitingPaymentCount = await db.Orders.CountAsync(
            x => x.UserId == userId && x.Status == OrderStatus.AwaitingPayment);
        if (awaitingPaymentCount >= 3)
            return Conflict(new { message = "Bạn đang có 3 đơn chờ thanh toán. Hãy thanh toán hoặc liên hệ Admin xử lý trước." });

        var order = new ShopOrder
        {
            UserId = userId,
            GameUid = gameUid,
            GameServerId = server.Id,
            PackageId = package.Id,
            TotalAmountVnd = package.PriceVnd,
            CreatedAtUtc = now
        };
        db.Orders.Add(order);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetOrder), new { id = order.Id }, new { order.Id, order.OrderCode, order.TotalAmountVnd, status = order.Status.ToString() });
    }

    [Authorize, HttpGet("orders/my")]
    public async Task<IActionResult> MyOrders()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var orders = await db.Orders.Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new { x.Id, x.OrderCode, x.GameUid, Server = x.GameServer!.Name,
                Package = x.Package!.Echoes + " (+" + x.Package.Bonus + ")",
                x.TotalAmountVnd, Status = x.Status.ToString(), x.CreatedAtUtc, HasReceipt = x.Receipt != null })
            .ToListAsync();
        return Ok(orders);
    }

    [Authorize, HttpGet("orders/{id:long}")]
    public async Task<IActionResult> GetOrder(long id)
    {
        var order = await db.Orders.Include(x => x.Package).Include(x => x.GameServer)
            .Include(x => x.Receipt).FirstOrDefaultAsync(x => x.Id == id);
        if (order is null) return NotFound();
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var isAdmin = await IsCurrentUserAdminAsync();
        if (!isAdmin && order.UserId != userId) return Forbid();

        return Ok(new { order.Id, order.OrderCode, order.GameUid, Server = order.GameServer?.Name,
            Package = $"{order.Package?.Echoes} (+{order.Package?.Bonus})",
            order.TotalAmountVnd, Status = order.Status.ToString(), order.CreatedAtUtc,
            order.CompletedAtUtc, HasReceipt = order.Receipt != null,
            ReceiptUrl = order.Receipt == null ? null : $"/api/orders/{order.Id}/receipt" });
    }

    [Authorize, HttpGet("orders/{id:long}/receipt")]
    public async Task<IActionResult> DownloadReceipt(long id)
    {
        var order = await db.Orders.Include(x => x.Receipt).FirstOrDefaultAsync(x => x.Id == id);
        if (order?.Receipt is null) return NotFound();
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var isAdmin = await IsCurrentUserAdminAsync();
        if (!isAdmin && order.UserId != userId) return Forbid();

        var path = receiptStorage.FindExistingPath(order.Receipt.StoredFileName);
        if (!System.IO.File.Exists(path)) return NotFound();
        return PhysicalFile(path, order.Receipt.ContentType, order.Receipt.OriginalFileName);
    }

    private async Task<bool> IsCurrentUserAdminAsync()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return userId is not null && await db.Users.AnyAsync(user => user.Id == userId && user.IsAdmin);
    }
}

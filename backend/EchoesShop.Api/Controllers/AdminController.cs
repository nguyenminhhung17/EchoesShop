using System.Security.Claims;
using EchoesShop.Api.Data;
using EchoesShop.Api.Models;
using EchoesShop.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EchoesShop.Api.Controllers;

[ApiController, Route("api/admin"), Authorize]
public class AdminController(
    AppDbContext db,
    ReceiptStorage receiptStorage,
    UserManager<AppUser> users,
    ILogger<AdminController> logger) : ControllerBase
{
    private async Task<bool> IsCurrentUserAdminAsync()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return userId is not null && await db.Users.AnyAsync(user => user.Id == userId && user.IsAdmin);
    }

    public record AdminStatistics(int TotalOrders, int AwaitingPaymentOrders, int RevenueOrders, int RejectedOrders, long RevenueVnd);

    [HttpGet("stats")]
    public async Task<IActionResult> Statistics()
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();

        var counts = await db.Orders
            .GroupBy(order => order.Status)
            .Select(group => new
            {
                Status = group.Key,
                Count = group.Count(),
                RevenueVnd = group.Sum(order => (long?)order.TotalAmountVnd) ?? 0
            })
            .ToListAsync();

        var revenueStatuses = new[] { OrderStatus.Paid, OrderStatus.Processing, OrderStatus.Completed };
        var statistics = new AdminStatistics(
            counts.Sum(item => item.Count),
            counts.Where(item => item.Status == OrderStatus.AwaitingPayment).Sum(item => item.Count),
            counts.Where(item => revenueStatuses.Contains(item.Status)).Sum(item => item.Count),
            counts.Where(item => item.Status == OrderStatus.Rejected).Sum(item => item.Count),
            counts.Where(item => revenueStatuses.Contains(item.Status)).Sum(item => item.RevenueVnd));

        return Ok(statistics);
    }

    [HttpGet("orders")]
    public async Task<IActionResult> Orders()
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var items = await db.Orders
            .Include(x => x.Package)
            .Include(x => x.GameServer)
            .Include(x => x.User)
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new { x.Id, x.OrderCode, x.GameUid, Server = x.GameServer!.Name,
                Package = x.Package!.Echoes + " (+" + x.Package.Bonus + ")",
                x.TotalAmountVnd, Status = x.Status.ToString(), x.CreatedAtUtc,
                x.CompletedAtUtc, CustomerName = x.User!.DisplayName,
                CustomerEmail = x.User.Email,
                HasReceipt = x.Receipt != null })
            .ToListAsync();
        return Ok(items);
    }

    [HttpGet("users")]
    public async Task<IActionResult> Users()
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var items = await db.Users
            .OrderBy(user => user.CreatedAtUtc)
            .Select(user => new
            {
                user.Id,
                user.DisplayName,
                user.Email,
                user.IsAdmin,
                user.CreatedAtUtc,
                OrderCount = db.Orders.Count(order => order.UserId == user.Id)
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpDelete("users/{id}")]
    public async Task<IActionResult> DeleteUser(string id)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var user = await users.FindByIdAsync(id);
        if (user is null) return NotFound();
        if (user.IsAdmin || user.Id == User.FindFirstValue(ClaimTypes.NameIdentifier))
            return Conflict(new { message = "Không thể xóa tài khoản Admin." });

        await using var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            var accountOrders = await db.Orders
                .Include(order => order.Receipt)
                .Where(order => order.UserId == user.Id)
                .ToListAsync();
            var receiptFileNames = accountOrders
                .Where(order => order.Receipt != null)
                .Select(order => order.Receipt!.StoredFileName)
                .ToList();

            db.Orders.RemoveRange(accountOrders);
            await db.SaveChangesAsync();

            var result = await users.DeleteAsync(user);
            if (!result.Succeeded)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { errors = result.Errors.Select(error => error.Description) });
            }

            await transaction.CommitAsync();
            foreach (var fileName in receiptFileNames)
                receiptStorage.Delete(fileName);
        }
        catch (IOException exception)
        {
            logger.LogError(exception, "Account {UserId} was deleted but receipt cleanup failed.", id);
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "Đã xóa tài khoản và đơn hàng nhưng không thể xóa một số file bill." });
        }
        catch (UnauthorizedAccessException exception)
        {
            logger.LogError(exception, "Account {UserId} was deleted but receipt cleanup was denied.", id);
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "Đã xóa tài khoản và đơn hàng nhưng không có quyền xóa một số file bill." });
        }

        return Ok(new { message = "Đã xóa tài khoản, đơn hàng và file bill liên quan." });
    }

    [HttpPost("orders/{id:long}/receipt")]
    [RequestSizeLimit(5_000_000)]
    public async Task<IActionResult> UploadReceipt(long id, IFormFile file)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        if (file is null || file.Length == 0 || file.Length > 5_000_000)
            return BadRequest(new { message = "Ảnh không hợp lệ hoặc vượt quá 5 MB." });

        var allowed = new[] { "image/jpeg", "image/png", "image/webp" };
        if (!allowed.Contains(file.ContentType)) return BadRequest(new { message = "Chỉ nhận JPG, PNG hoặc WEBP." });
        if (!await HasValidImageSignatureAsync(file, HttpContext.RequestAborted))
            return BadRequest(new { message = "Nội dung file không khớp với định dạng ảnh." });

        var order = await db.Orders.Include(x => x.Receipt).FirstOrDefaultAsync(x => x.Id == id);
        if (order is null) return NotFound();

        var ext = file.ContentType switch { "image/png" => ".png", "image/webp" => ".webp", _ => ".jpg" };
        var stored = $"{Guid.NewGuid():N}{ext}";
        Directory.CreateDirectory(receiptStorage.DirectoryPath);
        await using (var stream = System.IO.File.Create(receiptStorage.GetPath(stored)))
            await file.CopyToAsync(stream);

        if (order.Receipt is not null)
        {
            receiptStorage.Delete(order.Receipt.StoredFileName);
            db.Receipts.Remove(order.Receipt);
        }

        order.Receipt = new OrderReceipt
        {
            StoredFileName = stored,
            OriginalFileName = Path.GetFileName(file.FileName),
            ContentType = file.ContentType,
            SizeBytes = file.Length,
            UploadedByUserId = User.FindFirstValue(ClaimTypes.NameIdentifier)!
        };
        order.Status = OrderStatus.Completed;
        order.CompletedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { message = "Đã lưu bill và hoàn tất đơn hàng." });
    }

    private static async Task<bool> HasValidImageSignatureAsync(
        IFormFile file,
        CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        var header = new byte[12];
        var bytesRead = 0;
        while (bytesRead < header.Length)
        {
            var read = await stream.ReadAsync(header.AsMemory(bytesRead), cancellationToken);
            if (read == 0) break;
            bytesRead += read;
        }

        return file.ContentType switch
        {
            "image/jpeg" => bytesRead >= 3 &&
                header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            "image/png" => bytesRead >= 8 &&
                header.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            "image/webp" => bytesRead >= 12 &&
                header[0] == (byte)'R' && header[1] == (byte)'I' &&
                header[2] == (byte)'F' && header[3] == (byte)'F' &&
                header[8] == (byte)'W' && header[9] == (byte)'E' &&
                header[10] == (byte)'B' && header[11] == (byte)'P',
            _ => false
        };
    }

    public record StatusRequest(OrderStatus Status);

    [HttpPost("orders/{id:long}/confirm-payment")]
    public async Task<IActionResult> ConfirmPayment(long id)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound();
        if (order.Status != OrderStatus.AwaitingPayment)
            return Conflict(new { message = "Đơn hàng không còn ở trạng thái chờ thanh toán." });

        order.Status = OrderStatus.Paid;
        await db.SaveChangesAsync();
        return Ok(new { message = "Đã xác nhận nhận được thanh toán." });
    }

    [HttpPost("orders/{id:long}/reject")]
    public async Task<IActionResult> RejectOrder(long id)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound();
        if (order.Status != OrderStatus.AwaitingPayment)
            return Conflict(new { message = "Chỉ có thể từ chối đơn đang chờ thanh toán." });

        order.Status = OrderStatus.Rejected;
        await db.SaveChangesAsync();
        return Ok(new { message = "Đã từ chối đơn hàng." });
    }

    [HttpDelete("orders/{id:long}")]
    public async Task<IActionResult> DeleteOrder(long id)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var order = await db.Orders.Include(item => item.Receipt).FirstOrDefaultAsync(item => item.Id == id);
        if (order is null) return NotFound();

        var receiptFileName = order.Receipt?.StoredFileName;

        db.Orders.Remove(order);
        await db.SaveChangesAsync();

        if (receiptFileName is not null)
            receiptStorage.Delete(receiptFileName);

        return Ok(new { message = "Đã xóa đơn hàng." });
    }

    [HttpPatch("orders/{id:long}/status")]
    public async Task<IActionResult> UpdateStatus(long id, StatusRequest request)
    {
        if (!await IsCurrentUserAdminAsync()) return Forbid();
        var order = await db.Orders.FindAsync(id);
        if (order is null) return NotFound();
        order.Status = request.Status;
        if (request.Status == OrderStatus.Completed) order.CompletedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { message = "Đã cập nhật trạng thái." });
    }
}

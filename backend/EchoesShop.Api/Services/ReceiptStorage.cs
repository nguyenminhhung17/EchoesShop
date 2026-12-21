namespace EchoesShop.Api.Services;

public sealed class ReceiptStorage(IWebHostEnvironment environment)
{
    public string DirectoryPath =>
        Path.Combine(environment.ContentRootPath, "App_Data", "receipts");

    public string GetPath(string fileName) =>
        Path.Combine(DirectoryPath, GetSafeFileName(fileName));

    public string FindExistingPath(string fileName)
    {
        var safeFileName = GetSafeFileName(fileName);
        var privatePath = Path.Combine(DirectoryPath, safeFileName);
        if (File.Exists(privatePath)) return privatePath;

        var legacyDirectory = Path.Combine(
            environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"),
            "receipts");
        return Path.Combine(legacyDirectory, safeFileName);
    }

    public void Delete(string fileName)
    {
        var safeFileName = GetSafeFileName(fileName);
        var legacyDirectory = Path.Combine(
            environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"),
            "receipts");
        foreach (var path in new[]
        {
            Path.Combine(DirectoryPath, safeFileName),
            Path.Combine(legacyDirectory, safeFileName)
        })
        {
            if (File.Exists(path)) File.Delete(path);
        }
    }

    private static string GetSafeFileName(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName) ||
            fileName.Contains('/') ||
            fileName.Contains('\\') ||
            !string.Equals(Path.GetFileName(fileName), fileName, StringComparison.Ordinal))
            throw new InvalidOperationException("Stored receipt filename is invalid.");

        return fileName;
    }
}

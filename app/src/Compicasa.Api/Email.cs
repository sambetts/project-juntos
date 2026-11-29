using System.Threading.Channels;
using Azure.Communication.Email;
using Azure.Identity;
using Microsoft.EntityFrameworkCore;

namespace Compicasa.Api;

/// <summary>Sends one plain email. Production uses Azure Communication Services (B-105); elsewhere nothing is sent.</summary>
public interface IEmailSender
{
    bool Enabled { get; }
    Task SendAsync(IReadOnlyList<string> to, string subject, string text, CancellationToken ct);
}

/// <summary>Sends through ACS with the web app's managed identity: no keys (email.bicep). Settings: Email:Endpoint, Email:From.</summary>
public sealed class AcsEmailSender(IConfiguration cfg) : IEmailSender
{
    readonly EmailClient? _client = cfg["Email:Endpoint"] is { Length: > 0 } e ? new EmailClient(new Uri(e), new DefaultAzureCredential()) : null;
    readonly string _from = cfg["Email:From"] ?? "";

    public bool Enabled => _client is not null && _from.Length > 0;

    public async Task SendAsync(IReadOnlyList<string> to, string subject, string text, CancellationToken ct)
    {
        if (!Enabled || to.Count == 0) return;
        var msg = new EmailMessage(_from, new EmailRecipients(to.Select(t => new EmailAddress(t)).ToList()), new EmailContent(subject) { PlainText = text });
        // Started, not waited for: ACS queues it, and the worker shouldn't sit on a delivery poll.
        await _client!.SendAsync(Azure.WaitUntil.Started, msg, ct);
    }
}

/// <summary>Tells the admins (Admin:AccountIds) that something is waiting for them. The email names only the kind and
/// a link: no message text, names or addresses, so nothing personal is copied into a mailbox (B-105, DPIA).</summary>
public sealed class AdminAlerts
{
    public enum Kind { Contact, Report }
    readonly Channel<Kind> _queue = Channel.CreateBounded<Kind>(new BoundedChannelOptions(100) { FullMode = BoundedChannelFullMode.DropWrite });
    public void Notify(Kind kind) => _queue.Writer.TryWrite(kind);
    internal ChannelReader<Kind> Reader => _queue.Reader;

    /// <summary>At most one email per kind in this time, so a burst of messages (or spam) is one email; the page lists them all.</summary>
    public static readonly TimeSpan Quiet = TimeSpan.FromMinutes(15);

    internal static (string Subject, string Text) Compose(Kind kind, string site) => kind switch
    {
        Kind.Report => ("Compicasa: new report to review",
            $"Someone reported a person on Compicasa. Review it at {site}/#reports\n\nYou aim to reply to reports within 24 hours. Further reports in the next 15 minutes won't send another email.\n"),
        _ => ("Compicasa: new contact message",
            $"A new message came in through the contact form. Read it at {site}/#inbox\n\nFurther messages in the next 15 minutes won't send another email.\n"),
    };
}

public sealed class AdminAlertWorker(AdminAlerts alerts, IEmailSender sender, IServiceScopeFactory scopes, IConfiguration cfg,
    TimeProvider clock, ILogger<AdminAlertWorker> log) : BackgroundService
{
    readonly Dictionary<AdminAlerts.Kind, DateTimeOffset> _last = [];

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        await foreach (var kind in alerts.Reader.ReadAllAsync(stop))
        {
            var now = clock.GetUtcNow();
            if (_last.TryGetValue(kind, out var at) && now - at < AdminAlerts.Quiet) continue;
            _last[kind] = now;
            if (!sender.Enabled) { log.LogInformation("Admin alert {Kind}: email not set up, not sent", kind); continue; }
            try
            {
                var ids = (cfg["Admin:AccountIds"] ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                var to = await db.Accounts.Where(a => ids.Contains(a.Id) && a.Kind == AccountKind.User && a.Email != null)
                    .Select(a => a.Email!).ToListAsync(stop);
                var site = (cfg["Email:SiteUrl"] ?? "").TrimEnd('/');
                var (subject, text) = AdminAlerts.Compose(kind, site);
                await sender.SendAsync(to, subject, text, stop);
                log.LogInformation("Admin alert {Kind} sent to {Count} admin(s)", kind, to.Count);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                // The message is already saved and listed on its page: a failed email loses nothing.
                log.LogWarning(e, "Admin alert {Kind} not sent", kind);
            }
        }
    }
}

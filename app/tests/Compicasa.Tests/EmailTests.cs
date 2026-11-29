using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using Compicasa.Api;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Compicasa.Tests;

/// <summary>Records what would have been emailed, instead of sending it.</summary>
public sealed class FakeEmail : IEmailSender
{
    public ConcurrentQueue<(string[] To, string Subject, string Text)> Sent { get; } = new();
    public bool Enabled => true;
    public Task SendAsync(IReadOnlyList<string> to, string subject, string text, CancellationToken ct)
    {
        Sent.Enqueue((to.ToArray(), subject, text));
        return Task.CompletedTask;
    }
}

public sealed class EmailFactory : AppFactory
{
    public FakeEmail Email { get; } = new();
    protected override void Configure(IWebHostBuilder builder)
    {
        builder.UseSetting("People:Demo", "false");
        builder.UseSetting("Email:SiteUrl", "https://compicasa.com");
        builder.ConfigureServices(s => s.AddSingleton<IEmailSender>(Email));
    }
}

/// <summary>B-105: the admins get one short email for a new contact message or report, with a link and nothing personal.</summary>
public class EmailTests(EmailFactory app) : IClassFixture<EmailFactory>
{
    async Task<(string, string)[]> WaitForAsync(int count)
    {
        for (var i = 0; i < 50 && app.Email.Sent.Count < count; i++) await Task.Delay(100);
        return app.Email.Sent.Select(m => (m.Subject, m.Text)).ToArray();
    }

    [Fact]
    public async Task Contact_and_reports_alert_the_admins_once_without_personal_data()
    {
        var admin = app.Browser();
        var adminEmail = $"admin.{Guid.NewGuid():N}@example.com";
        var adminId = await AppFactory.SignUpAsync(admin, adminEmail, "Admin");
        app.Services.GetRequiredService<IConfiguration>()["Admin:AccountIds"] = adminId;

        var body = "Hola, una duda secreta";
        Assert.Equal(HttpStatusCode.NoContent, (await app.Browser().PostAsJsonAsync("/api/contact", new { topic = "question", name = "Lola", email = "lola@example.com", body })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await app.Browser().PostAsJsonAsync("/api/contact", new { topic = "question", email = "lola@example.com", body })).StatusCode);

        var a = app.Browser(); await AppFactory.SignUpAsync(a, $"a.{Guid.NewGuid():N}@example.com", "Ana");
        await a.PutAsJsonAsync("/api/profile", ApiTests.RoomProfile("Ana"));
        var b = app.Browser(); var bId = await AppFactory.SignUpAsync(b, $"b.{Guid.NewGuid():N}@example.com", "Bea");
        await b.PutAsJsonAsync("/api/profile", ApiTests.RoomProfile("Bea"));
        Assert.Equal(HttpStatusCode.NoContent, (await a.PostAsJsonAsync("/api/reports", new { about = bId, reason = "fake", note = "seems fake" })).StatusCode);

        var sent = await WaitForAsync(2);
        await Task.Delay(300); // a second contact alert would arrive by now
        Assert.Equal(2, app.Email.Sent.Count); // two contact messages, one email: the quiet period
        Assert.All(app.Email.Sent, m => Assert.Equal([adminEmail], m.To));
        Assert.Contains(sent, m => m.Item1 == "Compicasa: new contact message" && m.Item2.Contains("https://compicasa.com/#inbox"));
        Assert.Contains(sent, m => m.Item1 == "Compicasa: new report to review" && m.Item2.Contains("https://compicasa.com/#reports"));
        Assert.All(app.Email.Sent, m => Assert.DoesNotContain("Lola", m.Text + m.Subject));
        Assert.All(app.Email.Sent, m => Assert.DoesNotContain("secreta", m.Text));
        Assert.All(app.Email.Sent, m => Assert.DoesNotContain("seems fake", m.Text));
    }
}

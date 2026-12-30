using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    // La interfaz se sirve desde los archivos instalados, no desde internet.
    const string Host = "vjoelangulo-prog.github.io";

    [STAThread]
    static void Main()
    {
        using var unica = new Mutex(true, "JarvisEscritorio", out bool primera);
        if (!primera) { MessageBox.Show("Jarvis ya está abierto.", "Jarvis"); return; }
        ApplicationConfiguration.Initialize();

        var ventana = new Form { Text = "J.A.R.V.I.S", Width = 1100, Height = 760,
            BackColor = Color.FromArgb(4, 7, 15), StartPosition = FormStartPosition.CenterScreen };
        var web = new WebView2 { Dock = DockStyle.Fill };
        ventana.Controls.Add(web);

        ventana.Load += async (s, e) =>
        {
            try
            {
                // Los datos viven fuera de la carpeta del programa: actualizar no los borra.
                var datos = Path.Combine(Environment.GetFolderPath(
                    Environment.SpecialFolder.LocalApplicationData), "JarvisDatos");
                var env = await CoreWebView2Environment.CreateAsync(null, datos);
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.SetVirtualHostNameToFolderMapping(Host,
                    Path.Combine(AppContext.BaseDirectory, "web"),
                    CoreWebView2HostResourceAccessKind.Allow);

                core.PermissionRequested += (o, a) =>
                {
                    if (EsPropia(a.Uri) && a.PermissionKind == CoreWebView2PermissionKind.Microphone)
                        a.State = CoreWebView2PermissionState.Allow;
                };
                core.NewWindowRequested += (o, a) => { a.Handled = true; Fuera(a.Uri); };
                core.NavigationStarting += (o, a) =>
                {
                    if (a.Uri.StartsWith("http") && !EsPropia(a.Uri)) { a.Cancel = true; Fuera(a.Uri); }
                };
                var voz = new Voz(j => ventana.BeginInvoke(new Action(() => core.PostWebMessageAsJson(j))));
                core.WebMessageReceived += (o, a) =>
                {
                    if (EsPropia(a.Source)) voz.Orden(a.TryGetWebMessageAsString());
                };
                await core.AddScriptToExecuteOnDocumentCreatedAsync(
                    File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "voz.js")));
                core.Navigate("https://" + Host + "/index.html");

            }
            catch (Exception ex)
            {
                MessageBox.Show("No pude iniciar Jarvis. Comprueba que WebView2 esté instalado.\n\n"
                    + ex.Message, "Jarvis");
            }
        };
        Application.Run(ventana);
    }

    static bool EsPropia(string u) =>
        Uri.TryCreate(u, UriKind.Absolute, out var x) && x.Scheme == "https" && x.Host == Host;

    static void Fuera(string u)
    {
        if (u.StartsWith("http://") || u.StartsWith("https://"))
            Process.Start(new ProcessStartInfo(u) { UseShellExecute = true });
    }
}

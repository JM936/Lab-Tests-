using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyVersion("1.8.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.8.0.0")]

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool first;
        using (var mutex = new Mutex(true, @"Local\EstratoLIMS", out first))
        {
            if (!first)
            {
                MessageBox.Show("O Estrato LIMS já está aberto.", "Estrato LIMS");
                return;
            }
            Application.Run(new LabWindow());
        }
    }
}

internal sealed class LabWindow : Form
{
    private const string Origin = "https://estrato.local/";
    private const int MaxPayload = 48 * 1024 * 1024;
    private const int TransferSize = 1024 * 1024;
    private const int MaxTransfer = 128 * 1024 * 1024;
    private const int ReplaceExisting = 1;
    private const int WriteThrough = 8;
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool MoveFileEx(string existing, string destination, int flags);
    private readonly string dataDir;
    private readonly WebView2 browser = new WebView2 { Dock = DockStyle.Fill };
    private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = MaxPayload };
    private bool outputOpen;
    private byte[] vaultRead;
    private readonly Dictionary<string, MemoryStream> uploads = new Dictionary<string, MemoryStream>();

    public LabWindow()
    {
        Text = "Estrato LIMS";
        MinimumSize = new Size(680, 520);
        Size = new Size(1390, 880);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(245, 247, 250);
        dataDir = Environment.GetEnvironmentVariable("ESTRATO_DATA") ??
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "EstratoLIMS");
        Controls.Add(browser);
        Shown += Start;
    }

    private async void Start(object sender, EventArgs e)
    {
        try
        {
            Directory.CreateDirectory(dataDir);
            string assets = ExtractAssets();
            var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dataDir, "WebView"));
            await browser.EnsureCoreWebView2Async(environment);
            var core = browser.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.SetVirtualHostNameToFolderMapping("estrato.local", assets, CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (s, a) => { if (!a.Uri.StartsWith(Origin, StringComparison.Ordinal)) a.Cancel = true; };
            core.NewWindowRequested += (s, a) => { a.Handled = true; };
            core.PermissionRequested += (s, a) => { a.State = CoreWebView2PermissionState.Deny; };
            core.WebMessageReceived += OnMessage;
            core.Navigate(Origin + "index.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show("Falha ao abrir o Estrato LIMS. Verifique o Microsoft Edge WebView2 Runtime.\n\n" + ex.Message, Text);
            Close();
        }
    }

    private string ExtractAssets()
    {
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("estrato-assets"))
        using (var sha = SHA256.Create())
        {
            string key = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").Substring(0, 20);
            stream.Position = 0;
            string dir = Path.Combine(dataDir, "app-" + key);
            Directory.CreateDirectory(dir);
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
            {
                foreach (var entry in zip.Entries)
                {
                    if (String.IsNullOrEmpty(entry.Name)) continue;
                    string target = Path.GetFullPath(Path.Combine(dir, entry.FullName));
                    if (!target.StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("Recurso inválido.");
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    entry.ExtractToFile(target, true);
                }
            }
            return dir;
        }
    }

    private string VaultPath { get { return Path.Combine(dataDir, "laboratorio.vault"); } }

    private async Task WriteVault(byte[] value)
    {
        string temp = VaultPath + ".pending";
        await Task.Run(() =>
        {
            var protectedBytes = ProtectedData.Protect(value, null, DataProtectionScope.CurrentUser);
            if (File.Exists(VaultPath))
            {
                string backups = Path.Combine(dataDir, "backups");
                Directory.CreateDirectory(backups);
                string snapshot = Path.Combine(backups, DateTime.UtcNow.ToString("yyyy-MM-dd") + ".vault");
                if (!File.Exists(snapshot)) File.Copy(VaultPath, snapshot);
            }
            using (var file = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                file.Write(protectedBytes, 0, protectedBytes.Length);
                file.Flush(true);
            }
        });
        for (int attempt = 0; ; attempt++)
        {
            if (MoveFileEx(temp,VaultPath,ReplaceExisting | WriteThrough)) return;
            int error = Marshal.GetLastWin32Error();
            if (attempt == 5 || (error != 5 && error != 32 && error != 33 && error != 1175))
                throw new IOException("Falha ao gravar o arquivo (" + error + "). " + new Win32Exception(error).Message);
            await Task.Delay(100 * (1 << attempt));
        }
    }

    private static string FileName(string value)
    {
        var name = Path.GetFileName(value);
        if (String.IsNullOrWhiteSpace(name) || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
            throw new InvalidDataException("Nome de ficheiro inválido.");
        return name;
    }

    private async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Origin + "index.html") return;
        string id = null;
        try
        {
            var cmd = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
            id = (string)cmd["id"];
            Guid parsed;
            if (!Guid.TryParse(id, out parsed)) return;
            object value = null;
            var core = browser.CoreWebView2;
            switch ((string)cmd["action"])
            {
                case "vault-open":
                    vaultRead = File.Exists(VaultPath) ? ProtectedData.Unprotect(File.ReadAllBytes(VaultPath), null, DataProtectionScope.CurrentUser) : null;
                    value = vaultRead == null ? 0 : vaultRead.Length;
                    break;
                case "vault-read":
                    var offset = Convert.ToInt32(cmd["data"]);
                    if (vaultRead == null || offset < 0 || offset >= vaultRead.Length) throw new IOException("Posição de leitura inválida.");
                    value = Convert.ToBase64String(vaultRead,offset,Math.Min(TransferSize,vaultRead.Length-offset));
                    break;
                case "vault-close":
                    vaultRead = null;
                    value = true;
                    break;
                case "upload-open":
                    var request = (Dictionary<string, object>)cmd["data"];
                    var size = Convert.ToInt32(request["length"]);
                    if (size < 0 || size > MaxTransfer || uploads.Count >= 2) throw new IOException("Capacidade de transferência excedida.");
                    uploads.Add((string)request["transfer"],new MemoryStream(size));
                    value = true;
                    break;
                case "upload-part":
                    var part = (Dictionary<string, object>)cmd["data"];
                    var upload = uploads[(string)part["transfer"]];
                    var chunk = Convert.FromBase64String((string)part["content"]);
                    if (chunk.Length > TransferSize || upload.Length + chunk.Length > upload.Capacity) throw new IOException("Bloco de transferência inválido.");
                    upload.Write(chunk,0,chunk.Length);
                    value = true;
                    break;
                case "upload-close":
                    var token = (string)cmd["data"];
                    MemoryStream open;
                    if (uploads.TryGetValue(token,out open)) { uploads.Remove(token); open.Dispose(); }
                    value = true;
                    break;
                case "upload-vault":
                    await WriteVault(UploadedBytes((Dictionary<string, object>)cmd["data"]));
                    value = true;
                    break;
                case "persist":
                    await WriteVault(Convert.FromBase64String((string)cmd["data"]));
                    value = true;
                    break;
                case "print":
                    core.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);
                    value = true;
                    break;
                case "pdf":
                case "save":
                case "upload-save":
                    if (outputOpen) throw new InvalidOperationException("Conclua a exportação em curso.");
                    outputOpen = true;
                    try
                    {
                        var data = (Dictionary<string, object>)cmd["data"];
                        bool pdf = (string)cmd["action"] == "pdf";
                        byte[] prepared = (string)cmd["action"] == "upload-save" ? UploadedBytes(data) : null;
                        string name = FileName((string)data["name"]);
                        using (var dialog = new SaveFileDialog { FileName = name, Filter = pdf ? "PDF A4|*.pdf" : "Ficheiro|*" + Path.GetExtension(name), OverwritePrompt = true })
                        {
                            value = dialog.ShowDialog(this) == DialogResult.OK;
                            if (!(bool)value) break;
                            if (pdf)
                            {
                                var settings = core.Environment.CreatePrintSettings();
                                settings.MediaSize = CoreWebView2PrintMediaSize.Custom;
                                settings.PageWidth = 210 / 25.4;
                                settings.PageHeight = 297 / 25.4;
                                settings.ShouldPrintHeaderAndFooter = false;
                                settings.ShouldPrintBackgrounds = true;
                                settings.MarginTop = settings.MarginBottom = settings.MarginLeft = settings.MarginRight = 0;
                                if (!await core.PrintToPdfAsync(dialog.FileName, settings)) throw new IOException("A exportação PDF falhou.");
                            }
                            else File.WriteAllBytes(dialog.FileName, prepared ?? Convert.FromBase64String((string)data["content"]));
                        }
                    }
                    finally { outputOpen = false; }
                    break;
                default:
                    throw new InvalidOperationException("Operação local desconhecida.");
            }
            Reply(id, value, null);
        }
        catch (Exception ex) { if (id != null) Reply(id, null, ex.Message); }
    }

    private byte[] UploadedBytes(Dictionary<string, object> data)
    {
        var token = (string)data["transfer"];
        using (var stream = uploads[token])
        {
            uploads.Remove(token);
            if (stream.Length != stream.Capacity) throw new IOException("Transferência incompleta.");
            return stream.GetBuffer();
        }
    }

    private void Reply(string id, object value, string error)
    {
        if (!IsDisposed && browser.CoreWebView2 != null)
            browser.CoreWebView2.PostWebMessageAsJson(json.Serialize(new { id, value, error }));
    }
}

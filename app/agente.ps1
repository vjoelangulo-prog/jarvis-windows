try { Start-Transcript -Path (Join-Path $env:LOCALAPPDATA 'jarvis_agente.log') -Force | Out-Null } catch {}
$ErrorActionPreference = 'Stop'
$web = 'https://vjoelangulo-prog.github.io'
$file = Join-Path $env:LOCALAPPDATA 'jarvis_pc_clave.txt'
if (!(Test-Path $file)) { [guid]::NewGuid().ToString('N') | Set-Content $file }
$key = (Get-Content $file -Raw).Trim()
Add-Type -Name K -Namespace J -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);'
$apps = @{ chrome='chrome'; spotify='spotify:'; youtube='https://www.youtube.com'; whatsapp='whatsapp:'; calculadora='calc'; bloc='notepad'; archivos='explorer' }
$keys = @{ play=0xB3; next=0xB0; prev=0xB1; subir=0xAF; bajar=0xAE; silencio=0xAD }
function Norm($t) { (([string]$t).Normalize('FormD') -replace '\p{Mn}','').ToLower().Trim() }
function Tecla($k,$n) { for ($i=0; $i -lt $n; $i++) { [J.K]::keybd_event($k,0,0,[UIntPtr]::Zero); [J.K]::keybd_event($k,0,2,[UIntPtr]::Zero); Start-Sleep -Milliseconds 10 } }
$apps['gmail']='https://mail.google.com'
$apps['drive']='https://drive.google.com'
$apps['descargas']='shell:Downloads'
$apps['documentos']='shell:Personal'
$apps['imagenes']='shell:My Pictures'
$apps['escritorio']='shell:Desktop'
function Ventanas($x) { @(Get-Process | Where-Object { $_.MainWindowTitle -and @('cmd','powershell','WindowsTerminal','conhost') -notcontains $_.ProcessName -and ((Norm $_.MainWindowTitle).Contains($x) -or (Norm $_.ProcessName).Contains($x)) }) }
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Win {
  delegate bool P(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  public static List<IntPtr> Browsers() {
    uint jar = 0;
    var r = new List<IntPtr>();
    EnumWindows((h, l) => {
      var c = new StringBuilder(64); GetClassName(h, c, 64);
      var t = new StringBuilder(512); GetWindowText(h, t, 512);
      var x = t.ToString().Replace(".", "").ToLower();
      if (IsWindowVisible(h) && c.ToString() == "Chrome_WidgetWin_1" && (x.EndsWith("chrome") || x.EndsWith("edge") || x.EndsWith("brave")) && x.Contains("jarvis")) { if (jar == 0) jar = Pid(h); }
      else if (IsWindowVisible(h) && c.ToString() == "Chrome_WidgetWin_1" && (x.EndsWith("chrome") || x.EndsWith("edge") || x.EndsWith("brave"))) r.Add(h);
      return true; }, IntPtr.Zero);
    if (jar != 0) r.RemoveAll(w => Pid(w) != jar);
    return r;
  }
}
'@
function Combo($codes) { foreach ($k in $codes) { [J.K]::keybd_event($k,0,0,[UIntPtr]::Zero) }; foreach ($k in $codes[($codes.Count-1)..0]) { [J.K]::keybd_event($k,0,2,[UIntPtr]::Zero) } }
$tabs = @{ nueva=@(0x11,0x54); cerrar=@(0x11,0x57); siguiente=@(0x11,0x09); anterior=@(0x11,0x10,0x09); recuperar=@(0x11,0x10,0x54) }
$script:found = @()
$okExt = '.pdf','.doc','.docx','.xls','.xlsx','.ppt','.pptx','.txt','.csv','.jpg','.jpeg','.png','.gif','.webp','.mp3','.wav','.m4a','.mp4','.mkv','.avi','.mov','.zip','.rar'
function Buscar($q) {
  $types = @{ pdf=@('.pdf'); word=@('.doc','.docx'); excel=@('.xls','.xlsx','.csv'); foto=@('.jpg','.jpeg','.png','.webp'); imagen=@('.jpg','.jpeg','.png','.webp','.gif'); video=@('.mp4','.mkv','.avi','.mov'); audio=@('.mp3','.wav','.m4a') }
  $ext = $okExt
  $words = @()
  foreach ($w in ((Norm $q) -split '\s+')) { if ($types.ContainsKey($w)) { $ext = $types[$w] } elseif ($w -and @('de','del','la','el','mi','un','una') -notcontains $w) { $words += $w } }
  if (!$words.Count) { return @() }
  $dirs = 'Desktop','MyDocuments','MyPictures','MyVideos','MyMusic' | ForEach-Object { [Environment]::GetFolderPath($_) }
  $dirs = @($dirs) + (Join-Path $env:USERPROFILE 'Downloads') | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
  @(Get-ChildItem -LiteralPath $dirs -Recurse -File -ErrorAction SilentlyContinue | Where-Object {
    $name = Norm $_.Name
    ($ext -contains $_.Extension.ToLower()) -and !($words | Where-Object { !$name.Contains($_) })
  } | Sort-Object LastWriteTime -Descending | Select-Object -First 5)
}
function Responder($r, $t) { $b = [Text.Encoding]::UTF8.GetBytes($t); $r.ContentType = 'text/plain; charset=utf-8'; $r.OutputStream.Write($b,0,$b.Length) }
$log = Join-Path $env:LOCALAPPDATA 'jarvis_orden.csv'
$down = Join-Path $env:USERPROFILE 'Downloads'
function Exacto($t) {
  $w = @((Norm $t) -split '[^a-z0-9]+' | Where-Object { $_.Length -ge 3 -and @('del','las','los','una') -notcontains $_ })
  if (!$w.Count) { return @() }
  $cond = ($w | ForEach-Object { "CONTAINS(*, '`"$_*`"')" }) -join ' AND '
  $paths = @()
  try {
    $cn = New-Object -ComObject ADODB.Connection
    $cn.Open("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
    $scope = $env:USERPROFILE.Replace("'","''")
    $rs = $cn.Execute("SELECT TOP 40 System.ItemPathDisplay FROM SystemIndex WHERE SCOPE='file:$scope' AND $cond ORDER BY System.DateModified DESC")
    while (!$rs.EOF) { $paths += [string]$rs.Fields.Item(0).Value; $rs.MoveNext() }
    $cn.Close()
  } catch { Write-Host "Indice de Windows no disponible: $_" }
  $r = @($paths | Where-Object { $_ -notlike '*\AppData\*' -and (Test-Path -LiteralPath $_ -PathType Leaf) } | ForEach-Object { Get-Item -LiteralPath $_ } | Where-Object { $okExt -contains $_.Extension.ToLower() })
  $r += @(Buscar $t)
  @($r | Sort-Object FullName -Unique | Sort-Object LastWriteTime -Descending | Select-Object -First 5)
}
function PorTema($t) {
  $t = (Norm $t) -replace '\b(y )?(ponlos |guardalos )?(en|a) (una|un|la)( sola| nueva)? carpeta\b.*$','' -replace '\b(un|una|unos|unas|todos|sobre)\b',' '
  $r = @(Exacto $t)
  if ($r.Count) { return $r }
  $w = @($t -split '[^a-z0-9]+' | Where-Object { $_.Length -ge 5 })
  $all = @(); foreach ($x in $w) { $all += @(Exacto $x) }
  @($all | Group-Object FullName | Sort-Object Count -Descending | Select-Object -First 5 | ForEach-Object { $_.Group[0] })
}
$script:idx = @{}; $script:sig = 0
function Texto($f) {
  try {
    $e = $f.Extension.ToLower()
    if ($e -eq '.txt' -or $e -eq '.csv') { $t = [string](Get-Content -LiteralPath $f.FullName -TotalCount 40) }
    elseif (@('.docx','.xlsx','.pptx') -contains $e -and $f.Length -lt 15MB) {
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      $z = [IO.Compression.ZipFile]::OpenRead($f.FullName); $t = ''
      foreach ($x in @($z.Entries | Where-Object { $_.FullName -match '^(word/document|xl/sharedStrings|ppt/slides/slide\d+)\.xml$' } | Select-Object -First 4)) { $sr = New-Object IO.StreamReader($x.Open()); $t += $sr.ReadToEnd() -replace '<[^>]+>',' '; $sr.Close() }
      $z.Dispose()
    } else { return '' }
    $t = ($t -replace '\s+',' ').Trim()
    $t.Substring(0, [Math]::Min(500, $t.Length))
  } catch { '' }
}
function EnIndice($words) {
  $hit = @{}
  try {
    $cn = New-Object -ComObject ADODB.Connection
    $cn.Open("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
    foreach ($w in $words) {
      $rs = $cn.Execute("SELECT TOP 60 System.ItemPathDisplay FROM SystemIndex WHERE CONTAINS(*, '`"$w*`"')")
      while (!$rs.EOF) { $p = [string]$rs.Fields.Item(0).Value; $hit[$p] = 1 + $hit[$p]; $rs.MoveNext() }
    }
    $cn.Close()
  } catch { Write-Host "Indice no disponible" }
  $hit
}
function Explorar($j) {
  $words = @($j.palabras | ForEach-Object { (Norm $_) -replace '[^a-z0-9 ]','' } | Where-Object { $_.Length -ge 3 } | Select-Object -First 8)
  $ext = @($j.tipos | Where-Object { $okExt -contains $_ }); if (!$ext.Count) { $ext = $okExt }
  $roots = @($env:USERPROFILE) + @([IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' -and $_.IsReady -and $_.Name -ne ($env:SystemDrive + '\') } | ForEach-Object { $_.Name })
  $hit = EnIndice $words
  $desde = if ([int]$j.dias -gt 0) { (Get-Date).AddDays(-[int]$j.dias) } else { [datetime]::MinValue }
  $all = foreach ($f in @(Get-ChildItem -LiteralPath $roots -Recurse -File -ErrorAction SilentlyContinue)) {
    if ($ext -notcontains $f.Extension.ToLower()) { continue }
    $when = if ($f.CreationTime -gt $f.LastWriteTime) { $f.CreationTime } else { $f.LastWriteTime }
    if ($when -lt $desde) { continue }
    $name = Norm $f.Name; $dir = Norm $f.DirectoryName; $score = [int]$hit[$f.FullName] * 2
    foreach ($w in $words) { if ($name.Contains($w)) { $score += 3 } elseif ($dir.Contains($w)) { $score++ } }
    if ($words.Count -and !$score) { continue }
    [pscustomobject]@{ f=$f; s=$score; d=$when }
  }
  $list = foreach ($x in @($all | Sort-Object -Property @{e='s';Descending=$true}, @{e='d';Descending=$true} | Select-Object -First 12)) {
    $script:sig++; $script:idx["$($script:sig)"] = $x.f.FullName
    @{ id="$($script:sig)"; nombre=$x.f.Name; carpeta=$x.f.DirectoryName; fecha=$x.d.ToString('yyyy-MM-dd HH:mm'); kb=[int]($x.f.Length/1KB); texto=[string](Texto $x.f) }
  }
  @{ r=@($list) } | ConvertTo-Json -Depth 4 -Compress
}
$h = New-Object System.Net.HttpListener
$h.Prefixes.Add('http://localhost:8765/')
$h.Start()
Write-Host "JARVIS PC 11 ENCENDIDO. No cierres esta ventana."
Write-Host "Tu clave (no la compartas): $key"
while ($true) {
  $c = $h.GetContext(); $q = $c.Request; $r = $c.Response
  try {
    $r.Headers.Add('Access-Control-Allow-Origin', $web)
    $r.Headers.Add('Access-Control-Allow-Headers', 'X-Token')
    $r.Headers.Add('Access-Control-Allow-Private-Network', 'true')
    if ($q.HttpMethod -eq 'OPTIONS') { $r.StatusCode = 204 }
    elseif ($q.Headers['Origin'] -ne $web -or $q.Headers['X-Token'] -cne $key) { $r.StatusCode = 403 }
    else {
      $a = [string]$q.QueryString['a']
      $n = [uri]::UnescapeDataString(([regex]::Match($q.RawUrl,'[?&]n=([^&]*)').Groups[1].Value))
      if ($a -eq 'abrir') {
        $x = Norm $n
        $all = @(Get-StartApps)
        $m = @($all | Where-Object { (Norm $_.Name) -eq $x })
        if (!$m -and !$apps.ContainsKey($x) -and $x.Length -ge 3) { $m = @($all | Where-Object { (Norm $_.Name).Contains($x) } | Sort-Object { $_.Name.Length }) }
        if ($m) { Start-Process ('shell:AppsFolder\' + $m[0].AppID) }
        elseif ($apps.ContainsKey($x)) { Start-Process $apps[$x] }
        else { $r.StatusCode = 404 }
      }
      elseif ($a -eq 'cerrar' -and (Norm $n) -eq 'calculadora') {
        $p = @(Get-Process -Name CalculatorApp,Calculator -ErrorAction SilentlyContinue)
        if ($p) { $p | Stop-Process -Force } else { $r.StatusCode = 404 }
      }
      elseif ($a -eq 'cerrar' -or $a -eq 'cambiar') {
        $x = Norm $n
        $w = @(); if ($x.Length -ge 3) { $w = Ventanas $x }
        if (!$w) { $r.StatusCode = 404 }
        elseif ($a -eq 'cerrar') { $w | ForEach-Object { [void]$_.CloseMainWindow() } }
        elseif (!(New-Object -ComObject WScript.Shell).AppActivate($w[0].Id)) { $r.StatusCode = 500 }
      }
      elseif ($a -eq 'buscar') { Start-Process ('https://www.google.com/search?q=' + [uri]::EscapeDataString($n)) }
      elseif ($a -eq 'tab' -and $tabs.ContainsKey($n)) {
        $w = [Win]::Browsers()
        if (!$w.Count) { $r.StatusCode = 409 }
        else {
          if ([Win]::IsIconic($w[0])) { [void][Win]::ShowWindow($w[0], 9) }
          Tecla 0x12 1
          [void][Win]::SetForegroundWindow($w[0])
          Start-Sleep -Milliseconds 250
          if ([Win]::GetForegroundWindow() -eq $w[0]) { Combo $tabs[$n] } else { $r.StatusCode = 500 }
        }
      }
      elseif ($a -eq 'archivo') {
        $script:found = @(Buscar $n)
        if (!$script:found.Count) { $r.StatusCode = 404 }
        elseif ($script:found.Count -eq 1) { Start-Process -FilePath $script:found[0].FullName; Responder $r ('Abriendo ' + $script:found[0].Name) }
        else { $i = 0; Responder $r (("Encontre estos. Di: abre el numero 1, 2...`n") + (($script:found | ForEach-Object { $i++; "$i. " + $_.Name }) -join "`n")) }
      }
      elseif ($a -eq 'numero') {
        $i = [int]$n - 1
        if ($i -ge 0 -and $i -lt $script:found.Count) { Start-Process -FilePath $script:found[$i].FullName; Responder $r ('Abriendo ' + $script:found[$i].Name) }
        else { $r.StatusCode = 404 }
      }
      elseif ($a -eq 'tema' -or $a -eq 'juntar') {
        $script:found = @(PorTema $n)
        if (!$script:found.Count) { $r.StatusCode = 404 }
        else {
          $i = 0; $list = ($script:found | ForEach-Object { $i++; "$i. " + $_.Name }) -join "`n"
          if ($a -eq 'tema') { Responder $r ("Encontre estos. Di: abre el numero 1, 2...`n" + $list) }
          else {
            $dir = Join-Path $down ('Jarvis - ' + ((Norm $n) -replace '\b(y )?(en|a) (una|un|la)( sola| nueva)? carpeta\b.*$','' -replace '[^a-z0-9 ]','').Trim())
            New-Item -ItemType Directory -Force -Path $dir | Out-Null
            $script:found | Where-Object { $_.DirectoryName -ne $dir } | ForEach-Object { $d = Join-Path $dir $_.Name; if (!(Test-Path -LiteralPath $d)) { Copy-Item -LiteralPath $_.FullName -Destination $d } }
            Start-Process explorer.exe ('"' + $dir + '"')
            Responder $r ("Copie estos a una carpeta en Descargas:`n" + $list)
          }
        }
      }
      elseif ($a -eq 'renombrar') {
        $p = $n -split '\|'
        $f = @(Buscar $p[0])
        $new = ([string]$p[1] -replace '[\\/:*?"<>|]','').Trim().TrimEnd('.')
        if (!$f.Count -or !$new) { $r.StatusCode = 404 }
        elseif ($f.Count -gt 1) { Responder $r ("Hay varios. Di el nombre mas completo:`n" + (($f | ForEach-Object { $_.Name }) -join "`n")) }
        elseif (Test-Path -LiteralPath (Join-Path $f[0].DirectoryName ($new + $f[0].Extension))) { Responder $r 'Ya existe un archivo con ese nombre.' }
        else { Rename-Item -LiteralPath $f[0].FullName -NewName ($new + $f[0].Extension); Responder $r ($f[0].Name + ' ahora se llama ' + $new + $f[0].Extension) }
      }
      elseif ($a -eq 'ordenar') {
        $tipos = @{ PDF=@('.pdf'); Word=@('.doc','.docx','.txt'); Excel=@('.xls','.xlsx','.csv'); PowerPoint=@('.ppt','.pptx'); Imagenes=@('.jpg','.jpeg','.png','.gif','.webp'); Videos=@('.mp4','.mkv','.avi','.mov'); Audios=@('.mp3','.wav','.m4a'); Comprimidos=@('.zip','.rar') }
        $moves = @()
        foreach ($f in @(Get-ChildItem -LiteralPath $down -File)) {
          foreach ($k in $tipos.Keys) {
            if ($tipos[$k] -contains $f.Extension.ToLower()) {
              $dir = Join-Path $down $k; New-Item -ItemType Directory -Force -Path $dir | Out-Null
              $d = Join-Path $dir $f.Name
              if (!(Test-Path -LiteralPath $d)) { Move-Item -LiteralPath $f.FullName -Destination $d; $moves += [pscustomobject]@{ De=$f.FullName; A=$d } }
            }
          }
        }
        if ($moves) { $moves | Export-Csv -LiteralPath $log -NoTypeInformation -Encoding UTF8 }
        Responder $r ("Ordene " + $moves.Count + " archivos en carpetas dentro de Descargas.")
      }
      elseif ($a -eq 'deshacer') {
        if (!(Test-Path -LiteralPath $log)) { $r.StatusCode = 404 }
        else {
          $c = 0
          Import-Csv -LiteralPath $log -Encoding UTF8 | ForEach-Object { if ((Test-Path -LiteralPath $_.A) -and !(Test-Path -LiteralPath $_.De)) { Move-Item -LiteralPath $_.A -Destination $_.De; $c++ } }
          Remove-Item -LiteralPath $log
          Responder $r ("Devolvi " + $c + " archivos a Descargas.")
        }
      }
      elseif ($a -eq 'explorar') { Responder $r (Explorar ($n | ConvertFrom-Json)) }
      elseif ($a -eq 'contenido') {
        $p = $script:idx[$n]
        if (!$p -or !(Test-Path -LiteralPath $p) -or (Get-Item -LiteralPath $p).Length -gt 25MB) { $r.StatusCode = 404 }
        else { $bytes = [IO.File]::ReadAllBytes($p); $r.ContentType = 'application/octet-stream'; $r.OutputStream.Write($bytes,0,$bytes.Length) }
      }
      elseif ($a -eq 'accion') {
        $j = $n | ConvertFrom-Json; $p = $script:idx[[string]$j.id]
        if (!$p -or !(Test-Path -LiteralPath $p)) { $r.StatusCode = 404 }
        else {
          $item = Get-Item -LiteralPath $p
          if ($j.op -eq 'abrir') { Start-Process -FilePath $p }
          elseif ($j.op -eq 'renombrar') {
            $new = ([string]$j.nombre -replace '[\\/:*?"<>|]','') -replace ([regex]::Escape($item.Extension) + '$'),''
            $dest = Join-Path $item.DirectoryName ($new.Trim() + $item.Extension)
            if (!$new.Trim() -or (Test-Path -LiteralPath $dest)) { $r.StatusCode = 409 } else { Move-Item -LiteralPath $p -Destination $dest; $script:idx[[string]$j.id] = $dest }
          }
          elseif ($j.op -eq 'copiar' -or $j.op -eq 'mover') {
            $sub = ([string]$j.destino -replace '[\\/:*?"<>|.]','').Trim(); if (!$sub) { $sub = 'Jarvis' }
            $dir = Join-Path $down $sub; New-Item -ItemType Directory -Force -Path $dir | Out-Null
            $dest = Join-Path $dir $item.Name
            if (Test-Path -LiteralPath $dest) { $r.StatusCode = 409 }
            elseif ($j.op -eq 'copiar') { Copy-Item -LiteralPath $p -Destination $dest }
            else { Move-Item -LiteralPath $p -Destination $dest; $script:idx[[string]$j.id] = $dest }
          }
          else { $r.StatusCode = 404 }
        }
      }
      elseif ($a -eq 'volumen') {
        $v = [Math]::Max(0, [Math]::Min(100, [int]$n))
        Tecla 0xAE 50
        Tecla 0xAF ([int][Math]::Round($v / 2))
      }
      elseif ($keys.ContainsKey($a)) {
        $c2 = 1; if ($a -eq 'subir' -or $a -eq 'bajar') { $c2 = 5 }
        Tecla $keys[$a] $c2
      }
      else { $r.StatusCode = 404 }
      Write-Host "Orden: $a $n ($($r.StatusCode))"
    }
  } catch { $r.StatusCode = 500; Write-Host "Error: $_" }
  $r.Close()
}

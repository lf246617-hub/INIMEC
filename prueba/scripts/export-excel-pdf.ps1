param(
    [string]$WorkbookPath,
    [string]$PdfPath,
    [Parameter(Mandatory = $true)][string]$ProcessInfoPath,
    [switch]$CleanupOnly
)

$ErrorActionPreference = 'Stop'

function Stop-OwnedExcel {
    if (-not (Test-Path -LiteralPath $ProcessInfoPath)) { return }
    $info = Get-Content -LiteralPath $ProcessInfoPath -Raw | ConvertFrom-Json
    $process = Get-Process -Id ([int]$info.pid) -ErrorAction SilentlyContinue
    if ($null -ne $process -and $process.ProcessName -eq 'EXCEL' -and
        $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $info.startTicks) {
        Stop-Process -Id $process.Id -Force
    }
}

if ($CleanupOnly) {
    Stop-OwnedExcel
    exit 0
}

if (-not [IO.Path]::IsPathRooted($WorkbookPath) -or -not [IO.Path]::IsPathRooted($PdfPath) -or
    [IO.Path]::GetExtension($WorkbookPath) -ine '.xlsx' -or [IO.Path]::GetExtension($PdfPath) -ine '.pdf') {
    throw 'Se requieren rutas absolutas de Excel y PDF.'
}
if (-not (Test-Path -LiteralPath $WorkbookPath -PathType Leaf)) { throw 'No existe el Excel que se quiere convertir.' }
if (Test-Path -LiteralPath $PdfPath) { throw 'El destino temporal PDF ya existe.' }

$excel = $null
$workbooks = $null
$book = $null
try {
    # Crear una instancia propia. Nunca usar GetActiveObject sobre el Excel del usuario.
    $existingExcelProcessIds = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $excel = New-Object -ComObject Excel.Application
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class InimecExcelWindow {
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint processId);
}
'@
    [uint32]$excelProcessId = 0
    [void][InimecExcelWindow]::GetWindowThreadProcessId([IntPtr]$excel.Hwnd, [ref]$excelProcessId)
    $ownedProcess = Get-Process -Id $excelProcessId
    # Solo un proceso nuevo puede ser terminado por la limpieza de un timeout.
    if ($ownedProcess.Id -notin $existingExcelProcessIds) {
        @{ pid = $ownedProcess.Id; startTicks = $ownedProcess.StartTime.ToUniversalTime().Ticks.ToString() } |
            ConvertTo-Json -Compress | Set-Content -LiteralPath $ProcessInfoPath -Encoding UTF8
    }
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.EnableEvents = $false
    $excel.AskToUpdateLinks = $false
    $excel.AutomationSecurity = 3 # msoAutomationSecurityForceDisable
    $workbooks = $excel.Workbooks
    $book = $workbooks.Open($WorkbookPath, 0, $true) # UpdateLinks=0, ReadOnly=true
    # Exportar el libro completo, respetando las áreas de impresión de cada hoja.
    $book.ExportAsFixedFormat(0, $PdfPath, 0, $true, $false)
    if (-not (Test-Path -LiteralPath $PdfPath -PathType Leaf)) { throw 'Excel no produjo el PDF.' }
} finally {
    if ($null -ne $book) {
        try { $book.Close($false) } catch {}
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($book)
    }
    if ($null -ne $workbooks) { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($workbooks) }
    if ($null -ne $excel) {
        try { $excel.Quit() } catch {}
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($excel)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}

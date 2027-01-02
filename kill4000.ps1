$procs = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

if (-not $procs) {
    Write-Host "No process is listening on port 4000."
    exit 0
}

Write-Host "Process(es) listening on port 4000: $($procs -join ', ')"
Write-Host "For a graceful shutdown, press Ctrl+C in the API terminal."
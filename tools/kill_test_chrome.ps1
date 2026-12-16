# Mata apenas os Chrome headless dos testes (perfis cdp-perfil/cdp-dbg), nunca o Chrome do utilizador.
$alvo = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
  Where-Object { $_.CommandLine -like '*cdp-perfil*' -or $_.CommandLine -like '*cdp-dbg*' }
if ($alvo) {
  $alvo | ForEach-Object {
    Write-Output ("A MATAR: " + $_.ProcessId)
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
} else {
  Write-Output "Nenhum Chrome de teste encontrado."
}
Start-Sleep -Seconds 1
$restam = (Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
  Where-Object { $_.CommandLine -like '*cdp-perfil*' -or $_.CommandLine -like '*cdp-dbg*' }).Count
Write-Output ("RESTAM: " + $restam)
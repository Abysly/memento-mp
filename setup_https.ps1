$ErrorActionPreference = 'Stop'

$rootPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$certDirectory = Join-Path $rootPath 'frontend\certs'
$leafPfxPath = Join-Path $certDirectory 'memento-dev.pfx'
$rootCerPath = Join-Path $certDirectory 'memento-local-root.cer'
$pfxPassword = ConvertTo-SecureString -String 'memento-dev' -AsPlainText -Force

New-Item -ItemType Directory -Path $certDirectory -Force | Out-Null

$lanAddress = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
  Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } |
  Select-Object -First 1 -ExpandProperty IPv4Address |
  Select-Object -First 1 -ExpandProperty IPAddress
if (-not $lanAddress) {
  Write-Error 'No active local IPv4 address was found. Connect to Wi-Fi and try again.'
}

$rootCertificate = New-SelfSignedCertificate `
  -Subject 'CN=Memento Local Development Root' `
  -CertStoreLocation 'Cert:\CurrentUser\My' `
  -KeyAlgorithm RSA `
  -KeyLength 2048 `
  -KeyExportPolicy Exportable `
  -KeyUsage CertSign, CRLSign, DigitalSignature `
  -TextExtension @('2.5.29.19={critical}{text}ca=1') `
  -NotAfter (Get-Date).AddYears(5)

$subjectAlternativeNames = "2.5.29.17={text}DNS=localhost&IPAddress=127.0.0.1&IPAddress=$lanAddress"
$serverCertificate = New-SelfSignedCertificate `
  -Subject 'CN=Memento Local Development' `
  -Signer $rootCertificate `
  -CertStoreLocation 'Cert:\CurrentUser\My' `
  -KeyAlgorithm RSA `
  -KeyLength 2048 `
  -KeyExportPolicy Exportable `
  -KeyUsage DigitalSignature, KeyEncipherment `
  -TextExtension @($subjectAlternativeNames, '2.5.29.37={text}1.3.6.1.5.5.7.3.1') `
  -NotAfter (Get-Date).AddYears(2)

Export-PfxCertificate -Cert $serverCertificate -FilePath $leafPfxPath -Password $pfxPassword -Force | Out-Null
Export-Certificate -Cert $rootCertificate -FilePath $rootCerPath -Force | Out-Null
Import-Certificate -FilePath $rootCerPath -CertStoreLocation 'Cert:\CurrentUser\Root' | Out-Null

Write-Host ''
Write-Host 'Memento HTTPS certificate is ready.' -ForegroundColor Green
Write-Host "This computer trusts it. For your phone, open this certificate file on the phone and install it as a CA certificate:"
Write-Host $rootCerPath -ForegroundColor Cyan
Write-Host "Then open https://${lanAddress}:5173 on the phone. Keep your phone and computer on the same Wi-Fi."

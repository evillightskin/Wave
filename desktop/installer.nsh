; Extra steps for the Wave installer (electron-builder adds this file by itself).

; 1) Wave can be open without a window (hidden widget, panic key, or started with Windows).
;    Instead of asking "Wave is running. Click OK to close it.", the installer closes it by itself.
;    Only the program called exactly Wave.exe is closed, never this installer ("Wave Setup.exe").
!macro customCheckAppRunning
  DetailPrint "Closing Wave if it is open..."
  nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "Wave.exe" /FI "USERNAME eq %USERNAME%"`
  Pop $R0
  Sleep 1000
!macroend

; 1b) Before anything else: close Wave, and don't run the OLD version's uninstaller at all.
;    Uninstallers made by older Wave installers can get stuck on "Wave cannot be closed. Please close it manually and
;    click Retry" (a known electron-builder problem: Retry repeats forever). Without the old uninstall entry the new
;    installer simply writes the new files over the old ones, then makes a fresh uninstall entry of its own.
!macro customInit
  nsExec::Exec `"$SYSDIR\cmd.exe" /c taskkill /F /T /IM "Wave.exe" /FI "USERNAME eq %USERNAME%"`
  Pop $R0
  Sleep 800
  !ifdef UNINSTALL_REGISTRY_KEY
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
  !else ifdef UNINSTALL_APP_KEY
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "QuietUninstallString"
  !endif
  !ifdef UNINSTALL_REGISTRY_KEY_2
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "QuietUninstallString"
  !endif
!macroend

; 2) If the old version's own uninstaller stops early, carry on: the new files simply replace the old ones.
!macro customUnInstallCheck
  ${if} $R0 != 0
    DetailPrint "The old version was not removed first - installing over it."
  ${endIf}
  ClearErrors
!macroend
!macro customUnInstallCheckCurrentUser
  !insertmacro customUnInstallCheck
!macroend

; 3) Windows remembers the name it first saw for an app and keeps showing it in the taskbar menu and tooltip.
;    Older copies of Wave had a long description there, so forget the remembered name: Windows then reads "Wave" again.
; 4) Check that Wave's program file is really there. New programs that aren't signed can be removed by Windows Security
;    (or another antivirus) right after they're installed: that left a blank icon and a Wave that couldn't be found.
;    Instead of that, say what happened and open the page where it can be allowed.
; 5) Afterwards, tell Windows that shortcuts and icons changed, so Start and search show Wave with its icon right away.
!macro customInstall
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.FriendlyAppName"
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.ApplicationCompany"
  Sleep 1500
  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Wave was installed, but Windows Security (or your antivirus) removed Wave.exe straight away.$\r$\n$\r$\nIn Windows Security, open Virus & threat protection > Protection history, pick the Wave entry and choose Actions > Allow (or Restore). Then run this installer again." /SD IDOK
    ExecShell "open" "windowsdefender://threat"
  ${EndIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

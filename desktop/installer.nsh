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
!macro customInstall
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.FriendlyAppName"
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.ApplicationCompany"
!macroend

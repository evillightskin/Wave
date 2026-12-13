; Extra steps for the Wave installer (electron-builder adds this file by itself).
; Windows remembers the name it first saw for an app and keeps showing it in the taskbar menu and tooltip.
; Older copies of Wave had a long description there, so forget the remembered name: Windows then reads "Wave" again.
!macro customInstall
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.FriendlyAppName"
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "$INSTDIR\Wave.exe.ApplicationCompany"
!macroend

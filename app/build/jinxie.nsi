; Jinxie and the Gadget Pack: Windows installer (per user, no admin rights needed).
; Built by build/make-installer.js (npm run dist) from the files electron-builder puts in dist/win-unpacked.
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64
RequestExecutionLevel user
ManifestDPIAware true

!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"

!define APPNAME "Jinxie"
!define EXE "Jinxie.exe"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Jinxie"
!define RUNKEY "Software\Microsoft\Windows\CurrentVersion\Run"

Name "${APPNAME}"
BrandingText "Jinxie and the Gadget Pack ${VERSION}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Jinxie"
InstallDirRegKey HKCU "${UNINSTKEY}" "InstallLocation"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Jinxie"
VIAddVersionKey "FileDescription" "Jinxie Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Jinxie and the Gadget Pack characters (c) their creator"

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install Jinxie and the Gadget Pack"
!define MUI_WELCOMEPAGE_TEXT "Jinxie and her friends float on your desktop and speak up when Claude Code asks a question, finishes a job or hits an error.$\r$\n$\r$\nThey can also react to Windows events and other apps' notifications. Everything stays on this PC.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start Jinxie now"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Jinxie needs 64-bit Windows 10 or later."
    Abort
  ${EndIf}
FunctionEnd

Section "Jinxie" SecMain
  SectionIn RO
  ; close a running copy so its files can be replaced
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  ; an update replaces the app files completely (settings live in %APPDATA% and are kept)
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Jinxie.exe"

  CreateShortcut "$SMPROGRAMS\Jinxie.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortcut "$DESKTOP\Jinxie.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0

  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "Jinxie and the Gadget Pack"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "Gadget Pack"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Jinxie.exe"'
  WriteRegStr HKCU "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Uninstall Jinxie.exe" /S'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "EstimatedSize" ${SIZEKB}
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  ; take Jinxie's hooks back out of Claude Code's settings, and the "Start with Windows" entry
  ExecWait '"$INSTDIR\${EXE}" --disconnect-claude'
  DeleteRegValue HKCU "${RUNKEY}" "Jinxie"
  Delete "$SMPROGRAMS\Jinxie.lnk"
  Delete "$DESKTOP\Jinxie.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  ; settings in %APPDATA%\jinxie-desktop-pet are kept, so a reinstall remembers them
SectionEnd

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
; written by the app when it hides other apps' pop-up banners (src/banners.js)
!define BANNER_BACKUP "$APPDATA\jinxie-desktop-pet\banner-backup.json"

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

  ; Optional, and only with the person's yes: hide other apps' pop-up banners so the Pack announces them.
  ; Not asked again if they are already hidden, and never done in a silent install.
  ${IfNot} ${FileExists} "${BANNER_BACKUP}"
    MessageBox MB_YESNO|MB_ICONQUESTION "Hide other apps' pop-up banners?$\r$\n$\r$\nJinxie and the Gadget Pack can tell you about new notifications instead of Windows popping up banners in the corner of your screen.$\r$\n$\r$\nNotifications stay on and still collect in the notification center, and Do Not Disturb is not changed. Your current settings are backed up first. You can turn banners back on any time from Jinxie's tray menu, or when you uninstall.$\r$\n$\r$\nThe change shows fully after you sign out and back in." /SD IDNO IDNO skip_banners
    ExecWait '"$INSTDIR\${EXE}" --banners-off'
    skip_banners:
  ${EndIf}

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
  ; if Jinxie hid other apps' pop-up banners, offer to put them back (yes by default, and in a silent uninstall)
  ${If} ${FileExists} "${BANNER_BACKUP}"
    MessageBox MB_YESNO|MB_ICONQUESTION "Jinxie hid other apps' pop-up banners. Turn them back on the way they were?" /SD IDYES IDNO keep_banners
    ExecWait '"$INSTDIR\${EXE}" --banners-on'
    keep_banners:
  ${EndIf}
  DeleteRegValue HKCU "${RUNKEY}" "Jinxie"
  Delete "$SMPROGRAMS\Jinxie.lnk"
  Delete "$DESKTOP\Jinxie.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  ; settings in %APPDATA%\jinxie-desktop-pet are kept, so a reinstall remembers them
SectionEnd

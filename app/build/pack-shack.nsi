; Pack Shack (Jinxie and the Gadget Pack): Windows installer (per user, no admin rights needed), in Gadget Pack colors.
; Built by build/make-installer.js (npm run dist) from the files electron-builder puts in dist/win-unpacked.
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64
RequestExecutionLevel user
ManifestDPIAware true

!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"

!define APPNAME "Pack Shack"
!define EXE "Pack Shack.exe"
; Up to 1.12.4 the app was called Jinxie. Its Apps entry, Start with Windows entry and settings folder keep their
; old internal names, so an update replaces the old app instead of adding a second one and nothing is lost.
!define OLDEXE "Jinxie.exe"
!define OLDDIR "$LOCALAPPDATA\Programs\Jinxie"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Jinxie"
!define RUNKEY "Software\Microsoft\Windows\CurrentVersion\Run"
; written by the app when it hides other apps' pop-up banners (src/banners.js)
!define BANNER_BACKUP "$APPDATA\jinxie-desktop-pet\banner-backup.json"

Name "${APPNAME}"
BrandingText "Pack Shack ${VERSION}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Pack Shack"
InstallDirRegKey HKCU "${UNINSTKEY}" "InstallLocation"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Pack Shack"
VIAddVersionKey "FileDescription" "Pack Shack Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Jinxie and the Gadget Pack characters (c) their creator"

; uninstall: the "clear game progress and position" choice (see un.ForgetPage)
Var ForgetBox
Var ForgetProgress ; ${BST_CHECKED} when the person ticked the box (never in a silent uninstall)
Var KeptText
Var NewInstall ; "1" when no version is installed yet, so this isn't an update
Var OldInstall ; where a version called Jinxie is installed, if there is one

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING

; ---------- Gadget Pack skin: post-cyberpunk neon instead of the stock Windows look ----------
; Bitmaps come from build/art/make-installer-art.py (made from the app's own art).
; Colors match the app's splash and mini-games: ink #0B0618, pink #FF4FD8, cyan #3CF0FF.
!define INK "0B0618"
!define PANEL "140A2A"
!define FG "F4EAFF"
SetFont "Bahnschrift" 9
!define MUI_BGCOLOR "${INK}"
!define MUI_TEXTCOLOR "${FG}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ART}\welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${ART}\uninstall.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${ART}\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "${ART}\header.bmp"
!define MUI_HEADER_TRANSPARENT_TEXT
!define MUI_CUSTOMFUNCTION_GUIINIT SkinWindow
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.SkinWindow
!define MUI_INSTFILESPAGE_COLORS "${FG} ${PANEL}"
!define MUI_INSTFILESPAGE_PROGRESSBAR "smooth"

!define MUI_WELCOMEPAGE_TITLE "The Gadget Pack is moving in!"
!define MUI_WELCOMEPAGE_TITLE_3LINES
!define MUI_WELCOMEPAGE_TEXT "Howdy, pally! Welcome to Pack Shack. Jinxie and the Gadget Pack float on your desktop and speak up when Claude Code asks a question, finishes a job or hits an error.$\r$\n$\r$\nThey can also keep watch over Windows events and other apps' notifications, and they bring a couple of mini-games along. Everything stays on this PC.$\r$\n$\r$\nClick Next to set up base."
!define MUI_PAGE_CUSTOMFUNCTION_SHOW SkinWelcome
!insertmacro MUI_PAGE_WELCOME

!define MUI_PAGE_HEADER_TEXT "Pick the Pack's hideout"
!define MUI_PAGE_HEADER_SUBTEXT "Where should the Gadget Pack set up base?"
!define MUI_DIRECTORYPAGE_TEXT_TOP "Pack Shack will move into this folder. It's just for you, so no admin rights are needed. To pick another folder, click Browse."
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Hideout folder"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW SkinInner
!insertmacro MUI_PAGE_DIRECTORY

!define MUI_PAGE_HEADER_TEXT "Booting the Gadget Pack..."
!define MUI_PAGE_HEADER_SUBTEXT "Hang tight while the Pack unpacks its gadgets."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "All gadgets unpacked!"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "The Gadget Pack is ready to roll."
!define MUI_PAGE_CUSTOMFUNCTION_SHOW SkinInner
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "The Gadget Pack has got your back!"
!define MUI_FINISHPAGE_TITLE_3LINES
!define MUI_FINISHPAGE_TEXT "Jinxie and the Gadget Pack are all set up. You'll find them in the Start menu and on your desktop.$\r$\n$\r$\nEach time they start, they say hello with a short intro. You can change that under Start-up intro in the tray menu."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start Pack Shack now"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW SkinFinish
!insertmacro MUI_PAGE_FINISH

!define MUI_PAGE_HEADER_TEXT "Pack up the Pack Shack?"
!define MUI_PAGE_HEADER_SUBTEXT "Jinxie and the gang will leave this PC."
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.SkinInner
!insertmacro MUI_UNPAGE_CONFIRM
; Optional: clear saved mini-game progress and where the lead stood on screen (off by default).
UninstPage custom un.ForgetPage un.ForgetLeave
!define MUI_PAGE_HEADER_TEXT "Packing up..."
!define MUI_PAGE_HEADER_SUBTEXT "The Pack is gathering its gadgets."
!define MUI_UNINSTFILESPAGE_FINISHHEADER_TEXT "See ya, pally!"
!define MUI_UNINSTFILESPAGE_FINISHHEADER_SUBTEXT "$KeptText"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.SkinInner
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; ---------- uninstall: offer to clear saved game progress and the lead's screen position ----------

Function un.onInit
  StrCpy $ForgetProgress ${BST_UNCHECKED}
  StrCpy $KeptText "Jinxie and the Gadget Pack are packed up. Your settings were kept, in case they come back."
FunctionEnd

Function un.ForgetPage
  !insertmacro MUI_HEADER_TEXT "Leave a trail behind?" "Choose what the Pack remembers if it ever comes back."
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateLabel} 0 0 100% 40u "Pack Shack keeps your settings on this PC after an uninstall, so a reinstall picks up right where you left off.$\r$\n$\r$\nYou can wipe the slate clean for these instead:"
  Pop $1
  ${NSD_CreateCheckbox} 0 48u 100% 12u "Delete mini-game progress and the lead's last screen position"
  Pop $ForgetBox
  ${NSD_SetState} $ForgetBox $ForgetProgress
  ${NSD_CreateLabel} 12u 64u -12u 44u "Clears solved Robotown Case Files, your Delta Hack level and best times, and where the lead stood on your screen. Your other settings (voice, lead, game sounds and the rest) are kept."
  Pop $2
  ; the Pack's colors (the same as un.SkinInner, done here because nsDialogs makes the page after the show callback)
  SetCtlColors $0 "${FG}" "${PANEL}"
  SetCtlColors $1 "${FG}" "${PANEL}"
  SetCtlColors $2 "B07CFF" "${PANEL}"
  System::Call 'uxtheme::SetWindowTheme(p $ForgetBox, w " ", w " ")'
  SetCtlColors $ForgetBox "3CF0FF" "${PANEL}"
  nsDialogs::Show
FunctionEnd

Function un.ForgetLeave
  ${NSD_GetState} $ForgetBox $ForgetProgress
  ${If} $ForgetProgress == ${BST_CHECKED}
    StrCpy $KeptText "Jinxie and the Gadget Pack are packed up. Game progress and the lead's spot are cleared; your other settings were kept."
  ${Else}
    StrCpy $KeptText "Jinxie and the Gadget Pack are packed up. Your settings were kept, in case they come back."
  ${EndIf}
FunctionEnd

; The skin's functions, for the installer and (with an "un." prefix) the uninstaller.
!macro SKIN_FUNCTIONS UN
  ; the outer window: dark background and branding line
  Function ${UN}SkinWindow
    SetCtlColors $HWNDPARENT "${FG}" "${INK}"
    GetDlgItem $0 $HWNDPARENT 1028
    SetCtlColors $0 /BRANDING "B07CFF" "${INK}"
    GetDlgItem $0 $HWNDPARENT 1256
    SetCtlColors $0 /BRANDING "B07CFF" "${INK}"
  FunctionEnd

  ; colors every control on the inner page ($0 = its window); push buttons keep the Windows look
  Function ${UN}SkinChildren
    Push $1
    Push $2
    Push $3
    StrCpy $1 0
    loop:
      FindWindow $1 "" "" $0 $1
      IntCmp $1 0 done
      System::Call 'user32::GetClassNameW(p r1, w .r2, i 64)'
      StrCmp $2 "Button" button
      StrCmp $2 "msctls_progress32" progress
      StrCmp $2 "SysListView32" list
      SetCtlColors $1 "${FG}" "${PANEL}"
      Goto loop
    button:
      System::Call 'user32::GetWindowLongW(p r1, i -16) i .r3'
      IntOp $3 $3 & 0xF
      IntCmp $3 1 loop loop ; BS_PUSHBUTTON / BS_DEFPUSHBUTTON
      ; check boxes and group boxes: drop the theme so they take the Pack's colors
      System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
      SetCtlColors $1 "${FG}" "${PANEL}"
      Goto loop
    progress:
      ; a neon bar: pink on deep violet (COLORREF is 0xBBGGRR)
      System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
      SendMessage $1 0x409 0 0xD84FFF  ; PBM_SETBARCOLOR
      SendMessage $1 0x2001 0 0x1F0610 ; PBM_SETBKCOLOR
      Goto loop
    list:
      SendMessage $1 0x1001 0 0x2A0A14 ; LVM_SETBKCOLOR
      SendMessage $1 0x1026 0 0x2A0A14 ; LVM_SETTEXTBKCOLOR
      SendMessage $1 0x1024 0 0xFFEAF4 ; LVM_SETTEXTCOLOR
      Goto loop
    done:
    Pop $3
    Pop $2
    Pop $1
  FunctionEnd

  Function ${UN}SkinInner
    FindWindow $0 "#32770" "" $HWNDPARENT
    SetCtlColors $0 "${FG}" "${PANEL}"
    Call ${UN}SkinChildren
  FunctionEnd
!macroend
!insertmacro SKIN_FUNCTIONS ""
!insertmacro SKIN_FUNCTIONS "un."

Function SkinWelcome
  SetCtlColors $mui.WelcomePage "${FG}" "${INK}"
  CreateFont $1 "Bahnschrift SemiBold" 15 600
  SendMessage $mui.WelcomePage.Title ${WM_SETFONT} $1 1
  SetCtlColors $mui.WelcomePage.Title "FF4FD8" "${INK}"
FunctionEnd

Var FinishArt
Function SkinFinish
  SetCtlColors $mui.FinishPage "${FG}" "${INK}"
  CreateFont $1 "Bahnschrift SemiBold" 15 600
  SendMessage $mui.FinishPage.Title ${WM_SETFONT} $1 1
  SetCtlColors $mui.FinishPage.Title "3CF0FF" "${INK}"
  ; the finish page gets its own picture ("Got your back!")
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\finish.bmp" $FinishArt
  ; a themed check box ignores text colors, so drop its theme to keep the text readable on the dark page
  System::Call 'uxtheme::SetWindowTheme(p $mui.FinishPage.Run, w " ", w " ")'
  SetCtlColors $mui.FinishPage.Run "${FG}" "${INK}"
FunctionEnd

Function .onInit
  InitPluginsDir
  File "/oname=$PLUGINSDIR\finish.bmp" "${ART}\finish.bmp"
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Pack Shack needs 64-bit Windows 10 or later."
    Abort
  ${EndIf}
  ; updating from a version called Jinxie: move out of its default folder, but stay in a folder the person picked
  ${If} $INSTDIR == "${OLDDIR}"
    StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Pack Shack"
  ${EndIf}
FunctionEnd

; ---------- updating from a version called Jinxie ----------

Function FindOldInstall
  StrCpy $OldInstall ""
  ReadRegStr $0 HKCU "${UNINSTKEY}" "InstallLocation"
  ${If} $0 != ""
  ${AndIf} ${FileExists} "$0\${OLDEXE}"
    StrCpy $OldInstall $0
  ${EndIf}
FunctionEnd

; Runs once the new files are in place. The old uninstaller isn't used, because it would also disconnect Claude Code
; and bring back hidden banners. Only the app's own files go, so anything else in that folder is left alone.
Function RemoveOldInstall
  ${If} $OldInstall == ""
    Return
  ${EndIf}
  Delete "$OldInstall\${OLDEXE}"
  Delete "$OldInstall\Uninstall Jinxie.exe"
  ${If} $OldInstall != $INSTDIR
    RMDir /r "$OldInstall\resources"
    RMDir /r "$OldInstall\locales"
!include "${FILELIST}"
    RMDir "$OldInstall"
  ${EndIf}
  Delete "$SMPROGRAMS\Jinxie.lnk"
  Delete "$DESKTOP\Jinxie.lnk"
  ; Start with Windows was on: point it at the new program (Windows remembers by name if it was switched off)
  ReadRegStr $0 HKCU "${RUNKEY}" "Jinxie"
  ${If} $0 != ""
    WriteRegStr HKCU "${RUNKEY}" "Jinxie" '"$INSTDIR\${EXE}" --at-login'
  ${EndIf}
FunctionEnd

Section "Pack Shack" SecMain
  SectionIn RO
  ; close a running copy so its files can be replaced
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  nsExec::Exec 'taskkill /IM "${OLDEXE}" /F'
  Sleep 800
  ; an update replaces the app files completely (settings live in %APPDATA% and are kept)
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  ; the uninstaller removes this entry, so a reinstall counts as new
  StrCpy $NewInstall ""
  ReadRegStr $0 HKCU "${UNINSTKEY}" "UninstallString"
  ${If} $0 == ""
    StrCpy $NewInstall "1"
  ${EndIf}
  Call FindOldInstall
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Pack Shack.exe"
  Call RemoveOldInstall

  ; a new install plays the story intro on its first start, even if settings kept from an earlier one say it was seen
  ${If} $NewInstall == "1"
    ExecWait '"$INSTDIR\${EXE}" --new-install'
  ${EndIf}

  ; Optional, and only with the person's yes: hide other apps' pop-up banners so the Pack announces them.
  ; Not asked again if they are already hidden, and never done in a silent install.
  ${IfNot} ${FileExists} "${BANNER_BACKUP}"
    MessageBox MB_YESNO|MB_ICONQUESTION "Hide other apps' pop-up banners?$\r$\n$\r$\nJinxie and the Gadget Pack can tell you about new notifications instead of Windows popping up banners in the corner of your screen.$\r$\n$\r$\nNotifications stay on and still collect in the notification center, and Do Not Disturb is not changed. Your current settings are backed up first. You can turn banners back on any time from the tray menu, or when you uninstall.$\r$\n$\r$\nThe change shows fully after you sign out and back in." /SD IDNO IDNO skip_banners
    ExecWait '"$INSTDIR\${EXE}" --banners-off'
    skip_banners:
  ${EndIf}

  CreateShortcut "$SMPROGRAMS\Pack Shack.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortcut "$DESKTOP\Pack Shack.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0

  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "Pack Shack"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "Gadget Pack"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Pack Shack.exe"'
  WriteRegStr HKCU "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Uninstall Pack Shack.exe" /S'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "EstimatedSize" ${SIZEKB}
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  ; take Pack Shack's hooks back out of Claude Code's settings, and the "Start with Windows" entry
  ExecWait '"$INSTDIR\${EXE}" --disconnect-claude'
  ; if Pack Shack hid other apps' pop-up banners, offer to put them back (yes by default, and in a silent uninstall)
  ${If} ${FileExists} "${BANNER_BACKUP}"
    MessageBox MB_YESNO|MB_ICONQUESTION "Pack Shack hid other apps' pop-up banners. Turn them back on the way they were?" /SD IDYES IDNO keep_banners
    ExecWait '"$INSTDIR\${EXE}" --banners-on'
    keep_banners:
  ${EndIf}
  ; only if the person ticked the box: clear mini-game progress and the lead's last screen position
  ${If} $ForgetProgress == ${BST_CHECKED}
    ExecWait '"$INSTDIR\${EXE}" --forget-progress'
  ${EndIf}
  DeleteRegValue HKCU "${RUNKEY}" "Jinxie"
  Delete "$SMPROGRAMS\Pack Shack.lnk"
  Delete "$DESKTOP\Pack Shack.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  ; other settings in %APPDATA%\jinxie-desktop-pet are kept, so a reinstall remembers them
SectionEnd

Unicode true
!include "LogicLib.nsh"
!include "data-location.nsh"
Icon "assets\icon.ico"
UninstallIcon "assets\icon.ico"
Name "XCPC Hub"
OutFile "release\XCPC-Hub-1.0.0-x64.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\XCPC Hub"
SetCompressor zlib
AllowSkipFiles off
!include "Sections.nsh"

Page directory DirectoryPre "" ChooseDestination
Page components
Page instfiles
UninstPage components
UninstPage uninstConfirm
UninstPage instfiles
!include "FileFunc.nsh"
DirText "请选择安装位置。若所选目录已有其他文件，将使用其中的 XCPC Hub 子目录。"

; Accept empty folders and existing XCPC Hub installations only.
Function CheckDestination
  StrCpy $2 0
  IfFileExists "$INSTDIR\Uninstall.exe" 0 inspect
  IfFileExists "$INSTDIR\resources\app\out\main.cjs" 0 inspect
  IfFileExists "$INSTDIR\electron.exe" accepted
inspect:
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*"
  IfErrors accepted
nextItem:
  StrCmp $1 "." skip
  StrCmp $1 ".." skip
  FindClose $0
  Return
skip:
  FindNext $0 $1
  IfErrors 0 nextItem
  FindClose $0
accepted:
  StrCpy $2 1
FunctionEnd

Function ChooseDestination
  ; The directory page already supplies an absolute path, including new folders.
  StrCmp $INSTDIR "" failed
  StrCpy $7 $INSTDIR 2 1
  StrCmp $7 ":\" validPath
  StrCpy $7 $INSTDIR 2
  StrCmp $7 "\\" validPath failed
validPath:
  ReadRegStr $3 HKCU "${DATAKEY}" "DataLocation"
  ${If} $3 != ""
    StrCpy $3 "$3\"
    StrLen $4 $3
    StrCpy $5 "$INSTDIR\" $4
    StrCmp $5 $3 protected
    StrCmp "$INSTDIR\XCPC Hub\" $3 protected
  ${EndIf}
  StrCpy $3 "$LOCALAPPDATA\XCPC Hub\"
  StrLen $4 $3
  StrCpy $5 "$INSTDIR\" $4
  StrCmp $5 $3 protected
  Call CheckDestination
  StrCmp $2 1 writable
  ${GetFileName} "$INSTDIR" $6
  StrCmp $6 "XCPC Hub" occupied
  StrCpy $INSTDIR "$INSTDIR\XCPC Hub"
  StrCpy $5 "$INSTDIR\" $4
  StrCmp $5 $3 protected
  Call CheckDestination
  StrCmp $2 1 writable
occupied:
  MessageBox MB_OK|MB_ICONEXCLAMATION "目标文件夹已有其他文件，请选择空文件夹或原 XCPC Hub 安装目录。"
  Abort
protected:
  MessageBox MB_OK|MB_ICONEXCLAMATION "此路径用于保存 XCPC Hub 用户数据，请选择其他位置。"
  Abort
writable:
  ClearErrors
  CreateDirectory "$INSTDIR"
  IfErrors failed
  GetTempFileName $0 "$INSTDIR"
  IfErrors failed
  Delete "$0"
  Return
failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "无法写入 $INSTDIR，请选择有写入权限的目录。"
  Abort
FunctionEnd
LoadLanguageFile "${NSISDIR}\Contrib\Language files\SimpChinese.nlf"
!macro CheckWritable relative
  StrCpy $3 "$INSTDIR\${relative}"
  ${If} ${FileExists} "$3"
    System::Call 'kernel32::CreateFileW(w r3, i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r4'
    StrCmp $4 -1 busy
    System::Call 'kernel32::CloseHandle(p r4)'
  ${EndIf}
!macroend

Section "XCPC Hub 主程序"
SectionIn RO
Call ChooseDestination
ClearErrors
checkLocks:
  ClearErrors
  !insertmacro CheckWritable "electron.exe"
  !insertmacro CheckWritable "resources.pak"
  !insertmacro CheckWritable "icudtl.dat"
  !insertmacro CheckWritable "libEGL.dll"
  !insertmacro CheckWritable "libGLESv2.dll"
  !insertmacro CheckWritable "resources\python\python.exe"
  !insertmacro CheckWritable "resources\python\python312.dll"
  Goto ready
busy:
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "文件正在使用或无法写入：$\r$\n$3$\r$\n$\r$\n请右键系统托盘中的 XCPC Hub，选择“退出”，再点击“重试”继续安装。若已退出，请检查写入权限。" /SD IDCANCEL IDRETRY retryLocks
  SetErrorLevel 1
  Abort "安装已取消。"
retryLocks:
  Sleep 700
  Goto checkLocks
ready:
  ClearErrors
SetOverwrite on
SetOutPath "$INSTDIR"
ClearErrors
File /r "runtime\app\*"
IfErrors 0 filesReady
MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "文件未能全部写入。请检查文件占用、磁盘空间及权限，再重试。" /SD IDCANCEL IDRETRY retryLocks
SetErrorLevel 1
Abort "程序文件未能完整安装。"
filesReady:
Delete "$DESKTOP\XCPC Hub.lnk"
Delete "$SMSTARTUP\XCPC Hub.lnk"
ClearErrors
CreateShortcut "$SMPROGRAMS\XCPC Hub.lnk" "$INSTDIR\electron.exe" "" "$INSTDIR\resources\icon.ico" 0
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub" "DisplayVersion" "1.0.0"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub" "DisplayIcon" "$INSTDIR\resources\icon.ico,0"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub" "InstallLocation" "$INSTDIR"
WriteUninstaller "$INSTDIR\Uninstall.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub" "DisplayName" "XCPC Hub"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "创建桌面快捷方式" SEC_DESKTOP
CreateShortcut "$DESKTOP\XCPC Hub.lnk" "$INSTDIR\electron.exe" "" "$INSTDIR\resources\icon.ico" 0
SectionEnd
Section /o "登录 Windows 后自动启动 XCPC Hub" SEC_START
CreateShortcut "$SMSTARTUP\XCPC Hub.lnk" "$INSTDIR\electron.exe" "" "$INSTDIR\resources\icon.ico" 0
SectionEnd
Section /o "un.同时清除账号、设置、提交缓存及抽题数据" SEC_DATA
SectionEnd
Section "un.XCPC Hub 主程序"
SectionIn RO
; Protect a running instance before either confirmation has side effects.
uninstall_check_running:
IfFileExists "$INSTDIR\electron.exe" 0 confirm
ClearErrors
FileOpen $0 "$INSTDIR\electron.exe" a
IfErrors 0 not_running
MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "XCPC Hub 正在运行。请先从系统托盘退出应用，然后选择“重试”继续卸载，或选择“取消”暂不卸载。" /SD IDCANCEL IDOK uninstall_check_running IDCANCEL uninstall_cancelled
Goto uninstall_check_running
not_running:
FileClose $0
confirm:
SectionGetFlags ${SEC_DATA} $1
IntOp $1 $1 & ${SF_SELECTED}
StrCmp $1 0 keep
MessageBox MB_YESNO|MB_DEFBUTTON2 "确认卸载并永久删除账号、设置、提交缓存与抽题数据？" /SD IDNO IDYES purge
Abort
purge:
!insertmacro ResetLocation resetFailed
Goto remove
resetFailed:
MessageBox MB_OK "清理失败，请检查权限和文件占用后重试。"
Abort
keep:
MessageBox MB_YESNO "确认卸载并保留应用数据？" /SD IDYES IDYES remove
Abort
remove:
Delete "$DESKTOP\XCPC Hub.lnk"
Delete "$SMSTARTUP\XCPC Hub.lnk"
Delete "$SMPROGRAMS\XCPC Hub.lnk"
DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub"
!include "remove.nsh"
; Do not fall through to Abort after successful cleanup.
SetErrorLevel 0
Goto uninstall_finished
uninstall_cancelled:
SetErrorLevel 1
Abort
uninstall_finished:
SectionEnd

!include "upgrade.nsh"

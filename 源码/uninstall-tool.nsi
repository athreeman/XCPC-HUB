Unicode true
RequestExecutionLevel user
Name "XCPC Hub 一键卸载"
Caption "XCPC Hub 一键卸载"
Icon "assets\icon.ico"
OutFile "..\XCPC Hub 一键卸载.exe"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\SimpChinese.nlf"
!include "FileFunc.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub"
Var Target
Var Purge
AutoCloseWindow true
ShowInstDetails nevershow
Var Attempts
Var ResultCode
Var Blocked
Var Legacy
SubCaption 3 " "
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "data-location.nsh"
Var DataBox
Var AppBox
Var NextBtn
Var RemoveApp
Var Summary
Var DataLabel
Var AppLabel
Var HasData
Var HasApp
Var Root
Var Original
InstallButtonText "确定"
Page custom Choices Confirm
Page instfiles

Function .onInit
  IfSilent 0 +2
  Quit
  StrCpy $Root "$LOCALAPPDATA\XCPC Hub"
FunctionEnd

Function Probe
  StrCpy $HasApp 0
  StrCmp $Target "" missing
  IfFileExists "$Target\Uninstall.exe" 0 missing
  IfFileExists "$Target\resources\app\out\main.cjs" 0 missing
  IfFileExists "$Target\electron.exe" 0 missing
  ClearErrors
  FileOpen $0 "$Target\resources\app\package.json" r
  IfErrors missing
  FileRead $0 $1
  FileClose $0
  StrCpy $2 '{"name":"xcpc-hub","version":"'
  StrLen $3 $2
  StrCpy $4 $1 $3
  StrCmp $4 $2 0 missing
  StrCpy $HasApp 1
missing:
FunctionEnd

Var ScanPath
; Inspect directory entries without following directory junctions.
Function FindData
  Push $0
  Push $1
  Push $2
  Push $3
  StrCpy $2 "$ScanPath"
  System::Call 'kernel32::GetFileAttributesW(w r2) i.r3'
  IntOp $3 $3 & 0x400
  StrCmp $3 0 0 out
  ClearErrors
  FindFirst $0 $1 "$2\*"
  IfErrors out
item:
  StrCmp $1 "." next
  StrCmp $1 ".." next
  StrCpy $ScanPath "$2\$1"
  IfFileExists "$ScanPath\*.*" folder
  StrCpy $HasData 1
  Goto close
folder:
  Call FindData
  StrCmp $HasData 1 close
next:
  ClearErrors
  FindNext $0 $1
  IfErrors close item
close:
  FindClose $0
out:
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function Detect
  StrCpy $HasData 0
  !insertmacro LoadLocation
  StrCpy $Root $RegisteredData
  StrCmp $Root "" locate
  StrCpy $ScanPath "$Root\app-data"
  Call FindData
  StrCmp $HasData 1 locate
  StrCpy $ScanPath "$Root\plugins\cf-random-picker"
  Call FindData
locate:
  ReadRegStr $Target HKCU "${KEY}" "InstallLocation"
  Call Probe
  StrCmp $HasApp 1 done
  ReadRegStr $0 HKCU "${KEY}" "UninstallString"
  StrCmp $0 "" fallback
  StrCpy $1 $0 1
  StrCmp $1 '"' 0 plain
  StrCpy $0 $0 -1 1
plain:
  ${GetParent} "$0" $Target
  Call Probe
  StrCmp $HasApp 1 done
fallback:
  StrCpy $Target "$LOCALAPPDATA\Programs\XCPC Hub"
  Call Probe
done:
FunctionEnd

Function RefreshChoices
  Call Detect
  EnableWindow $DataBox $HasData
  EnableWindow $AppBox $HasApp
  ${If} $HasData == 0
    ${NSD_Uncheck} $DataBox
    ${NSD_SetText} $DataLabel "未检测到可用数据，请确认注册目录及磁盘可访问"
  ${Else}
    ${NSD_SetText} $DataLabel "账号、设置、刷题与比赛缓存、抽题数据$\r$\n$Root"
  ${EndIf}
  ${If} $HasApp == 0
    ${NSD_Uncheck} $AppBox
    ${NSD_SetText} $AppLabel "未检测到可卸载的 XCPC Hub 安装"
  ${Else}
    ${NSD_SetText} $AppLabel "$Target"
  ${EndIf}
  ${NSD_GetState} $DataBox $Purge
  ${NSD_GetState} $AppBox $RemoveApp
  IntOp $0 $Purge | $RemoveApp
  EnableWindow $NextBtn $0
FunctionEnd

Function Changed
  Pop $0
  Call RefreshChoices
FunctionEnd

Function Choices
  nsDialogs::Create 1018
  Pop $0
  StrCmp $0 error 0 +2
  Abort
  GetDlgItem $NextBtn $HWNDPARENT 1
  ${NSD_CreateLabel} 0 2u 100% 14u "请选择要执行的操作，可单选或同时选择。"
  Pop $0
  ${NSD_CreateCheckbox} 0 22u 100% 14u "清除用户数据及配置"
  Pop $DataBox
  ${NSD_CreateLabel} 12u 39u 94% 30u ""
  Pop $DataLabel
  ${NSD_CreateCheckbox} 0 73u 100% 14u "卸载程序本身"
  Pop $AppBox
  ${NSD_CreateLabel} 12u 90u 94% 26u ""
  Pop $AppLabel
  ${NSD_CreateLabel} 0 120u 100% 18u "请先从托盘退出 XCPC Hub。未勾选的项目将保留。"
  Pop $0
  ${NSD_OnClick} $DataBox Changed
  ${NSD_OnClick} $AppBox Changed
  Call RefreshChoices
  nsDialogs::Show
FunctionEnd

Function Confirm
  StrCpy $Original $Target
  StrCpy $8 $Purge
  StrCpy $9 $RemoveApp
  Call RefreshChoices
  StrCmp $8 $Purge 0 changed
  StrCmp $9 $RemoveApp 0 changed
  StrCmp $Original $Target 0 changed
  StrCmp $RemoveApp 1 uninstall
  StrCmp $Purge 1 0 cancel
  StrCpy $Summary "仅永久清除本地用户数据和配置，不卸载程序。$\r$\n$Root$\r$\n此操作无法撤销。"
  Goto ask
uninstall:
  StrCpy $Summary "仅卸载 XCPC Hub，保留用户数据及配置。$\r$\n$Target"
  StrCmp $Purge 1 0 ask
  StrCpy $Summary "卸载 XCPC Hub 并永久清除本地用户数据及配置。$\r$\n程序：$Target$\r$\n数据：$Root$\r$\n数据清除后无法恢复。"
ask:
  MessageBox MB_OKCANCEL|MB_DEFBUTTON2|MB_ICONEXCLAMATION "确定执行以下操作吗？$\r$\n$\r$\n$Summary" IDCANCEL cancel
  Return
changed:
  MessageBox MB_OK "检测结果发生变化，请重新选择。"
cancel:
  Abort
FunctionEnd

Section
retry:
  StrCmp $HasApp 0 purge
  ClearErrors
  StrCpy $1 "$Target\electron.exe"
  System::Call 'kernel32::CreateFileW(w r1, i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r0'
  StrCmp $0 -1 busy
  System::Call 'kernel32::CloseHandle(p r0)' 
  StrCmp $RemoveApp 1 0 purge
  ; Old uninstallers fell through to Abort after removing the files.
  StrCpy $Legacy 0
  ClearErrors
  FileOpen $1 "$Target\resources\app\package.json" r
  IfErrors failed
  FileRead $1 $2
  FileClose $1
  StrCmp $2 '{"name":"xcpc-hub","version":"1.1.2","main":"out/main.cjs"}' 0 +2
  StrCpy $Legacy 1
  InitPluginsDir
  StrCpy $ResultCode "无法复制卸载程序"
  ClearErrors
  CopyFiles /SILENT "$Target\Uninstall.exe" "$PLUGINSDIR"
  IfErrors failed
  StrCpy $ResultCode "无法启动卸载程序"
  ClearErrors
  ExecWait '"$PLUGINSDIR\Uninstall.exe" /S _?=$Target' $0
  IfErrors failed
  StrCpy $ResultCode $0
  StrCpy $Attempts 20
verify:
  StrCpy $Blocked "$Target\electron.exe"
  IfFileExists "$Blocked" waitFiles
  StrCpy $Blocked "$Target\resources\app\out\main.cjs"
  IfFileExists "$Blocked" waitFiles
  StrCpy $Blocked "$Target\Uninstall.exe"
  IfFileExists "$Blocked" waitFiles
  StrCpy $Blocked "卸载登记"
  ReadRegStr $1 HKCU "${KEY}" "InstallLocation"
  StrCmp $1 "$Target" waitFiles
  ReadRegStr $1 HKCU "${KEY}" "UninstallString"
  StrCmp $1 '"$Target\Uninstall.exe"' waitFiles
  StrCpy $Blocked ""
  StrCmp $ResultCode 0 verified
  StrCmp $Legacy 1 0 failed
  ; Only tolerate the legacy Abort return after all removal checks pass.
  StrCmp $ResultCode 2 verified failed
waitFiles:
  IntOp $Attempts $Attempts - 1
  IntCmp $Attempts 0 failed failed 0
  Sleep 250
  Goto verify
verified:
  StrCmp $Purge 1 purge
  MessageBox MB_OK "XCPC Hub 已卸载，用户数据已保留。"
  Goto done
purge:
  StrCmp $Purge 1 0 done
  !insertmacro LoadLocation
  StrCmp $RegisteredData "" invalidData
  StrCmp $RegisteredData $Root 0 invalidData
  StrCpy $Attempts 12
cleanAgain:
  StrCpy $Blocked "$Root\app-data"
  IfFileExists "$Blocked\*.*" 0 plugin
  RMDir /r "$Blocked"
plugin:
  StrCpy $Blocked "$Root\plugins\cf-random-picker"
  IfFileExists "$Blocked\*.*" 0 verifyData
  RMDir /r "$Blocked"
verifyData:
  StrCpy $Blocked "$Root\app-data"
  IfFileExists "$Blocked\*.*" waitData
  StrCpy $Blocked "$Root\plugins\cf-random-picker"
  IfFileExists "$Blocked\*.*" waitData cleared
waitData:
  IntOp $Attempts $Attempts - 1
  IntCmp $Attempts 0 partial partial 0
  Sleep 250
  Goto cleanAgain
invalidData:
  MessageBox MB_OK "数据登记或目录标识发生变化，已停止清除。请恢复注册目录后重试。"
  Quit
cleared:
  !insertmacro ForgetLocation
  StrCmp $RemoveApp 1 0 dataOnly
  MessageBox MB_OK "XCPC Hub 已卸载，本地应用数据已清除。"
  Goto done
dataOnly:
  MessageBox MB_OK "本地用户数据及配置已清除。未执行卸载。"
  Goto done
busy:
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "程序正在运行或文件无法写入。请从系统托盘退出 XCPC Hub，检查权限后重试。" IDRETRY retry
  Quit
failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "未能确认卸载完成，未清除用户数据。$\r$\n卸载结果：$ResultCode$\r$\n$Blocked$\r$\n请检查文件占用及安装目录。"
  SetErrorLevel 1
  Quit
partial:
  MessageBox MB_OK|MB_ICONEXCLAMATION "部分数据未能清除。请检查 $LOCALAPPDATA\XCPC Hub 中的文件占用和权限。"
  SetErrorLevel 1
done:
SectionEnd

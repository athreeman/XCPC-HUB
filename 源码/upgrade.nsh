!include "WordFunc.nsh"
!define HUBKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\XCPCHub"
Var PreviousDir
Var PreviousVersion
Var ResetData
Var IsUpgrade

; All released installers register a quoted UninstallString. Only accept
; candidates with our own Electron payload and a numeric package version.
Function DetectHub
  StrCmp $PreviousDir "" miss
  IfFileExists "$PreviousDir\electron.exe" 0 miss
  IfFileExists "$PreviousDir\Uninstall.exe" 0 miss
  IfFileExists "$PreviousDir\resources\app\out\main.cjs" 0 miss
  ClearErrors
  FileOpen $0 "$PreviousDir\resources\app\package.json" r
  IfErrors miss
  FileRead $0 $1
  FileClose $0
  StrCpy $2 '{"name":"xcpc-hub","version":"'
  StrLen $3 $2
  StrCpy $4 $1 $3
  StrCmp $4 $2 0 miss
  StrCpy $PreviousVersion ""
loop:
  StrCpy $4 $1 1 $3
  StrCmp $4 '"' done
  StrCmp $4 "" miss
  StrCmp $4 "." append
  IntOp $5 $4 + 0
  StrCmp $5 $4 0 miss
append:
  StrCpy $PreviousVersion "$PreviousVersion$4"
  IntOp $3 $3 + 1
  Goto loop
done:
  StrCmp $PreviousVersion "" miss
  Return
miss:
  StrCpy $PreviousDir ""
  StrCpy $PreviousVersion ""
FunctionEnd

Function .onInit
  StrCpy $ResetData 0
  ReadRegStr $PreviousDir HKCU "${HUBKEY}" "InstallLocation"
  Call DetectHub
  StrCmp $PreviousDir "" 0 found
  ReadRegStr $0 HKCU "${HUBKEY}" "UninstallString"
  StrCpy $1 $0 1
  StrCmp $1 '"' 0 unquoted
  StrCpy $0 $0 -1 1
unquoted:
  ${GetParent} "$0" $PreviousDir
  Call DetectHub
  StrCmp $PreviousDir "" 0 found
  StrCpy $PreviousDir "$LOCALAPPDATA\Programs\XCPC Hub"
  Call DetectHub
  StrCmp $PreviousDir "" finish
found:
  ${VersionCompare} "$PreviousVersion" "1.0.0" $0
  StrCmp $0 0 same
  StrCmp $0 1 downgrade dataChoice
same:
  MessageBox MB_OK|MB_ICONINFORMATION "已安装 XCPC Hub v$PreviousVersion，与当前安装包版本相同。点击“确定”关闭安装程序。" /SD IDOK
  Quit
downgrade:
  MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "已安装 XCPC Hub v$PreviousVersion，当前安装包为 v1.0.0。$\r$\n$\r$\n回滚可能导致数据不兼容、设置丢失或程序无法启动。请自行承担回滚风险。$\r$\n$\r$\n点击“确定”继续，或点击“取消”退出。" /SD IDCANCEL IDCANCEL cancel
  MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "再次确认：是否将 XCPC Hub 从 v$PreviousVersion 回滚至 v1.0.0？$\r$\n$PreviousDir$\r$\n$\r$\n点击“确定”后选择是否保留数据。" /SD IDCANCEL IDCANCEL cancel
dataChoice:
  StrCpy $INSTDIR "$PreviousDir"
  StrCpy $IsUpgrade 1
  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "XCPC Hub v$PreviousVersion → v1.0.0$\r$\n$PreviousDir$\r$\n$\r$\n是否保留账号、设置、刷题与比赛记录、抽题数据？$\r$\n是：保留现有数据。$\r$\n否：永久清除应用数据，不创建备份。$\r$\n取消：退出安装。" /SD IDYES IDYES preserve IDCANCEL cancel
  MessageBox MB_YESNO|MB_DEFBUTTON2|MB_ICONEXCLAMATION "确认在更新成功后永久删除账号、设置、缓存和抽题数据？此操作无法撤销。外部模板和导出的文件不受影响。选择“否”将保留数据。" /SD IDNO IDYES reset
  Goto preserve
reset:
  StrCpy $ResetData 1
  Goto finish
preserve:
  IfFileExists "$DESKTOP\XCPC Hub.lnk" startup 0
  !insertmacro UnselectSection ${SEC_DESKTOP}
startup:
  IfFileExists "$SMSTARTUP\XCPC Hub.lnk" 0 finish
  !insertmacro SelectSection ${SEC_START}
finish:
  Return
cancel:
  Abort
FunctionEnd

Function DirectoryPre
  StrCmp $IsUpgrade 1 0 normal
  Abort
normal:
FunctionEnd

Function .onInstSuccess
  StrCmp $ResetData 1 0 done
  !insertmacro ResetLocation failed
  Goto done
failed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "程序已更新，但部分数据未能清除。请检查文件占用和权限。" /SD IDOK
done:
FunctionEnd

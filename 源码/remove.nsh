; Called after the uninstaller has checked for a running instance and the
; user has passed both confirmation steps. $R0 counts failed deletions.
;
; Delete ONLY payload files recorded by package.cjs at build time. Never use
; wildcards or RMDir /r here: a user may have stored templates or archives
; inside the installation directory after installing the application.
StrCpy $R0 0
!include "${__FILEDIR__}\runtime\remove-manifest.nsh"
ClearErrors
SetFileAttributes "$INSTDIR\Uninstall.exe" NORMAL
Delete "$INSTDIR\Uninstall.exe"
IfErrors 0 +2
IntOp $R0 $R0 + 1
ClearErrors
RMDir "$INSTDIR"
IfErrors 0 +2
; A non-empty installation root is expected when unrecognised files remain.
IntOp $R0 $R0 + 1
${If} $R0 > 0
  MessageBox MB_OK|MB_ICONEXCLAMATION "XCPC Hub 已卸载。安装目录中有些文件不是本版本安装清单的一部分，或因占用/权限无法删除，已为您保留。请检查此目录：$INSTDIR" /SD IDOK
${EndIf}

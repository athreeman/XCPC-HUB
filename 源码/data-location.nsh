; Share the same registration between setup, Windows uninstall and the standalone tool.
!define DATAKEY "Software\XCPC Hub"
Var RegisteredData
Var DataHandle
Var DataTag
Var DataAttrs
!macro LoadLocation
  ReadRegStr $RegisteredData HKCU "${DATAKEY}" "DataLocation"
  ${If} $RegisteredData == ""
    StrCpy $RegisteredData "$LOCALAPPDATA\XCPC Hub"
  ${Else}
    ClearErrors
    FileOpen $DataHandle "$RegisteredData\.xcpchub-data" r
    ${If} ${Errors}
      StrCpy $RegisteredData ""
    ${Else}
      FileRead $DataHandle $DataTag
      FileClose $DataHandle
      ${If} $DataTag != "XCPC-HUB-DATA-1"
        StrCpy $RegisteredData ""
      ${EndIf}
    ${EndIf}
  ${EndIf}
  !insertmacro RejectLink ""
  !insertmacro RejectLink "\app-data"
  !insertmacro RejectLink "\plugins"
  !insertmacro RejectLink "\plugins\cf-random-picker"
!macroend
!macro RejectLink suffix
  ${If} $RegisteredData != ""
    System::Call 'kernel32::GetFileAttributesW(w "$RegisteredData${suffix}") i.s'
    Pop $DataAttrs
    ${If} $DataAttrs != -1
      IntOp $DataAttrs $DataAttrs & 0x400
      ${If} $DataAttrs != 0
        StrCpy $RegisteredData ""
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
!macro ForgetLocation
  DeleteRegValue HKCU "${DATAKEY}" "DataLocation"
  DeleteRegKey /ifempty HKCU "${DATAKEY}"
  Delete "$RegisteredData\.xcpchub-data"
  RMDir "$RegisteredData\plugins"
  RMDir "$RegisteredData"
!macroend
!macro ResetLocation fail
  !insertmacro LoadLocation
  StrCmp $RegisteredData "" ${fail}
  ${If} ${FileExists} "$RegisteredData\app-data\*.*"
    RMDir /r "$RegisteredData\app-data"
  ${EndIf}
  ${If} ${FileExists} "$RegisteredData\plugins\cf-random-picker\*.*"
    RMDir /r "$RegisteredData\plugins\cf-random-picker"
  ${EndIf}
  IfFileExists "$RegisteredData\app-data\*.*" ${fail}
  IfFileExists "$RegisteredData\plugins\cf-random-picker\*.*" ${fail}
  !insertmacro ForgetLocation
!macroend
